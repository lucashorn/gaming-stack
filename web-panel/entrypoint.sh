#!/bin/bash
set -e

echo "========================================="
echo " Painel Web + FastDL Iniciando..."
echo "========================================="

# Copia os mapas customizados embutidos na imagem para o volume compartilhado
# Assim o CS:S server também tem acesso a eles via volume
mkdir -p /mnt/css-maps
rm -f /mnt/css-maps/.ready
if [ -d "/app/cstrike/maps" ] && [ "$(ls -A /app/cstrike/maps)" ]; then
    echo "[INFO] Sincronizando mapas customizados para volume compartilhado..."
    cp -n /app/cstrike/maps/* /mnt/css-maps/ 2>/dev/null || true
    echo "[INFO] Mapas disponíveis para FastDL e CS:S server."
fi
# Sinaliza pro css-server que a cópia terminou de verdade - antes disso ele só
# checava "pasta não-vazia", o que num volume novo/vazio (primeiro boot numa
# máquina) libera o css-server assim que o PRIMEIRO arquivo chega, podendo
# perder mapas que ainda não tinham sido copiados (ex.: o mapa votado).
touch /mnt/css-maps/.ready

# Garante pastas necessárias
mkdir -p /app/avatars

echo "[INFO] Iniciando servidor Python na porta ${PORT:-8085}..."
exec python3 server.py
