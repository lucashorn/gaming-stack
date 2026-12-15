# ============================================================
# Dockerfile - Urban Terror 4.3 Dedicated Server
# Os arquivos do jogo NÃO ficam neste repositório: são baixados
# do CDN oficial da FrozenSand durante o build.
# ============================================================

FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive

# Dependências do binário 64-bit do UrT + ferramentas de download
RUN apt-get update && \
    apt-get install -y \
        libsdl2-2.0-0 \
        libogg0 \
        libvorbis0a \
        libvorbisfile3 \
        curl \
        ca-certificates \
        unzip \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Usuário não-root para rodar o servidor
RUN useradd -m -s /bin/bash urt

# Download do Urban Terror 4.3.4 (~1.4 GB) direto da FrozenSand.
# Para usar outro mirror/versão: docker compose build --build-arg URT_URL=...
ARG URT_URL=https://cdn.urbanterror.info/urt/43/releases/zips/UrbanTerror434_full.zip
RUN curl -fL --retry 3 -o /tmp/urt.zip "$URT_URL" && \
    unzip -q /tmp/urt.zip -d /tmp/urt && \
    SRC="$(dirname "$(find /tmp/urt -name Quake3-UrT-Ded.x86_64 | head -n1)")" && \
    cp -a "$SRC"/. /home/urt/ && \
    rm -rf /tmp/urt /tmp/urt.zip && \
    chmod +x /home/urt/Quake3-UrT-Ded.x86_64 && \
    mkdir -p /home/urt/q3ut4/logs && \
    chown -R urt:urt /home/urt

USER urt
WORKDIR /home/urt

EXPOSE 27960/udp
EXPOSE 27960/tcp

COPY --chown=root:root entrypoint.sh /entrypoint.sh
USER root
RUN chmod +x /entrypoint.sh
USER urt

ENTRYPOINT ["/entrypoint.sh"]
