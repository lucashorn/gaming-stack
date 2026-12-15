#!/bin/bash
set -e

echo "========================================="
echo " Painel Web + FastDL Iniciando..."
echo "========================================="

# Copia os mapas customizados embutidos na imagem para o volume compartilhado
# Assim o CS:S server também tem acesso a eles via volume
mkdir -p /mnt/css-maps
rm -f /mnt/css-maps/.ready
# O repositório guarda os mapas grandes como .bsp.bz2 (limite de 100 MB por
# arquivo do GitHub). Descompacta os que ainda não existem como .bsp; o .bz2
# é mantido para o FastDL (o cliente do jogo baixa o .bz2 e é bem mais rápido).
for bz in /app/cstrike/maps/*.bsp.bz2; do
    [ -e "$bz" ] || continue
    bsp="${bz%.bz2}"
    if [ ! -f "$bsp" ]; then
        echo "[INFO] Descompactando $(basename "$bz")..."
        python3 -c "import bz2,shutil,sys; shutil.copyfileobj(bz2.open(sys.argv[1]), open(sys.argv[2],'wb'))" "$bz" "$bsp"
    fi
done

if [ -d "/app/cstrike/maps" ] && [ "$(ls -A /app/cstrike/maps)" ]; then
    echo "[INFO] Sincronizando mapas customizados para volume compartilhado..."
    for f in /app/cstrike/maps/*; do case "$f" in *.bz2) ;; *) cp -n "$f" /mnt/css-maps/ ;; esac; done 2>/dev/null || true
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
