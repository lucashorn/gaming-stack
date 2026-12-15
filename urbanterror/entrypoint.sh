#!/bin/bash
set -e

URT_BASE="/home/urt"
URT_MAP="${URT_MAP:-ut4_turnpike}"
URT_PORT="${URT_PORT:-27960}"
URT_CONFIG="${URT_CONFIG:-server.cfg}"

echo "========================================="
echo " Urban Terror Server Iniciando..."
echo " Mapa:    $URT_MAP"
echo " Porta:   $URT_PORT"
echo " Config:  $URT_CONFIG"
echo "========================================="

cd "$URT_BASE"

# Valores do .env -> q3ut4/stack_env.cfg (executado DEPOIS do server.cfg, então vence)
q() { printf '%s' "$1" | tr -d '"\r\n;'; }
{
    echo "// GERADO AUTOMATICAMENTE a cada start a partir do .env - não edite."
    echo "set sv_hostname \"$(q "${URT_HOSTNAME:-Gaming Stack - Urban Terror}")\""
    echo "set rconpassword \"$(q "${RCON_PASSWORD:-changeme}")\""
    echo "set g_password \"$(q "${URT_PASSWORD:-}")\""
    echo "set sv_maxclients \"$(q "${URT_MAXCLIENTS:-12}")\""
} > "$URT_BASE/q3ut4/stack_env.cfg"

# Garante que o symlink de homepath existe
mkdir -p /home/urt/.q3a/q3ut4/logs
ln -sf /home/urt/q3ut4/logs /home/urt/.q3a/q3ut4/logs 2>/dev/null || true

# Loop de reinício automático
while true; do
    echo "[INFO] Iniciando Quake3-UrT-Ded..."
    ./Quake3-UrT-Ded.x86_64 \
        +set fs_game q3ut4 \
        +set fs_basepath "$URT_BASE" \
        +set fs_homepath /home/urt \
        +set dedicated 2 \
        +set net_enabled 1 \
        +set net_ip 0.0.0.0 \
        +set net_port "$URT_PORT" \
        +set com_hunkmegs 128 \
        +exec "$URT_CONFIG" \
        +exec stack_env.cfg \
        || true

    echo "[WARN] Servidor UrT encerrado. Reiniciando em 5s..."
    sleep 5
done
