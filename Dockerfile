FROM python:3.13-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY server.py .
COPY worker.py .
COPY frontend frontend
USER 10001
ENV PORT=8080
CMD ["python","server.py"]
