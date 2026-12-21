"""Architectures CNN comparées. Toutes entraînées depuis zéro sur images 3x64x64, 100 classes."""

from __future__ import annotations

import torch.nn as nn
from torchvision import models as tvm

N_CLASSES = 100


def conv_bn(i, o):
    return [nn.Conv2d(i, o, 3, padding=1, bias=False), nn.BatchNorm2d(o), nn.ReLU(inplace=True)]


class SimpleCNN(nn.Module):
    """Base : 2 blocs conv + 1 couche dense, sans normalisation."""

    def __init__(self):
        super().__init__()
        self.f = nn.Sequential(
            nn.Conv2d(3, 32, 5, padding=2), nn.ReLU(), nn.MaxPool2d(2),
            nn.Conv2d(32, 64, 5, padding=2), nn.ReLU(), nn.MaxPool2d(2),
            nn.AdaptiveAvgPool2d(4), nn.Flatten(),
            nn.Linear(64 * 16, 256), nn.ReLU(), nn.Dropout(0.3), nn.Linear(256, N_CLASSES))

    def forward(self, x):
        return self.f(x)


class VGGMini(nn.Module):
    """Optimisée : blocs 3x3 empilés + BatchNorm + Dropout (style VGG)."""

    def __init__(self):
        super().__init__()
        layers, c = [], 3
        for o in (32, 64, 128, 256):
            layers += conv_bn(c, o) + conv_bn(o, o) + [nn.MaxPool2d(2)]
            c = o
        self.f = nn.Sequential(*layers, nn.AdaptiveAvgPool2d(1), nn.Flatten(),
                               nn.Dropout(0.3), nn.Linear(256, N_CLASSES))

    def forward(self, x):
        return self.f(x)


class Block(nn.Module):
    def __init__(self, i, o, stride):
        super().__init__()
        self.a = nn.Sequential(*conv_bn(i, o)[:2])
        self.a[0].stride = (stride, stride)
        self.b = nn.Sequential(nn.Conv2d(o, o, 3, padding=1, bias=False), nn.BatchNorm2d(o))
        self.skip = nn.Identity() if i == o and stride == 1 else nn.Sequential(
            nn.Conv2d(i, o, 1, stride=stride, bias=False), nn.BatchNorm2d(o))

    def forward(self, x):
        return nn.functional.relu(self.b(nn.functional.relu(self.a(x))) + self.skip(x))


class ResNetMini(nn.Module):
    """Petit ResNet maison : 4 blocs résiduels."""

    def __init__(self):
        super().__init__()
        self.f = nn.Sequential(*conv_bn(3, 32), Block(32, 32, 1), Block(32, 64, 2), Block(64, 128, 2),
                               Block(128, 256, 2), nn.AdaptiveAvgPool2d(1), nn.Flatten(),
                               nn.Dropout(0.2), nn.Linear(256, N_CLASSES))

    def forward(self, x):
        return self.f(x)


def resnet18():
    return tvm.resnet18(weights=None, num_classes=N_CLASSES)


def mobilenet():
    return tvm.mobilenet_v3_small(weights=None, num_classes=N_CLASSES)


REGISTRY = {
    "SimpleCNN": (SimpleCNN, "CNN de base, 2 convolutions, sans BatchNorm"),
    "VGGMini": (VGGMini, "Blocs 3x3 empilés + BatchNorm + Dropout"),
    "ResNetMini": (ResNetMini, "4 blocs résiduels (connexions skip)"),
    "ResNet18": (resnet18, "ResNet-18 torchvision, depuis zéro"),
    "MobileNetV3": (mobilenet, "MobileNetV3-small torchvision, léger"),
}


def build(name: str) -> nn.Module:
    return REGISTRY[name][0]()


def n_params(model: nn.Module) -> int:
    return sum(p.numel() for p in model.parameters())
