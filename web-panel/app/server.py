import os
import threading
from http.server import HTTPServer, ThreadingHTTPServer

from core.config import HOST, PORT, BASE_DIR
from core.database import init_db
from core.router import router

from urban.stats import load_stats, migrate_history_to_db, update_cached_match_stats
from urban.parser import parse_logs_worker
from cs.stats import load_stats as cs_load_stats, update_cached_match_stats as cs_update_cached_match_stats
from cs.parser import parse_logs_worker as cs_parse_logs_worker

import core.routes
import urban.routes
import cs.routes
import minigames.routes

if __name__ == "__main__":
    os.chdir(BASE_DIR)

    init_db()

    load_stats()
    cs_load_stats()
    migrate_history_to_db()
    update_cached_match_stats()
    cs_update_cached_match_stats()
    
    t = threading.Thread(target=parse_logs_worker, daemon=True)
    t.start()
    
    t_cs = threading.Thread(target=cs_parse_logs_worker, daemon=True)
    t_cs.start()

    from core.router import BaseServerHandler
    # ThreadingHTTPServer em vez de HTTPServer simples: o painel serve FastDL
    # (mapas/sons do CS:S, potencialmente dezenas de MB) e com HTTPServer puro
    # uma unica conexao lenta (ex.: varios jogadores baixando mapa ao mesmo
    # tempo) trava TODAS as outras requisicoes atras dela na fila - inclusive
    # chamadas simples de API. Cada conexao agora roda na sua propria thread.
    ThreadingHTTPServer.allow_reuse_address = True
    ThreadingHTTPServer.daemon_threads = True
    server = ThreadingHTTPServer((HOST, PORT), BaseServerHandler)
    print(f"Servidor modular rodando em http://{HOST}:{PORT}")
    server.serve_forever()