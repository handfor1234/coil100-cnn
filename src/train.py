"""Entraînement et évaluation. Résultats écrits dans runs/<split>__<modèle>.json et .pt."""

from __future__ import annotations

import argparse
import json
import time
from pathlib import Path

import numpy as np
import torch
import torch.nn as nn

from . import data
from .models import REGISTRY, build, n_params

RUNS = data.ROOT / "runs"
RUNS.mkdir(exist_ok=True)
MEAN = torch.tensor([0.485, 0.456, 0.406]).view(1, 3, 1, 1)
STD = torch.tensor([0.229, 0.224, 0.225]).view(1, 3, 1, 1)


def to_tensor(X: np.ndarray) -> torch.Tensor:
    t = torch.from_numpy(X).permute(0, 3, 1, 2).float() / 255
    return (t - MEAN) / STD


def shift(x: torch.Tensor, pad: int = 4) -> torch.Tensor:
    """Petite translation aléatoire (augmentation) appliquée au batch."""
    dx, dy = np.random.randint(-pad, pad + 1, 2)
    return torch.roll(x, (int(dy), int(dx)), (2, 3))


def run_path(split: str, name: str) -> Path:
    return RUNS / f"{split}__{name}.json"


def train(name: str, split: str = "angles", epochs: int = 15, lr: float = 2e-3, batch: int = 64,
          size: int = 64, seed: int = 0, on_epoch=None) -> dict:
    torch.manual_seed(seed)
    np.random.seed(seed)
    X, y, ang = data.load(size)
    tr, te = data.split(y, ang, split)
    Xtr, ytr = to_tensor(X[tr]), torch.from_numpy(y[tr])
    Xte, yte = to_tensor(X[te]), torch.from_numpy(y[te])

    model = build(name)
    opt = torch.optim.AdamW(model.parameters(), lr=lr, weight_decay=1e-4)
    steps = epochs * ((len(tr) + batch - 1) // batch)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=lr, total_steps=steps)
    loss_fn = nn.CrossEntropyLoss(label_smoothing=0.05)
    hist = {"train_loss": [], "train_acc": [], "test_loss": [], "test_acc": []}
    t0 = time.time()

    def evaluate():
        model.eval()
        preds, loss = [], 0.0
        with torch.no_grad():
            for i in range(0, len(Xte), 256):
                out = model(Xte[i:i + 256])
                loss += loss_fn(out, yte[i:i + 256]).item() * len(out)
                preds.append(out.argmax(1))
        p = torch.cat(preds)
        return loss / len(Xte), (p == yte).float().mean().item(), p

    for ep in range(epochs):
        model.train()
        perm = torch.randperm(len(Xtr))
        tl, ta = 0.0, 0
        for i in range(0, len(perm), batch):
            idx = perm[i:i + batch]
            xb, yb = shift(Xtr[idx]), ytr[idx]
            out = model(xb)
            loss = loss_fn(out, yb)
            opt.zero_grad()
            loss.backward()
            opt.step()
            sched.step()
            tl += loss.item() * len(idx)
            ta += (out.argmax(1) == yb).sum().item()
        vl, va, preds = evaluate()
        hist["train_loss"].append(tl / len(tr))
        hist["train_acc"].append(ta / len(tr))
        hist["test_loss"].append(vl)
        hist["test_acc"].append(va)
        if on_epoch:
            on_epoch(ep + 1, epochs, hist)

    seconds = time.time() - t0
    errors = (preds != yte).nonzero().flatten()
    wrong = {}
    for i in errors.tolist():
        k = f"{int(yte[i]) + 1}->{int(preds[i]) + 1}"
        wrong[k] = wrong.get(k, 0) + 1
    result = {
        "model": name, "split": split, "epochs": epochs, "lr": lr, "batch": batch, "size": size,
        "n_train": int(len(tr)), "n_test": int(len(te)), "params": n_params(model),
        "seconds": round(seconds, 1), "test_acc": hist["test_acc"][-1], "best_test_acc": max(hist["test_acc"]),
        "history": hist, "top_confusions": sorted(wrong.items(), key=lambda kv: -kv[1])[:10],
        "n_errors": int(len(errors)),
    }
    run_path(split, name).write_text(json.dumps(result, indent=1), encoding="utf-8")
    torch.save(model.state_dict(), RUNS / f"{split}__{name}.pt")
    return result


def load_results(split: str | None = None) -> list[dict]:
    out = [json.loads(p.read_text(encoding="utf-8")) for p in sorted(RUNS.glob("*.json"))]
    return [r for r in out if split is None or r["split"] == split]


def load_model(name: str, split: str, size: int = 64) -> nn.Module:
    model = build(name)
    model.load_state_dict(torch.load(RUNS / f"{split}__{name}.pt", map_location="cpu"))
    return model.eval()


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--models", nargs="+", default=list(REGISTRY))
    ap.add_argument("--split", default="angles", choices=list(data.SPLITS))
    ap.add_argument("--epochs", type=int, default=15)
    a = ap.parse_args()
    for m in a.models:
        r = train(m, a.split, a.epochs,
                  on_epoch=lambda e, n, h, m=m: print(f"{m} {e}/{n} test_acc={h['test_acc'][-1]:.3f}", flush=True))
        print(f"==> {m}: {r['test_acc']:.3%} en {r['seconds']}s, {r['params']:,} paramètres", flush=True)
