"""COIL-100 : chargement, cache et découpage train / test."""

from __future__ import annotations

import re
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
CACHE = ROOT / "data" / "coil100_{size}.npz"
N_OBJECTS, N_ANGLES = 100, 72
NAME = re.compile(r"obj(\d+)__(\d+)\.png$")

SPLITS = {
    "angles": "60 angles train / 12 angles test par objet (82 % / 18 %)",
}


def find_images() -> list[Path]:
    return sorted(p for p in RAW.rglob("obj*__*.png") if NAME.search(p.name))


def load(size: int = 64) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """Retourne X (N,size,size,3 uint8), y (objet 0..99), angle (0..355)."""
    cache = Path(str(CACHE).format(size=size))
    if cache.exists():
        d = np.load(cache)
        return d["X"], d["y"], d["angle"]
    files = find_images()
    if len(files) != N_OBJECTS * N_ANGLES:
        raise FileNotFoundError(f"{len(files)} images trouvées dans {RAW}, 7200 attendues.")
    X, y, a = [], [], []
    for p in files:
        obj, ang = map(int, NAME.search(p.name).groups())
        X.append(np.asarray(Image.open(p).convert("RGB").resize((size, size), Image.BILINEAR)))
        y.append(obj - 1)
        a.append(ang)
    X, y, a = np.stack(X), np.array(y), np.array(a)
    np.savez_compressed(cache, X=X, y=y, angle=a)
    return X, y, a


def split(y: np.ndarray, angle: np.ndarray, mode: str = "angles", seed: int = 42):
    """Découpage stratifié par objet : chaque objet est présent en train ET en test."""
    idx = angle // 5  # 0..71
    if mode == "angles":
        test = idx % 6 == 3  # angles 15, 45, 75 ... : 12 angles de test par objet
    else:
        raise ValueError(mode)
    return np.flatnonzero(~test), np.flatnonzero(test)
