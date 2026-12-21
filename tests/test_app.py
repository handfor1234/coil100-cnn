"""Tests : découpage des données et API. Lancer : .venv\\Scripts\\python -m pytest tests -q"""

from __future__ import annotations

import io
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from api import main  # noqa: E402
from src import data  # noqa: E402


@pytest.fixture(scope="module")
def client():
    return TestClient(main.app)


# ----------------------------------------------------------------------------------------- données
def test_split_is_60_12_per_object_and_disjoint():
    X, y, ang = data.load(64)
    assert X.shape == (7200, 64, 64, 3)
    tr, te = data.split(y, ang, "angles")
    assert len(tr) == 6000 and len(te) == 1200
    assert not set(tr) & set(te)
    for obj in range(100):  # stratifié : chaque objet a 60 angles en train et 12 en test
        assert (y[tr] == obj).sum() == 60
        assert (y[te] == obj).sum() == 12
    assert set(ang[te]) == {15 + 30 * k for k in range(12)}  # mêmes 12 angles de test pour tous


def test_unknown_split_is_rejected():
    X, y, ang = data.load(64)
    with pytest.raises(ValueError):
        data.split(y, ang, "ratio")


# ----------------------------------------------------------------------------------------- API
def test_health_and_dataset(client):
    assert client.get("/api/health").json()["ok"] is True
    d = client.get("/api/dataset").json()
    assert (d["objects"], d["angles"], d["n_train"], d["n_test"]) == (100, 72, 6000, 1200)
    assert len(d["test_angles"]) == 12


def test_image_served_and_missing(client):
    r = client.get("/api/image/3/10")
    assert r.status_code == 200 and r.headers["content-type"] == "image/png"
    assert client.get("/api/image/3/11").status_code == 404
    assert client.get("/api/image/999/10").status_code == 404


def test_results_shape(client):
    r = client.get("/api/results").json()
    assert [a["name"] for a in r["architectures"]] == ["SimpleCNN", "VGGMini", "ResNetMini", "ResNet18", "MobileNetV3"]
    for run in r["results"]:
        assert 0 <= run["test_acc"] <= 1 and run["n_test"] == 1200 and run["split"] == "angles"


def _trained(client):
    return [x["model"] for x in client.get("/api/results").json()["results"]]


def test_predict_test_image(client):
    models = _trained(client)
    assert models, "aucun modèle entraîné"
    r = client.get("/api/predict", params={"model_name": models[0], "obj": 7, "angle": 15})
    body = r.json()
    assert r.status_code == 200 and body["truth"] == 7 and len(body["top"]) == 5
    assert abs(sum(t["p"] for t in body["top"]) - 1) < 1.0 and body["top"][0]["p"] >= body["top"][1]["p"]


def test_predict_errors(client):
    m = _trained(client)[0]
    assert client.get("/api/predict", params={"model_name": m, "obj": 7, "angle": 17}).status_code == 404
    assert client.get("/api/predict", params={"model_name": "Nope", "obj": 7, "angle": 15}).status_code == 404
    assert client.get("/api/predict", params={"model_name": "ResNet18", "obj": 7, "angle": 15}).status_code in (200, 404)


def test_predict_upload(client):
    m = _trained(client)[0]
    X, y, ang = data.load(64)
    buf = io.BytesIO()
    Image.fromarray(X[(y == 4) & (ang == 45)][0]).resize((128, 128)).save(buf, "PNG")
    r = client.post("/api/predict/upload", params={"model_name": m}, files={"file": ("a.png", buf.getvalue(), "image/png")})
    assert r.status_code == 200 and r.json()["truth"] is None and len(r.json()["top"]) == 5
    bad = client.post("/api/predict/upload", params={"model_name": m}, files={"file": ("a.png", b"pas une image", "image/png")})
    assert bad.status_code == 422


def test_training_validation(client, monkeypatch):
    monkeypatch.setattr(main, "background_training", lambda: False)
    assert client.post("/api/train", json={"models": [], "epochs": 5}).status_code == 422
    assert client.post("/api/train", json={"models": ["Nope"], "epochs": 5}).status_code == 422
    assert client.post("/api/train", json={"models": ["SimpleCNN"], "epochs": 0}).status_code == 422


def test_training_blocked_while_background_job_runs(client, monkeypatch):
    monkeypatch.setattr(main, "background_training", lambda: True)
    r = client.post("/api/train", json={"models": ["SimpleCNN"], "epochs": 3})
    assert r.status_code == 409 and "arrière-plan" in r.json()["detail"]
    s = client.get("/api/train/status").json()
    assert s["background"] is True and s["running"] is False


def test_background_training_detection_matches_real_processes():
    import subprocess
    import time

    main._bg["at"] = -10.0  # vider le cache de 3 s
    before = main.background_training()
    assert isinstance(before, bool)
    p = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(30)", "-m", "src.train"])
    try:
        time.sleep(0.5)
        main._bg["at"] = -10.0
        assert main.background_training() is True
    finally:
        p.kill()
        p.wait()
    main._bg["at"] = -10.0
    assert main.background_training() is before
