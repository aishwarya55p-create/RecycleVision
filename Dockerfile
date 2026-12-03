FROM python:3.11-slim
WORKDIR /srv/recyclevision
COPY backend/requirements.txt backend/requirements.txt
RUN pip install --no-cache-dir --extra-index-url https://download.pytorch.org/whl/cpu -r backend/requirements.txt
COPY backend backend
COPY frontend frontend
WORKDIR /srv/recyclevision/backend
EXPOSE 8000
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
