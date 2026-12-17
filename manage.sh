#!/bin/bash
# ============================================================
# GAMING STACK - Script de Gerenciamento
# ============================================================

COMPOSE="docker compose"
STACK_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

cd "$STACK_DIR"

show_help() {
    echo ""
    echo "  🎮  GAMING STACK - Gerenciador"
    echo "  ================================"
    echo ""
    echo "  Uso: ./manage.sh [comando]"
    echo ""
    echo "  Comandos:"
    echo "    start         - Sobe todos os servidores"
    echo "    stop          - Para todos os servidores"
    echo "    restart       - Reinicia todos"
    echo "    status        - Mostra status dos containers"
    echo "    logs          - Logs em tempo real (Ctrl+C para sair)"
    echo "    logs-css      - Logs do CS:S"
    echo "    logs-urt      - Logs do Urban Terror"
    echo "    logs-web      - Logs do Painel Web"
    echo "    build         - (Re)constrói as imagens Docker"
    echo "    rebuild       - Para, reconstrói e sobe"
    echo "    css-map MAP   - Troca mapa do CS:S (ex: ./manage.sh css-map de_inferno)"
    echo "    update-css    - Força atualizar o CS:S (jogo + SourceMod/CSSDM + gamedata)"
    echo "                    --check  só compara a versão com a da Steam (não mexe em nada)"
    echo "                    --force  atualiza mesmo que já esteja na versão atual"
    echo "                    -y       não pede confirmação"
    echo "    shell-css     - Shell dentro do container CS:S"
    echo "    shell-urt     - Shell dentro do container UrT"
    echo "    shell-web     - Shell dentro do container do painel"
    echo ""
}

case "$1" in
    start)
        echo "🚀 Subindo Gaming Stack..."
        $COMPOSE up -d
        echo ""
        echo "✅ Servidores online!"
        echo "   🎮 CS:S:        porta 27015"
        echo "   🔫 Urban Terror: porta 27960"
        echo "   🌐 Painel Web:   http://localhost:8085"
        ;;
    stop)
        echo "🛑 Parando Gaming Stack..."
        $COMPOSE down
        ;;
    restart)
        echo "🔄 Reiniciando Gaming Stack..."
        $COMPOSE restart
        ;;
    status)
        $COMPOSE ps
        ;;
    logs)
        $COMPOSE logs -f
        ;;
    logs-css)
        $COMPOSE logs -f css-server
        ;;
    logs-urt)
        $COMPOSE logs -f urbanterror
        ;;
    logs-web)
        $COMPOSE logs -f web-panel
        ;;
    build)
        echo "🔨 Construindo imagens Docker..."
        $COMPOSE build
        ;;
    rebuild)
        echo "🔨 Reconstruindo e subindo tudo..."
        $COMPOSE down
        $COMPOSE build
        $COMPOSE up -d
        ;;
    css-map)
        MAP="$2"
        if [ -z "$MAP" ]; then
            echo "❌ Informe o mapa: ./manage.sh css-map de_inferno"
            exit 1
        fi
        echo "🗺️  Trocando mapa do CS:S para: $MAP"
        # Usa a API do painel (mesma lógica do botão "Iniciar Servidor"): ela
        # grava o mapa em cfg/boot_map.txt e reinicia o container, que sobe
        # direto nesse mapa via "+map" (nao faz mais changelevel ao vivo -
        # isso cortava o carregamento de mapas grandes como de_cache/de_mirage
        # no meio do boot). Ou seja, isso aqui DERRUBA quem estiver conectado.
        curl -s -X POST http://localhost:8085/api/cs/start \
            -H "Content-Type: application/json" \
            -d "{\"map\": \"$MAP\"}" \
            && echo "" \
            || echo "❌ Não foi possível falar com o painel web em http://localhost:8085"
        ;;
    update-css)
        # Atualiza o CS:S de verdade. Um "build" comum NÃO puxa update da Valve
        # (a camada do SteamCMD fica em cache), e addons/ é volume semeado com
        # "cp -n" (binários/gamedata novos da imagem não entram sozinhos).
        shift
        CHECK=0; FORCE=0; YES=0
        for a in "$@"; do
            case "$a" in
                --check) CHECK=1 ;;
                --force) FORCE=1 ;;
                -y|--yes) YES=1 ;;
                *) echo "❌ Opção desconhecida: $a"; exit 1 ;;
            esac
        done
        IMG="$($COMPOSE images -q css-server 2>/dev/null | head -n1)"
        [ -n "$IMG" ] || IMG="gaming-stack-css-server"
        CUR="$(docker run --rm --entrypoint sh "$IMG" -c "sed -n 's/^PatchVersion=//p' /home/steam/css/cstrike/steam.inf" 2>/dev/null | tr -d '\r')"
        echo "📦 Versão do CS:S na imagem atual: ${CUR:-desconhecida}"
        UTD=""
        if [ -n "$CUR" ]; then
            RESP="$(curl -fsS "https://api.steampowered.com/ISteamApps/UpToDateCheck/v1/?appid=240&version=$CUR" 2>/dev/null)"
            case "$RESP" in
                *'"up_to_date":true'*)  UTD=yes ;;
                *'"up_to_date":false'*) UTD=no
                    REQ="$(echo "$RESP" | sed -n 's/.*"required_version":\([0-9]*\).*/\1/p')"
                    echo "⬆️  A Steam exige a versão: ${REQ:-mais nova}" ;;
                *) echo "⚠️  Não consegui consultar a Steam agora." ;;
            esac
        fi
        [ "$UTD" = yes ] && echo "✅ Já está na versão atual da Steam."
        [ "$CHECK" = 1 ] && exit 0
        if [ "$UTD" = yes ] && [ "$FORCE" != 1 ]; then
            echo "Nada a fazer. Use --force para reconstruir mesmo assim."
            exit 0
        fi
        if [ "$YES" != 1 ]; then
            echo "⚠️  Isso reconstrói a imagem e RECRIA o container css-server: derruba quem estiver conectado."
            read -r -p "Continuar? [s/N] " ANS
            case "$ANS" in s|S|y|Y) ;; *) echo "Cancelado."; exit 0 ;; esac
        fi
        # 1) backup dos addons (volume do host) antes de qualquer coisa
        mkdir -p data/css/backups
        BK="data/css/backups/addons_pre_update_$(date +%Y%m%d_%H%M).tar.gz"
        echo "💾 Backup dos addons em $BK"
        tar -czf "$BK" -C data/css/cstrike addons || { echo "❌ Backup falhou, abortando."; exit 1; }
        # 2) rebuild sem cache (o SteamCMD às vezes falha com "Missing configuration": tenta 3x)
        OK=0
        for i in 1 2 3; do
            echo "🔨 Reconstruindo imagem do css-server sem cache (tentativa $i/3)..."
            if $COMPOSE build --no-cache css-server; then OK=1; break; fi
        done
        [ "$OK" = 1 ] || { echo "❌ Build falhou. O servidor atual NÃO foi tocado."; exit 1; }
        # 3) atualiza no volume os binários/gamedata do SourceMod/Metamod/CSSDM
        #    (configs, data, logs, plugins e scripting ficam como estão)
        echo "🧩 Atualizando binários e gamedata nos addons..."
        $COMPOSE run --rm --no-deps --entrypoint sh css-server -c \
            'tar -C /home/steam/seed/addons --exclude=./sourcemod/configs --exclude=./sourcemod/data --exclude=./sourcemod/logs --exclude=./sourcemod/plugins --exclude=./sourcemod/scripting -cf - . | tar -C /home/steam/css/cstrike/addons --no-overwrite-dir -m -xf -' \
            || { echo "❌ Falha ao atualizar addons. Backup em $BK. O servidor atual NÃO foi tocado."; exit 1; }
        # 4) sobe com a imagem nova
        echo "🚀 Recriando o css-server..."
        $COMPOSE up -d --no-build css-server
        echo "✅ Pronto. Versão agora: $($COMPOSE exec -T css-server sed -n 's/^PatchVersion=//p' /home/steam/css/cstrike/steam.inf 2>/dev/null | tr -d '\r')"
        echo "   (backup dos addons: $BK)"
        ;;
    shell-css)
        docker exec -it css-server bash
        ;;
    shell-urt)
        docker exec -it urbanterror bash
        ;;
    shell-web)
        docker exec -it web-panel bash
        ;;
    *)
        show_help
        ;;
esac
