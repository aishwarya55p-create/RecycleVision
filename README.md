# RecycleVision

Upload a photo of a waste item. RecycleVision classifies it as plastic, paper, metal, glass or organic waste (or "other" when unsure) and explains how to dispose of it.

## Project layout

```
recyclevision/
├── Dockerfile
├── backend/
│   ├── requirements.txt
│   ├── train.py                 # fine-tune a waste-specific model
│   ├── models/                  # recyclevision.pt + classes.json appear here after training
│   └── app/
│       ├── main.py              # FastAPI app: API routes + serves the frontend
│       ├── classifier.py        # PyTorch MobileNetV3 inference
│       ├── label_map.py         # ImageNet label -> waste category mapping
│       └── disposal.py          # disposal guidance per category (edit for your city)
└── frontend/
    ├── index.html
    ├── styles.css
    └── app.js
```

## Run it

Requires Python 3.9+.

```bash
cd backend
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

Open http://localhost:8000. (If you serve `frontend/` separately, e.g. `python -m http.server 5500`, it automatically talks to the API on port 8000, so no edit is needed.) The first start downloads the pretrained weights (about 20 MB).

With Docker, from the project root:

```bash
docker build -t recyclevision .
docker run -p 8000:8000 recyclevision
```

## API

| Method | Path | Description |
| --- | --- | --- |
| GET | `/api/health` | Status, model name and mode, device |
| GET | `/api/categories` | Disposal guide for every category |
| POST | `/api/classify` | Multipart upload, field name `file` (JPG, PNG, WebP, BMP, GIF; max 8 MB) |

Example:

```bash
curl -F "file=@bottle.jpg" http://localhost:8000/api/classify
```

Response (trimmed):

```json
{
  "category": "plastic",
  "confidence": 0.82,
  "low_confidence": false,
  "scores": { "plastic": 0.82, "paper": 0.01, "metal": 0.03, "glass": 0.02, "organic": 0.0, "other": 0.12 },
  "predictions": [{ "label": "water bottle", "probability": 0.61, "category": "plastic" }],
  "disposal": { "key": "plastic", "label": "Plastic", "bin": "Dry recyclables bin", "steps": ["..."], "avoid": ["..."], "tip": "..." },
  "model": { "name": "...", "mode": "imagenet" }
}
```

Errors return `{"detail": "..."}` with status 400 (unreadable or empty image), 413 (too large) or 415 (unsupported type).

## How accuracy works

The model runs in one of two modes, shown in the page header:

1. **imagenet (default)**: a pretrained general-purpose model. Its 1000 object classes are mapped to waste categories in `label_map.py`. It works immediately, but it was not trained on waste, so expect errors on crushed, dirty or unusual items. Treat results as approximate.
2. **custom (recommended)**: a MobileNetV3 fine-tuned on waste photos. Train one and the API switches to it automatically.

### Train a waste-specific model

Arrange images as `data/train/<class>/` and `data/val/<class>/` using the class names `plastic`, `paper`, `metal`, `glass`, `organic`. Public datasets to start from: TrashNet (merge `cardboard` into `paper`), TACO, or Kaggle's Garbage Classification set. Then:

```bash
cd backend
python train.py --data data --epochs 8
```

This writes `models/recyclevision.pt` and `models/classes.json`. Restart the server.

## Customising

- **Local rules**: edit `backend/app/disposal.py`. Bin names and accepted items differ between cities.
- **Thresholds**: `MIN_CATEGORY_SCORE` and `LOW_CONFIDENCE` in `classifier.py` control when the app answers "other" or asks for a better photo.
- **Production**: restrict `allow_origins` in `main.py` to your domain.
