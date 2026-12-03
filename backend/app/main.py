"""RecycleVision API.

Run from the backend/ folder:
    uvicorn app.main:app --reload
Then open http://localhost:8000
"""

import io
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from pydantic import BaseModel
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps, UnidentifiedImageError

from . import auth
from .classifier import WasteClassifier
from .disposal import all_guides, get_guide

MAX_UPLOAD_BYTES = 8 * 1024 * 1024
ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "image/bmp", "image/gif"}
FRONTEND_DIR = Path(__file__).resolve().parent.parent.parent / "frontend"


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.classifier = WasteClassifier()
    yield


app = FastAPI(title="RecycleVision API", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


class RegisterBody(BaseModel):
    name: str
    email: str
    password: str


class LoginBody(BaseModel):
    email: str
    password: str


def _token(authorization: str | None) -> str:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(401, "Not signed in.")
    return authorization[7:].strip()


@app.post("/api/auth/register")
def register(body: RegisterBody):
    try:
        return auth.register(body.name, body.email, body.password)
    except ValueError as e:
        raise HTTPException(400, str(e))


@app.post("/api/auth/login")
def login(body: LoginBody):
    try:
        return auth.login(body.email, body.password)
    except ValueError as e:
        raise HTTPException(401, str(e))


@app.get("/api/auth/me")
def me(authorization: str | None = Header(default=None)):
    user = auth.user_for_token(_token(authorization))
    if not user:
        raise HTTPException(401, "Session expired. Please sign in again.")
    return {"user": user}


@app.post("/api/auth/logout")
def logout(authorization: str | None = Header(default=None)):
    auth.logout(_token(authorization))
    return {"ok": True}


@app.get("/api/health")
def health():
    clf = app.state.classifier
    return {"status": "ok", "model": {"name": clf.name, "mode": clf.mode}, "device": clf.device}


@app.get("/api/categories")
def categories():
    return {"categories": all_guides()}


@app.post("/api/classify")
def classify(file: UploadFile = File(...)):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(415, "Unsupported file type. Upload a JPG, PNG, WebP, BMP or GIF image.")

    data = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(413, "Image is larger than 8 MB. Resize it and try again.")
    if not data:
        raise HTTPException(400, "The uploaded file is empty.")

    try:
        image = Image.open(io.BytesIO(data))
        image.load()
        image = ImageOps.exif_transpose(image).convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(400, "This file could not be read as an image.")

    result = app.state.classifier.predict(image)
    result["disposal"] = get_guide(result["category"])
    return result


# The frontend is mounted last so it never shadows /api routes.
if FRONTEND_DIR.exists():
    app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
