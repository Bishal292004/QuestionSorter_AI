
# Python 3.12 base image
FROM python:3.12-slim-bookworm

# Install system dependencies, Tesseract OCR and Node.js 22
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
    ca-certificates \
    curl \
    gnupg \
    tesseract-ocr \
    tesseract-ocr-eng \
    libglib2.0-0 \
    libgl1 \
    libgomp1 && \
    curl -fsSL https://deb.nodesource.com/setup_22.x -o /tmp/nodesource_setup.sh && \
    bash /tmp/nodesource_setup.sh && \
    apt-get install -y --no-install-recommends nodejs && \
    rm -rf /var/lib/apt/lists/* /tmp/nodesource_setup.sh

# Configure Python
ENV PYTHONUNBUFFERED=1
ENV PYTHONIOENCODING=utf-8
ENV PYTHON_PATH=/opt/venv/bin/python
ENV TESSERACT_CMD=/usr/bin/tesseract

# Create Python virtual environment
RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:${PATH}"

WORKDIR /app

# Install Node.js dependencies
COPY package*.json ./
RUN npm ci --omit=dev

# Install Python dependencies
COPY python-worker/requirements.txt ./python-worker/requirements.txt
RUN pip install --no-cache-dir -r python-worker/requirements.txt

# Copy application source code
COPY src/ ./src/
COPY python-worker/ ./python-worker/

# Production defaults
ENV NODE_ENV=production
# ENV RUN_WORKER_IN_PROCESS=false

# Render web service port
EXPOSE 10000

# Default command: Express API
CMD ["npm", "start"]
