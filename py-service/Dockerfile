FROM python:3.11-slim-bookworm AS runtime
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_DISABLE_PIP_VERSION_CHECK=1 \
    OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 \
    HF_HOME=/app/cache/huggingface HF_HUB_DISABLE_TELEMETRY=1 \
    HOME=/app/cache TOKENIZERS_PARALLELISM=false
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --system --uid 10001 --home-dir /app/cache --create-home ai
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install --index-url https://download.pytorch.org/whl/cpu torch==2.14.1+cpu
COPY requirements.txt .
# InsightFace requests GUI OpenCV by name. Provide its dependencies with headless OpenCV.
RUN --mount=type=cache,target=/root/.cache/pip \
    pip install -r requirements.txt && pip install --no-deps insightface==2.0
COPY app/ app/
COPY models/ models/
ENV EMBEDDING_MODEL_REVISION=e8f8c211226b894fcb81acc59f3b34ba3efd5f42
USER ai
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=90s --retries=3 \
  CMD python -c "import os,urllib.request as u; u.urlopen(u.Request('http://127.0.0.1:8000/health',headers={'Authorization':'Bearer '+os.environ['AI_SERVICE_API_KEY']}),timeout=3).close()"
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1"]
