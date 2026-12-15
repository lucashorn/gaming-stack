import os
import re

# Tenta carregar .env manualmente para garantir variáveis de ambiente carregadas
_env_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".env")
if os.path.exists(_env_path):
    try:
        with open(_env_path, "r", encoding="utf-8") as _f:
            for _line in _f:
                _line = _line.strip()
                if _line and not _line.startswith("#"):
                    _parts = _line.split("=", 1)
                    if len(_parts) == 2:
                        _k, _v = _parts[0].strip(), _parts[1].strip()
                        if (_v.startswith('"') and _v.endswith('"')) or (_v.startswith("'") and _v.endswith("'")):
                            _v = _v[1:-1]
                        os.environ[_k] = _v
    except Exception as e:
        print("[WARNING] Erro ao ler .env manualmente:", e)

HOST = os.environ.get("HOST", "0.0.0.0")
PORT = int(os.environ.get("PORT", 8085))

# Calcula caminhos dinâmicos relativos ao local de instalação
DEFAULT_BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE_DIR = os.environ.get("BASE_DIR", DEFAULT_BASE_DIR)

VOTES_FILE = os.path.join(BASE_DIR, "votes.json")
CS_VOTES_FILE = os.path.join(BASE_DIR, "cs_votes.json")
GAMES_LOG = os.environ.get("URBAN_LOG_PATH", "/mnt/urt-logs/games.log")
STATS_FILE = os.path.join(BASE_DIR, "kills_stats.json")
CS_STATS_FILE = os.path.join(BASE_DIR, "cs_stats.json")

# Tenta localizar a pasta do css-server ao lado da pasta urban se não for definido no ambiente
DEFAULT_CS_LOGS = os.path.abspath(os.path.join(BASE_DIR, "..", "css-server", "server", "cstrike", "logs"))
CS_LOGS_DIR = os.environ.get("CS_LOGS_DIR", DEFAULT_CS_LOGS)

DB_FILE = os.environ.get("DB_FILE", os.path.join(BASE_DIR, "urban.db"))
AVATARS_DIR = os.environ.get("AVATARS_DIR", os.path.join(BASE_DIR, "avatars"))

# Controle de start/stop dos servidores de jogo via socket do Docker.
# Vazio = deployment bare-metal (usa subprocess/pkill como antes).
URT_CONTAINER_NAME = os.environ.get("URT_CONTAINER_NAME", "")
CS_CONTAINER_NAME = os.environ.get("CS_CONTAINER_NAME", "")
URT_SERVER_CFG_PATH = os.environ.get("URT_SERVER_CFG_PATH", "/mnt/urt-config/server.cfg")
URT_MAPCYCLE_PATH = os.environ.get("URT_MAPCYCLE_PATH", "/mnt/urt-config/mapcycle.txt")
CS_BOOT_MAP_PATH = os.environ.get("CS_BOOT_MAP_PATH", "")


if not os.path.exists(AVATARS_DIR):
    os.makedirs(AVATARS_DIR)

def clean_name(name):
    """Remove códigos de cores do Urban Terror (^1, ^2, etc)"""
    if not name: return ""
    return re.sub(r'\^\d', '', name)
INITIAL_PARSE_DONE = False

# Senha das ações administrativas do painel (reset de votos, iniciar servidor...).
# Defina ADMIN_PASSWORD no ambiente; o padrão é só para desenvolvimento.
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "changeme")
