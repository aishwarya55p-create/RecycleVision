"""Fine-tune MobileNetV3 on your own waste images.

Dataset layout (folder names become class names; use these five):

    data/
      train/  plastic/ paper/ metal/ glass/ organic/
      val/    plastic/ paper/ metal/ glass/ organic/

Datasets you can start from: TrashNet (map cardboard -> paper, drop "trash"),
TACO, or Kaggle's "Garbage Classification" set.

Usage:
    python train.py --data data --epochs 8
Outputs models/recyclevision.pt and models/classes.json, which the API
picks up automatically on next start.
"""

import argparse
import json
from pathlib import Path

import torch
from torch import nn
from torch.utils.data import DataLoader
from torchvision import datasets, models, transforms

MODEL_DIR = Path(__file__).resolve().parent / "models"
NORM = transforms.Normalize([0.485, 0.456, 0.406], [0.229, 0.224, 0.225])


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--data", default="data")
    ap.add_argument("--epochs", type=int, default=8)
    ap.add_argument("--batch-size", type=int, default=32)
    ap.add_argument("--lr", type=float, default=1e-3)
    args = ap.parse_args()

    device = "cuda" if torch.cuda.is_available() else "cpu"
    train_tf = transforms.Compose([
        transforms.RandomResizedCrop(224, scale=(0.6, 1.0)),
        transforms.RandomHorizontalFlip(),
        transforms.ColorJitter(0.2, 0.2, 0.2),
        transforms.ToTensor(), NORM,
    ])
    val_tf = transforms.Compose([
        transforms.Resize(256), transforms.CenterCrop(224), transforms.ToTensor(), NORM,
    ])

    train_ds = datasets.ImageFolder(Path(args.data) / "train", train_tf)
    val_ds = datasets.ImageFolder(Path(args.data) / "val", val_tf)
    train_dl = DataLoader(train_ds, args.batch_size, shuffle=True, num_workers=2)
    val_dl = DataLoader(val_ds, args.batch_size, num_workers=2)
    print("Classes:", train_ds.classes)

    model = models.mobilenet_v3_large(weights=models.MobileNet_V3_Large_Weights.DEFAULT)
    for p in model.features.parameters():
        p.requires_grad = False  # train the head first
    model.classifier[3] = nn.Linear(model.classifier[3].in_features, len(train_ds.classes))
    model.to(device)

    loss_fn = nn.CrossEntropyLoss()
    opt = torch.optim.AdamW([p for p in model.parameters() if p.requires_grad], lr=args.lr)
    best = 0.0

    for epoch in range(args.epochs):
        if epoch == max(1, args.epochs // 2):  # unfreeze for fine-tuning
            for p in model.features.parameters():
                p.requires_grad = True
            opt = torch.optim.AdamW(model.parameters(), lr=args.lr / 10)

        model.train()
        for x, y in train_dl:
            x, y = x.to(device), y.to(device)
            opt.zero_grad()
            loss_fn(model(x), y).backward()
            opt.step()

        model.eval()
        correct = total = 0
        with torch.no_grad():
            for x, y in val_dl:
                pred = model(x.to(device)).argmax(1).cpu()
                correct += (pred == y).sum().item()
                total += len(y)
        acc = correct / max(total, 1)
        print(f"epoch {epoch + 1}/{args.epochs}  val accuracy {acc:.3f}")

        if acc >= best:
            best = acc
            MODEL_DIR.mkdir(exist_ok=True)
            torch.save(model.state_dict(), MODEL_DIR / "recyclevision.pt")
            (MODEL_DIR / "classes.json").write_text(json.dumps(train_ds.classes))

    print(f"Saved best model (val accuracy {best:.3f}) to {MODEL_DIR}")


if __name__ == "__main__":
    main()
