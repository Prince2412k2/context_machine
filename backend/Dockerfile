# Builder 
# --------------------------------------------------------
FROM python:3.12-slim AS builder

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

WORKDIR /app

# Build deps only (no fat)
RUN apt-get update && apt-get install -y --no-install-recommends \
  build-essential \
  && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .

# Install all dependencies into /install instead of system
RUN pip install --no-cache-dir --prefix=/install -r requirements.txt

COPY app ./app


# Runtime 
# --------------------------------------------------------
FROM python:3.12-slim AS runtime

# Only runtime deps (slim)
RUN apt-get update && apt-get install -y --no-install-recommends \
  ffmpeg tesseract-ocr \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Copy only what we need
COPY --from=builder /install /usr/local
COPY --from=builder /app /app

# Create a user
RUN useradd -m appuser
USER appuser

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
