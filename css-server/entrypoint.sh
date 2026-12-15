#!/bin/bash
set -e

MAP="${CSS_MAP:-de_dust2}"
MAXPLAYERS="${CSS_MAXPLAYERS:-14}"
PORT="${CSS_PORT:-27015}"

# O painel web escreve o mapa votado aqui (cfg/boot_map.txt, parte do
# volume compartilhado montado em /home/steam/css/cstrike/cfg) antes de
# pedir pro container (re)iniciar. Isso substitui o antigo fluxo de
# mudar de mapa via RCON changelevel depois do boot - o servidor agora
# sobe direto no mapa certo via "+map", sem precisar de changelevel pra
# aplicar o voto do site (evita o caso de alguem conectar ainda no mapa
# default e o servidor trocar de mapa debaixo dele).
BOOT_MAP_FILE="/home/steam/css/cstrike/cfg/boot_map.txt"
if [ -f "$BOOT_MAP_FILE" ]; then
    FILE_MAP="$(tr -d '[:space:]' < "$BOOT_MAP_FILE")"
    if [ -n "$FILE_MAP" ]; then
        MAP="$FILE_MAP"
    fi
fi

echo "========================================="
echo " CS:S Server Iniciando..."
echo " Mapa:        $MAP"
echo " Max Players: $MAXPLAYERS"
echo " Porta:       $PORT"
echo "========================================="

# Atualiza servidor se solicitado
if [ "${UPDATE_ON_START:-0}" = "1" ]; then
    echo "[INFO] Atualizando CS:S via SteamCMD..."
    /home/steam/steamcmd/steamcmd.sh \
        +force_install_dir /home/steam/css \
        +login anonymous \
        +app_update 232330 \
        +quit
fi

cd /home/steam/css

# ------------------------------------------------------------
# Primeiro boot: cfg/ e addons/ são volumes do host (./data/css/cstrike/*).
# Popula o que faltar com o snapshot da imagem (Metamod, SourceMod, cfgs
# padrão do CS:S) sem sobrescrever nada que você já editou (cp -n).
# ------------------------------------------------------------
cp -rn /home/steam/seed/addons/. /home/steam/css/cstrike/addons/ 2>/dev/null || true
cp -rn /home/steam/seed/cfg/. /home/steam/css/cstrike/cfg/ 2>/dev/null || true
# Plugins próprios deste repositório: sempre atualizados a cada build.
cp -f /home/steam/custom/plugins/*.smx /home/steam/css/cstrike/addons/sourcemod/plugins/ 2>/dev/null || true
cp -n /home/steam/custom/translations/* /home/steam/css/cstrike/addons/sourcemod/translations/ 2>/dev/null || true
cp -n /home/steam/custom/configs/* /home/steam/css/cstrike/addons/sourcemod/configs/ 2>/dev/null || true

# ------------------------------------------------------------
# Valores do .env -> cfg/zz_stack_env.cfg (executado ao final de server.cfg
# e do on_server_start do WarMod, então sempre vence). Aspas são removidas
# dos valores para não quebrar a sintaxe do cfg.
# ------------------------------------------------------------
q() { printf '%s' "$1" | tr -d '"\r\n;'; }
ENV_CFG="/home/steam/css/cstrike/cfg/zz_stack_env.cfg"
{
    echo "// GERADO AUTOMATICAMENTE a cada start a partir do .env - não edite."
    echo "hostname \"$(q "${CSS_HOSTNAME:-Gaming Stack - CS:S}")\""
    echo "rcon_password \"$(q "${RCON_PASSWORD:-changeme}")\""
    echo "sv_password \"$(q "${CSS_SV_PASSWORD:-}")\""
    if [ -n "${SERVER_IP:-}" ]; then
        echo "sv_downloadurl \"http://$(q "$SERVER_IP"):${WEB_PORT:-8085}/cstrike/\""
    else
        echo "// SERVER_IP não definido no .env: FastDL desativado (jogadores não baixam mapas custom)."
    fi
} > "$ENV_CFG"
[ -n "${SERVER_IP:-}" ] || echo "[WARN] SERVER_IP não definido no .env - FastDL de mapas desativado."

# Aguarda o web-panel terminar de popular o volume compartilhado de mapas
# (web-panel sobe primeiro via depends_on e copia os mapas no seu startup).
# Espera pelo arquivo .ready em vez de só "pasta não-vazia": num volume novo
# (primeiro boot numa máquina), "não-vazia" fica true assim que o PRIMEIRO
# arquivo chega, e a cópia dos ~600MB de mapas ainda pode estar no meio -
# isso fazia o css-server pegar uma cópia parcial e faltar justamente o mapa
# votado. .ready só existe depois que o web-panel termina a cópia de verdade.
echo "[INFO] Aguardando mapas customizados no volume compartilhado..."
WAIT=0
while [ ! -f /mnt/css-maps/.ready ] && [ $WAIT -lt 180 ]; do
    sleep 2
    WAIT=$((WAIT + 2))
done
if [ ! -f /mnt/css-maps/.ready ]; then
    echo "[WARN] web-panel não sinalizou fim da cópia de mapas em 180s, continuando mesmo assim."
fi

# Copia mapas do volume compartilhado para a instalação do CS:S
if [ "$(ls -A /mnt/css-maps 2>/dev/null)" ]; then
    echo "[INFO] Copiando mapas customizados para o servidor CS:S..."
    cp -n /mnt/css-maps/* /home/steam/css/cstrike/maps/ 2>/dev/null || true
    echo "[INFO] Mapas copiados:"
    ls /mnt/css-maps/
else
    echo "[WARN] Nenhum mapa customizado encontrado no volume. Continuando sem eles."
fi

# Inicia o servidor (loop para reiniciar se cair)
while true; do
    echo "[INFO] Iniciando srcds_run..."
    ./srcds_run \
        -game cstrike \
        -console \
        -usercon \
        +maxplayers "$MAXPLAYERS" \
        +map "$MAP" \
        -ip 0.0.0.0 \
        -port "$PORT" \
        -nohltv \
        +sv_logfile 1 \
        || true

    echo "[WARN] Servidor encerrado. Reiniciando em 5s..."
    sleep 5
done
