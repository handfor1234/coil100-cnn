# COIL-100 · benchmark de CNN

Classification des 100 objets de COIL-100 (7200 images, 72 angles par objet) et comparaison de 5 architectures CNN.

## Découpage

Stratifié par objet : chaque objet est présent en train et en test, avec des angles différents.
60 angles par objet en train (6000 images), 12 angles par objet en test (1200 images), comme recommandé par l'enseignant.

## Architectures

SimpleCNN (base) · VGGMini · ResNetMini · ResNet18 · MobileNetV3-small. Toutes depuis zéro, images 64×64, AdamW + OneCycle, petite translation aléatoire.

## Installation (Windows)

```powershell
python -m venv .venv
```

```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

```powershell
npm install --prefix web
```

Télécharger COIL-100 (lien en bas de page) et extraire les 7200 images PNG dans `data/raw/`.

## Interface

React + Tailwind + Vite (`web/`), API FastAPI (`api/main.py`).

```powershell
.\scripts\dev.ps1        # API sur :8766, interface sur http://127.0.0.1:5181
```

Pages : Données · Entraîner · Résultats · Prédire.

## Entraînement en ligne de commande

```powershell
.\.venv\Scripts\python.exe -m src.train --split angles --epochs 8
```

Les résultats sont écrits dans `runs/` et lus par l'API.

Tant qu'un entraînement en ligne de commande tourne, l'API refuse d'en lancer un second (erreur 409) et la page Entraîner bloque le bouton.

Dataset : [Columbia CAVE](https://www.cs.columbia.edu/CAVE/software/softlib/coil-100.php), usage non commercial. Citation : Nene, Nayar, Murase, CUCS-006-96, 1996.
