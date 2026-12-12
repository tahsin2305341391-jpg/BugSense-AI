# Build from the REPOSITORY ROOT so models/ and results/ are in the context:
#   docker build -f backend/Dockerfile -t bugsense-api .
#   docker run -p 8000:8000 -v bugsense-data:/data bugsense-api
FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    BUGSENSE_MODEL_DIR=/app/models \
    BUGSENSE_RESULTS_DIR=/app/results \
    BUGSENSE_REPORTS_DIR=/app/reports \
    BUGSENSE_DATABASE_URL=sqlite:////data/bugsense.db \
    PORT=8000

WORKDIR /app/backend
COPY backend/requirements.txt .
RUN pip install -r requirements.txt

COPY backend/app ./app
COPY models /app/models
COPY results /app/results
COPY reports /app/reports
COPY scripts /app/scripts

# Fail the build early if checkpoints are missing or are Git LFS pointers.
RUN python /app/scripts/verify_artifacts.py /app/models

RUN useradd --create-home appuser && mkdir -p /data && chown appuser /data
USER appuser
VOLUME ["/data"]
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD python -c "import urllib.request,os;urllib.request.urlopen(f'http://127.0.0.1:{os.environ.get(\"PORT\",\"8000\")}/api/health')" || exit 1
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT} --workers 1"]
