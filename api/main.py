"""API de l'interface : jeu de données, résultats, entraînement, prédiction.

Lancer depuis la racine du projet :  .venv\\Scripts\\uvicorn api.main:app --port 8766
"""

from __future__ import annotations

import io
import os
import sys
import threading
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import numpy as np  # noqa: E402
import psutil  # noqa: E402
import torch  # noqa: E402
from fastapi import FastAPI, File, HTTPException, UploadFile  # noqa: E402
from fastapi.responses import FileResponse  # noqa: E402
from PIL import Image  # noqa: E402
from pydantic import BaseModel  # noqa: E402

from src import data, train  # noqa: E402
from src.models import REGISTRY  # noqa: E402

SPLIT = "angles"  # 60 angles train / 12 angles test par objet
app = FastAPI(title="COIL-100 · benchmark CNN")

_cache: dict = {}


def dataset():
    if "d" not in _cache:
        X, y, ang = data.load(64)
        tr, te = data.split(y, ang, SPLIT)
        files = {(int(o), int(a)): p for p in data.find_images()
                 for o, a in [data.NAME.search(p.name).groups()]}
        _cache["d"] = (X, y, ang, tr, te, files)
    return _cache["d"]


def model(name: str):
    if name not in REGISTRY:
        raise HTTPException(404, "modèle inconnu")
    key = ("m", name)
    if key not in _cache:
        try:
            _cache[key] = train.load_model(name, SPLIT)
        except FileNotFoundError:
            raise HTTPException(404, f"{name} n'est pas encore entraîné")
    return _cache[key]


@app.get("/api/health")
def health():
    return {"ok": True, "models": len(train.load_results(SPLIT))}


@app.get("/api/dataset")
def dataset_info():
    _, y, ang, tr, te, _ = dataset()
    test_angles = sorted({int(a) for a in ang[te]})
    return {"objects": 100, "angles": 72, "images": int(len(y)), "n_train": int(len(tr)), "n_test": int(len(te)),
            "test_angles": test_angles, "size": 64}


@app.get("/api/image/{obj}/{angle}")
def image(obj: int, angle: int):
    f = dataset()[5].get((obj, angle))
    if not f:
        raise HTTPException(404)
    return FileResponse(f, headers={"Cache-Control": "public, max-age=86400"})


@app.get("/api/results")
def results():
    rs = train.load_results(SPLIT)
    return {"architectures": [{"name": k, "about": v[1]} for k, v in REGISTRY.items()], "results": rs}


# --------------------------------------------------------------------------------------- entraînement
job = {"running": False, "queue": [], "current": None, "epoch": 0, "epochs": 0, "history": None, "done": [],
       "error": None}


class TrainRequest(BaseModel):
    models: list[str]
    epochs: int = 8


def _run(models: list[str], epochs: int):
    try:
        for m in models:
            job.update(current=m, epoch=0, epochs=epochs, history=None)

            def on_epoch(e, n, h, m=m):
                job.update(epoch=e, epochs=n, history={k: list(v) for k, v in h.items()})

            r = train.train(m, SPLIT, epochs, on_epoch=on_epoch)
            _cache.pop(("m", m), None)
            job["done"].append({"model": m, "test_acc": r["test_acc"], "seconds": r["seconds"]})
    except Exception as e:  # noqa: BLE001
        job["error"] = str(e)
    finally:
        job.update(running=False, current=None)


_bg = {"at": -10.0, "value": False}


def background_training() -> bool:
    """Vrai si un entraînement lancé en ligne de commande (python -m src.train) tourne déjà."""
    now = time.monotonic()
    if now - _bg["at"] < 3:  # la liste des processus est lente à lire : on la garde 3 s
        return _bg["value"]
    me, found = os.getpid(), False
    for p in psutil.process_iter(["pid", "name"]):  # on ne lit la ligne de commande que des processus python
        try:
            if p.info["pid"] == me or not (p.info["name"] or "").lower().startswith("python"):
                continue
            cmd = p.cmdline()
            if "-m" in cmd and "src.train" in cmd:
                found = True
                break
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue
    _bg.update(at=now, value=found)
    return found


@app.post("/api/train")
def start_training(req: TrainRequest):
    if job["running"]:
        raise HTTPException(409, "un entraînement est déjà en cours")
    if background_training():
        raise HTTPException(409, "Un entraînement tourne déjà en arrière-plan (ligne de commande). Attends qu'il se termine.")
    bad = [m for m in req.models if m not in REGISTRY]
    if bad or not req.models or not 1 <= req.epochs <= 60:
        raise HTTPException(422, "paramètres invalides")
    job.update(running=True, queue=req.models, done=[], error=None, current=req.models[0], epoch=0,
               epochs=req.epochs, history=None)
    threading.Thread(target=_run, args=(req.models, req.epochs), daemon=True).start()
    return {"started": True}


@app.get("/api/train/status")
def training_status():
    return {**job, "background": background_training()}


# --------------------------------------------------------------------------------------- prédiction
def _predict(name: str, arr: np.ndarray, truth: int | None):
    with torch.no_grad():
        p = torch.softmax(model(name)(train.to_tensor(arr[None])), 1)[0]
    top = p.topk(5)
    return {"model": name, "truth": truth, "top": [{"object": int(c) + 1, "p": float(v)}
                                                    for v, c in zip(top.values, top.indices)]}


@app.get("/api/predict")
def predict(model_name: str, obj: int, angle: int):
    X, y, ang, _, _, _ = dataset()
    rows = np.flatnonzero((y == obj - 1) & (ang == angle))
    if not len(rows):
        raise HTTPException(404, "image introuvable")
    return _predict(model_name, X[rows[0]], obj)


@app.post("/api/predict/upload")
async def predict_upload(model_name: str, file: UploadFile = File(...)):
    raw = await file.read()
    if len(raw) > 8_000_000:
        raise HTTPException(413, "image trop lourde")
    try:
        img = Image.open(io.BytesIO(raw)).convert("RGB").resize((64, 64), Image.BILINEAR)
    except Exception:
        raise HTTPException(422, "image illisible")
    return _predict(model_name, np.asarray(img), None)


# Chauffe le jeu de données au démarrage : la première requête n'attend plus 3 s.
threading.Thread(target=dataset, daemon=True).start()
threading.Thread(target=background_training, daemon=True).start()
