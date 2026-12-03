"""Waste image classifier.

Two modes:

* custom   - a MobileNetV3 fine-tuned on waste images (models/recyclevision.pt
             plus models/classes.json, produced by train.py). Most accurate.
* imagenet - a pretrained ImageNet MobileNetV3 whose 1000 classes are mapped
             onto waste categories. Works out of the box but is approximate.
"""

import json
from pathlib import Path

import torch
from PIL import Image
from torch import nn
from torchvision import models, transforms

from .label_map import map_label

MODEL_DIR = Path(__file__).resolve().parent.parent / "models"
CUSTOM_WEIGHTS = MODEL_DIR / "recyclevision.pt"
CUSTOM_CLASSES = MODEL_DIR / "classes.json"

WASTE_CATEGORIES = ["plastic", "paper", "metal", "glass", "organic"]
MIN_CATEGORY_SCORE = 0.15  # below this the result is reported as "other"
LOW_CONFIDENCE = 0.45  # below this the UI asks for a better photo


class WasteClassifier:
    def __init__(self) -> None:
        self.device = "cuda" if torch.cuda.is_available() else "cpu"
        if CUSTOM_WEIGHTS.exists() and CUSTOM_CLASSES.exists():
            self._load_custom()
        else:
            self._load_imagenet()
        self.model.eval().to(self.device)

    # ---------------------------------------------------------------- loading
    def _load_custom(self) -> None:
        self.mode = "custom"
        self.classes: list[str] = json.loads(CUSTOM_CLASSES.read_text())
        model = models.mobilenet_v3_large(weights=None)
        model.classifier[3] = nn.Linear(model.classifier[3].in_features, len(self.classes))
        model.load_state_dict(torch.load(CUSTOM_WEIGHTS, map_location="cpu"))
        self.model = model
        self.preprocess = transforms.Compose(
            [
                transforms.Resize(256),
                transforms.CenterCrop(224),
                transforms.ToTensor(),
                transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225]),
            ]
        )
        self.name = "MobileNetV3-Large (fine-tuned on waste images)"

    def _load_imagenet(self) -> None:
        self.mode = "imagenet"
        weights = models.MobileNet_V3_Large_Weights.DEFAULT
        self.model = models.mobilenet_v3_large(weights=weights)
        self.preprocess = weights.transforms()
        self.classes = list(weights.meta["categories"])
        self.class_category = [map_label(c) for c in self.classes]
        self.category_indices = {
            cat: [i for i, c in enumerate(self.class_category) if c == cat]
            for cat in WASTE_CATEGORIES
        }
        self.name = "MobileNetV3-Large (ImageNet, mapped to waste categories)"

    # -------------------------------------------------------------- inference
    @torch.inference_mode()
    def predict(self, image: Image.Image) -> dict:
        tensor = self.preprocess(image).unsqueeze(0).to(self.device)
        probs = torch.softmax(self.model(tensor)[0], dim=0).cpu()

        if self.mode == "custom":
            scores = {c: 0.0 for c in WASTE_CATEGORIES}
            for name, p in zip(self.classes, probs.tolist()):
                if name in scores:
                    scores[name] = p
            top = torch.topk(probs, k=min(3, len(self.classes)))
            predictions = [
                {
                    "label": self.classes[i],
                    "probability": round(p, 4),
                    "category": self.classes[i] if self.classes[i] in scores else None,
                }
                for p, i in zip(top.values.tolist(), top.indices.tolist())
            ]
        else:
            scores = {
                cat: float(probs[idx].sum()) if idx else 0.0
                for cat, idx in self.category_indices.items()
            }
            top = torch.topk(probs, k=5)
            predictions = [
                {
                    "label": self.classes[i],
                    "probability": round(p, 4),
                    "category": self.class_category[i],
                }
                for p, i in zip(top.values.tolist(), top.indices.tolist())
            ]

        best = max(scores, key=scores.get)
        best_score = scores[best]
        if best_score < MIN_CATEGORY_SCORE:
            category = "other"
            confidence = round(1.0 - sum(scores.values()), 4)
        else:
            category = best
            confidence = round(best_score, 4)

        scores["other"] = round(max(0.0, 1.0 - sum(scores.values())), 4)
        return {
            "category": category,
            "confidence": max(0.0, min(1.0, confidence)),
            "low_confidence": category == "other" or confidence < LOW_CONFIDENCE,
            "scores": {k: round(v, 4) for k, v in scores.items()},
            "predictions": predictions,
            "model": {"name": self.name, "mode": self.mode},
        }
