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
