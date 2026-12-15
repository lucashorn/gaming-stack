# ============================================================
# Dockerfile - Painel Web (Python HTTP Server)
# Dashboard de estatísticas + FastDL + votação
# ============================================================

FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1

WORKDIR /app

# Dependências do sistema
RUN apt-get update && \
    apt-get install -y \
        sqlite3 \
        procps \
        curl \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Copia o código do painel
COPY app/ /app/

# Cria diretórios necessários
RUN mkdir -p /app/avatars /mnt/urt-logs /mnt/css-logs

# Instala dependências Python (se existir requirements.txt)
RUN pip install --no-cache-dir -r requirements.txt 2>/dev/null || true

EXPOSE 8085

COPY entrypoint.sh /entrypoint.sh
RUN chmod +x /entrypoint.sh

ENTRYPOINT ["/entrypoint.sh"]
