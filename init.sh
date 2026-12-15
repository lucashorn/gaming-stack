#!/bin/bash
# Prepara as pastas/arquivos que o docker-compose monta como volume.
# (Se um arquivo montado não existir, o Docker cria uma PASTA no lugar.)
set -e
cd "$(dirname "${BASH_SOURCE[0]}")"

mkdir -p data/web/avatars data/urt/q3ut4/logs data/css/cstrike/logs \
         data/css/cstrike/addons web-panel/app/cstrike/maps

for f in urban.db votes.db; do [ -e "data/web/$f" ] || : > "data/web/$f"; done
for f in votes.json cs_votes.json; do [ -e "data/web/$f" ] || echo '[]' > "data/web/$f"; done
for f in kills_stats.json cs_stats.json; do [ -e "data/web/$f" ] || echo '{}' > "data/web/$f"; done
[ -e data/css/cstrike/cfg/boot_map.txt ] || echo 'de_dust2' > data/css/cstrike/cfg/boot_map.txt
[ -e .env ] || cp .env.example .env

# Preenche SERVER_IP no .env com o IP da máquina, se ainda estiver vazio.
if grep -q '^SERVER_IP=$' .env; then
    IP="$(hostname -I 2>/dev/null | awk '{print $1}')"
    if [ -n "$IP" ]; then
        sed -i "s|^SERVER_IP=$|SERVER_IP=$IP|" .env
        echo "SERVER_IP preenchido automaticamente com $IP (confira no .env)."
    fi
fi

# O container do CS:S roda como UID 1000 (usuário "steam"); o do painel roda como root.
# Garante que o servidor consiga escrever em cfg/, addons/ e logs/.
chmod -R a+rwX data/css data/urt data/web 2>/dev/null || true

echo "OK. Próximos passos:"
echo "  1) Edite o .env: RCON_PASSWORD, ADMIN_PASSWORD, SERVER_IP e os opcionais"
echo "  2) ./manage.sh build && ./manage.sh start"
