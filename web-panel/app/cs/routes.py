import os
import json
import re
import sqlite3
import subprocess
import urllib.request
import threading
import xml.etree.ElementTree as ET
from core.router import router
from core.config import ADMIN_PASSWORD, DB_FILE, clean_name, CS_CONTAINER_NAME, CS_BOOT_MAP_PATH
from core.docker_ctl import docker_action
from core.avatar import get_player_avatars, get_player_avatars_bulk
from cs.stats import global_stats, stats_lock, cached_match_stats, cached_match_stats_lock
from cs.rcon import send_rcon, is_server_running
from cs.parser import current_match_stats, current_map_name

_schema_cache = {}
_schema_cache_lock = threading.Lock()

def fetch_steam_achievements(id64):
    """
    Busca as conquistas da Steam do jogador.
    Tenta a Steam Web API se STEAM_API_KEY estiver configurada.
    Caso contrário, usa o XML público da comunidade.
    Retorna dicionário { apiname: { name, description, unlocked, icon, icon_gray, unlock_time } } ou None.
    """
    if not id64:
        return None

    api_key = os.environ.get("STEAM_API_KEY")
    if api_key:
        try:
            app_id = "240"
            schema = None
            with _schema_cache_lock:
                schema = _schema_cache.get(app_id)
            
            if not schema:
                schema_url = f"https://api.steampowered.com/ISteamUserStats/GetSchemaForGame/v2/?key={api_key}&appid={app_id}&l=brazilian"
                req = urllib.request.Request(schema_url, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(req, timeout=5) as res:
                    schema_data = json.loads(res.read().decode("utf-8"))
                    ach_list = schema_data.get("game", {}).get("availableGameStats", {}).get("achievements", [])
                    schema = {}
                    for ach in ach_list:
                        apiname = ach.get("name")
                        if apiname:
                            schema[apiname] = {
                                "name": ach.get("displayName", apiname),
                                "description": ach.get("description", ""),
                                "icon": ach.get("icon", ""),
                                "icon_gray": ach.get("icongray", "")
                            }
                    if schema:
                        with _schema_cache_lock:
                            _schema_cache[app_id] = schema
            
            player_url = f"https://api.steampowered.com/ISteamUserStats/GetPlayerAchievements/v0001/?key={api_key}&steamid={id64}&appid={app_id}&l=brazilian"
            req = urllib.request.Request(player_url, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(req, timeout=5) as res:
                player_data = json.loads(res.read().decode("utf-8"))
                p_ach_list = player_data.get("playerstats", {}).get("achievements", [])
                
                result = {}
                for ach in p_ach_list:
                    apiname = ach.get("apiname")
                    if not apiname:
                        continue
                    
                    unlocked = ach.get("achieved") == 1
                    unlock_timestamp = ach.get("unlocktime", 0)
                    
                    meta = schema.get(apiname, {}) if schema else {}
                    result[apiname] = {
                        "name": meta.get("name", apiname),
                        "description": meta.get("description", ""),
                        "unlocked": unlocked,
                        "icon": meta.get("icon", ""),
                        "icon_gray": meta.get("icon_gray", ""),
                        "unlock_time": unlock_timestamp if unlocked and unlock_timestamp > 0 else None
                    }
                return result
        except Exception as e:
            print(f"[ERROR] Falha ao buscar conquistas pela Steam Web API para {id64}: {e}")
            pass

    # Fallback XML público
    try:
        url = f"https://steamcommunity.com/profiles/{id64}/stats/CS:S/?xml=1"
        req = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=5) as res:
            xml_data = res.read()
            root = ET.fromstring(xml_data)
            
            privacy_state = root.findtext("privacyState")
            if privacy_state and privacy_state != "public":
                return {}

            achievements_node = root.find("achievements")
            if achievements_node is None:
                return {}
            
            result = {}
            for ach in achievements_node.findall("achievement"):
                closed = ach.get("closed")
                apiname = ach.findtext("apiname")
                name = ach.findtext("name")
                description = ach.findtext("description") or ""
                icon_open = ach.findtext("iconOpen")
                icon_closed = ach.findtext("iconClosed")
                unlock_timestamp_text = ach.findtext("unlockTimestamp")
                
                unlock_time = None
                if unlock_timestamp_text:
                    try:
                        unlock_time = int(unlock_timestamp_text)
                    except ValueError:
                        pass

                if apiname:
                    result[apiname] = {
                        "name": name or apiname,
                        "description": description,
                        "unlocked": closed == "1",
                        "icon": icon_closed or "",
                        "icon_gray": icon_open or "",
                        "unlock_time": unlock_time
                    }
            return result
    except Exception as e:
        print(f"[ERROR] Falha ao buscar conquistas via XML para {id64}: {e}")
        return None

@router.get("/api/cs/status")
def cs_status(req, res):
    try:
        is_running = is_server_running()

        res.send_response(200)
        res.end_cors()
        res.end_headers()
        res.wfile.write(json.dumps({
            "running": is_running,
            # O CS:S não faz mais changelevel ao vivo pra aplicar o mapa
            # votado (só define o mapa de boot) - mantidos por
            # compatibilidade com o frontend, sempre "nada pendente".
            "changelevel_pending": False,
            "changelevel_target": None,
            "changelevel_error": None
        }).encode("utf-8"))
    except Exception as e:
        res.send_response(500)
        res.end_cors()
        res.end_headers()
        res.wfile.write(json.dumps({"error": str(e)}).encode("utf-8"))

@router.get("/api/cs/votes")
def api_cs_get_votes(req, res):
    from core.utils import load_cs_votes, today
    votes = [v for v in load_cs_votes() if v.get("date") == today()]
    res.send_response(200)
    res.end_cors()
    res.send_header("Content-Type", "application/json")
    res.end_headers()
    res.wfile.write(json.dumps(votes).encode("utf-8"))

@router.post("/api/cs/votes/add")
def api_cs_add_vote(req, res):
    from core.utils import load_cs_votes, save_cs_votes, today
    data = req["body"]
    if not data or "user" not in data or "map" not in data:
        res.send_response(400)
        res.end_cors()
        res.end_headers()
        res.wfile.write(b"Invalid request")
        return
        
    all_votes = load_cs_votes()
    filtered_votes = [v for v in all_votes if not (v.get("user") == data["user"] and v.get("date") == today())]
    
    new_vote = {
        "user": data["user"],
        "map": data["map"],
        "date": today()
    }
    filtered_votes.append(new_vote)
    save_cs_votes(filtered_votes)
    
    res.send_response(200)
    res.end_cors()
    res.send_header("Content-Type", "application/json")
    res.end_headers()
    res.wfile.write(json.dumps({"status": "success"}).encode("utf-8"))

@router.post("/api/cs/votes/reset")
def api_cs_reset_votes(req, res):
    from core.utils import save_cs_votes
    data = req["body"]
    if data.get("password") != ADMIN_PASSWORD:
        res.send_response(403)
        res.end_cors()
        res.end_headers()
        res.wfile.write(b"Senha invalida")
        return
    save_cs_votes([])
    res.send_response(200)
    res.end_cors()
    res.end_headers()
    res.wfile.write(b"OK")

@router.post("/api/cs/start")
def cs_start(req, res):
    try:
        data = req.get("body", {})
        map_name = data.get("map", "")
        config_name = data.get("config", "")

        from core.utils import load_cs_votes, today
        if not map_name:
            votes = [v for v in load_cs_votes() if v.get("date") == today()]
            if votes:
                map_counts = {}
                for v in votes:
                    m = v.get("map")
                    if m: map_counts[m] = map_counts.get(m, 0) + 1
                if map_counts:
                    map_name = max(map_counts, key=map_counts.get)

        if CS_CONTAINER_NAME:
            # O mapa votado/pedido só define com QUE MAPA o servidor vai
            # subir da próxima vez que (re)iniciar - nunca um changelevel
            # ao vivo. Isso evita trocar o mapa debaixo de quem já está
            # conectado (e principalmente evita cortar o carregamento de
            # mapas grandes como de_cache/de_mirage no meio do boot, que
            # era o efeito colateral do changelevel pós-boot antigo). Se o
            # servidor já estiver rodando, o mapa fica só marcado pra
            # próxima vez - "iniciar" não reinicia quem já está de pé.
            if map_name and CS_BOOT_MAP_PATH:
                try:
                    with open(CS_BOOT_MAP_PATH, "w", encoding="utf-8") as f:
                        f.write(map_name)
                except OSError as e:
                    print(f"[WARN] Não foi possível escrever o mapa de boot do CS:S: {e}")

            was_running = is_server_running()
            docker_action(CS_CONTAINER_NAME, "start")

            message = "Servidor de CS:S Iniciado!"
            if was_running:
                message = "Servidor já está rodando - o mapa votado será aplicado no próximo início." if map_name else "Servidor já está rodando."

            res.send_response(200)
            res.end_cors()
            res.end_headers()
            res.wfile.write(json.dumps({"status": "success", "message": message}).encode("utf-8"))
            return

        script_path = os.environ.get("CS_SERVER_SCRIPT", "/var/docker/css-server/start_css_server.sh")
        if os.path.exists(script_path):
            args = ["/bin/bash", script_path]
            if map_name or config_name:
                args.append(map_name)
                args.append(config_name)
                
            subprocess.Popen(args, cwd=os.path.dirname(script_path))
            res.send_response(200)
            res.end_cors()
            res.end_headers()
            res.wfile.write(json.dumps({"status": "success", "message": "Servidor de CS:S Iniciado!"}).encode("utf-8"))
        else:
            res.send_response(404)
            res.end_cors()
            res.end_headers()
            res.wfile.write(json.dumps({"status": "error", "message": "Script de inicialização não encontrado."}).encode("utf-8"))
    except Exception as e:
        res.send_response(500)
        res.end_cors()
        res.end_headers()
        res.wfile.write(json.dumps({"status": "error", "message": str(e)}).encode("utf-8"))

@router.post("/api/cs/stop")
def cs_stop(req, res):
    try:
        if CS_CONTAINER_NAME:
            docker_action(CS_CONTAINER_NAME, "stop")
        else:
            subprocess.run(["killall", "-q", "srcds_linux"])
            subprocess.run(["killall", "-q", "srcds_run"])
        res.send_response(200)
        res.end_cors()
        res.end_headers()
        res.wfile.write(json.dumps({"status": "success", "message": "Servidor de CS:S Desligado!"}).encode("utf-8"))
    except Exception as e:
        res.send_response(500)
        res.end_cors()
        res.end_headers()
        res.wfile.write(json.dumps({"status": "error", "message": str(e)}).encode("utf-8"))

@router.get("/api/cs/server-live")
def cs_server_live(req, res):
    is_running = is_server_running()
    if not is_running:
        res.send_response(200)
        res.end_cors()
        res.send_header("Content-Type", "application/json")
        res.end_headers()
        res.wfile.write(json.dumps({"running": False, "players": [], "map": ""}).encode("utf-8"))
        return
        
    status_text = send_rcon("status")
    players = []
    
    lines = status_text.split('\n')
    for line in lines:
        m = re.match(r'^#\s+\d+\s+"(.+?)"\s+([^\s]+)\s+(?:[^\s]+\s+)?(\d+)?', line.strip())
        if m:
            name = m.group(1)
            steamid = m.group(2)
            ping = m.group(3) if m.group(3) else "0"
            
            # Puxar avatar
            avatar_url, avatar_orig = get_player_avatars(name)
            with stats_lock:
                steam_avatar = global_stats.get("cs_avatars", {}).get(name)
            if steam_avatar:
                avatar_url = steam_avatar
                avatar_orig = steam_avatar
                
            # Puxar kills/deaths (score) da partida atual
            kills = current_match_stats.get(name, {}).get("kills", 0)
            
            players.append({
                "name": name, 
                "ping": ping, 
                "score": kills, # Renderizado no frontend como Kills
                "avatar": avatar_url,
                "avatar_original": avatar_orig
            })
            
    players.sort(key=lambda x: x["score"], reverse=True)
    
    res.send_response(200)
    res.end_cors()
    res.send_header("Content-Type", "application/json")
    res.end_headers()
    res.wfile.write(json.dumps({"running": True, "players": players, "map": current_map_name}).encode("utf-8"))


@router.get("/api/cs/players-all")
def cs_players_all(req, res):
    try:
        with stats_lock:
            stats = global_stats.get("all", {})
            kills_map = stats.get("kills", {})
            deaths_map = stats.get("deaths", {})
            cs_log_players = set(kills_map.keys()) | set(deaths_map.keys())
            cs_avatars = global_stats.get("cs_avatars", {})

        conn = sqlite3.connect(DB_FILE)
        try:
            c = conn.cursor()
            c.execute("""
                SELECT username, player_name, cs_player_name
                FROM users
                WHERE username IS NOT NULL AND username != ''
            """)
            rows = c.fetchall()
        finally:
            conn.close()

        candidate_names = set(cs_log_players)
        for row in rows:
            if row[2]:
                candidate_names.add(row[2])
        avatars_bulk = get_player_avatars_bulk(candidate_names)

        result = []
        seen = set()

        # Add all CS log players first
        for p in cs_log_players:
            if not p or p in seen:
                continue
            seen.add(p)
            avatar_url, _ = avatars_bulk.get(clean_name(p), (None, None))
            steam_avatar = cs_avatars.get(p)
            if steam_avatar:
                avatar_url = steam_avatar
            result.append({
                "display": p,
                "has_kills": kills_map.get(p, 0) > 0,
                "linked": True,
                "avatar": avatar_url
            })

        # Add site users with cs_player_name that aren't already in the list
        for row in rows:
            usr, player, cs_player = row
            display = cs_player if cs_player else None
            if not display or display in seen:
                continue
            seen.add(display)
            avatar_url, _ = avatars_bulk.get(clean_name(display), (None, None))
            steam_avatar = cs_avatars.get(display)
            if steam_avatar:
                avatar_url = steam_avatar
            result.append({
                "display": display,
                "has_kills": kills_map.get(display, 0) > 0,
                "linked": bool(cs_player),
                "avatar": avatar_url
            })

        result.sort(key=lambda x: (not x["has_kills"], x["display"].lower()))

        res.send_response(200)
        res.end_cors()
        res.send_header("Content-Type", "application/json")
        res.end_headers()
        res.wfile.write(json.dumps(result).encode("utf-8"))
    except Exception as e:
        res.send_response(500)
        res.end_cors()
        res.end_headers()
        res.wfile.write(str(e).encode("utf-8"))


@router.get("/api/cs/kills")
def cs_kills(req, res):
    period = req["query"].get("period", ["all"])[0]

    with stats_lock:
        stats_to_use = global_stats.get(period, global_stats["all"])
        players = set(stats_to_use.get("kills", {})) | set(stats_to_use.get("deaths", {}))
        kills_map = dict(stats_to_use.get("kills", {}))
        deaths_map = dict(stats_to_use.get("deaths", {}))
        weapons_map = dict(stats_to_use.get("weapons", {}))
        cs_avatars = dict(global_stats.get("cs_avatars", {}))

    # Uma unica query pra todos os avatares em vez de abrir uma conexao
    # SQLite por jogador dentro do loop - com muitos jogadores acumulados
    # isso travava a requisicao inteira.
    avatars_bulk = get_player_avatars_bulk(players)
    print("[DEBUG cs_kills] avatars_bulk done:", avatars_bulk, flush=True)

    result = []
    for p in players:
        k = kills_map.get(p, 0)
        d = deaths_map.get(p, 0)
        top_weapon = ""
        weapons = weapons_map.get(p, {})
        if weapons:
            top_weapon = max(weapons, key=weapons.get)

        avatar_url, avatar_orig = avatars_bulk.get(clean_name(p), (None, None))
        steam_avatar = cs_avatars.get(p)
        if steam_avatar:
            avatar_url = steam_avatar
            avatar_orig = steam_avatar

        result.append({
            "player": p,
            "kills": k,
            "deaths": d,
            "topWeapon": top_weapon,
            "avatar": avatar_url,
            "avatar_original": avatar_orig
        })
    result.sort(key=lambda x: x["kills"], reverse=True)

    res.send_response(200)
    res.end_cors()
    res.send_header("Content-Type", "application/json")
    res.end_headers()
    res.wfile.write(json.dumps(result).encode("utf-8"))

@router.get("/api/cs/profile")
def cs_profile(req, res):
    player_name = req["query"].get("player", [""])[0]
    player_clean = clean_name(player_name)
    period = req["query"].get("period", ["all"])[0]
    if period not in ("all", "daily"):
        period = "all"
    
    def get_player_best_map(p_name):
        conn = sqlite3.connect(DB_FILE)
        c = conn.cursor()
        if period == "daily":
            from datetime import datetime
            today_str = datetime.now().strftime("%Y-%m-%d")
            c.execute("SELECT map, scoreboard FROM cs_matches WHERE date LIKE ?", (today_str + "%",))
        else:
            c.execute("SELECT map, scoreboard FROM cs_matches")
        rows = c.fetchall()
        conn.close()
        
        map_kills = {}
        for map_n, scoreboard_json in rows:
            if not scoreboard_json: continue
            try:
                sb = json.loads(scoreboard_json)
                for entry in sb:
                    if clean_name(entry["player"]) == player_clean:
                        map_kills[map_n] = map_kills.get(map_n, 0) + entry.get("kills", 0)
            except: pass
        if not map_kills: return "Nenhum"
        return max(map_kills, key=map_kills.get)

    with stats_lock:
        stats = global_stats.get(period, global_stats["all"])
        relationships = stats.get("relationships", {})
        
        fav_victim = "Ninguém"
        fav_victim_kills = 0
        if player_name in relationships and relationships[player_name]:
            fav_victim = max(relationships[player_name], key=relationships[player_name].get)
            fav_victim_kills = relationships[player_name][fav_victim]
        
        nemesis = "Ninguém"
        nemesis_kills = 0
        for k, victims in relationships.items():
            if player_name in victims:
                if victims[player_name] > nemesis_kills:
                    nemesis = k
                    nemesis_kills = victims[player_name]
        
        top_weapon = ""
        weapons = stats.get("weapons", {}).get(player_name, {})
        if weapons:
            top_weapon = max(weapons, key=weapons.get)
            
        with cached_match_stats_lock:
            player_m_stats = cached_match_stats.get(player_clean, {"matches": 0, "mvps": 0, "max_kills": 0, "playtime": 0.0})
        
        best_map = get_player_best_map(player_name)
        playtime = player_m_stats.get("playtime", 0.0)
        kills_val = stats.get("kills", {}).get(player_name, 0)
        deaths_val = stats.get("deaths", {}).get(player_name, 0)
        kd = round(kills_val / deaths_val, 2) if deaths_val > 0 else float(kills_val)
        
        hits_val = stats.get("hits", {}).get(player_name, 0)
        hs_val = stats.get("headshots", {}).get(player_name, 0)
        hs_percent = round((hs_val / hits_val) * 100, 1) if hits_val > 0 else 0.0

        raw_locs = stats.get("hit_locations", {}).get(player_name, {})
        total_located_hits = sum(raw_locs.values()) if raw_locs else 0
        hit_locations_pct = {}
        for zone in ["head", "torso", "arms", "groin", "legs"]:
            count = raw_locs.get(zone, 0)
            hit_locations_pct[zone] = {
                "count": count,
                "pct": round((count / total_located_hits) * 100, 1) if total_located_hits > 0 else 0.0
            }

        avatar_url, avatar_orig = get_player_avatars(player_name)
        steam_avatar = global_stats.get("cs_avatars", {}).get(player_name)
        if steam_avatar:
            avatar_url = steam_avatar
            avatar_orig = steam_avatar

        steam_profile_url = None
        player_id64 = None
        for sid, p_name in global_stats.get("steam_ids", {}).items():
            if p_name == player_name or clean_name(p_name) == player_clean:
                from cs.parser import convert_steamid_to_64
                id64 = convert_steamid_to_64(sid)
                if id64:
                    player_id64 = id64
                    steam_profile_url = f"https://steamcommunity.com/profiles/{id64}"
                break

        achievements_data = None
        if player_id64:
            achievements_data = fetch_steam_achievements(player_id64)

        data = {
            "player": player_name,
            "kills": kills_val,
            "deaths": deaths_val,
            "kd": kd,
            "topWeapon": top_weapon,
            "bestMap": best_map,
            "favoriteVictim": fav_victim,
            "favoriteVictimKills": fav_victim_kills,
            "nemesis": nemesis,
            "nemesisKills": nemesis_kills,
            "avatar": avatar_url,
            "avatar_original": avatar_orig,
            "hsPercent": hs_percent,
            "hitLocations": hit_locations_pct,
            "totalHits": total_located_hits,
            "steamProfileUrl": steam_profile_url,
            "achievements": achievements_data
        }
        
    res.send_response(200)
    res.end_cors()
    res.send_header("Content-Type", "application/json")
    res.end_headers()
    res.wfile.write(json.dumps(data).encode("utf-8"))

@router.post("/api/cs/link-player")
def cs_link_player(req, res):
    try:
        data = req["body"]
        username = data.get("username", "").strip()
        session_token = data.get("session_token", "").strip()
        player_name = data.get("player_name", "").strip()
        
        from core.config import clean_name
        cleaned_user = clean_name(username)
        cleaned_player = clean_name(player_name)
        
        if not cleaned_user or not session_token or not cleaned_player:
            res.send_response(400)
            res.end_cors()
            res.end_headers()
            res.wfile.write(b"Campos obrigatorios faltando")
            return
            
        import sqlite3
        from core.config import DB_FILE
        
        conn = sqlite3.connect(DB_FILE)
        try:
            c = conn.cursor()
            c.execute("SELECT session_token FROM users WHERE username = ?", (cleaned_user,))
            res_db = c.fetchone()

            if not res_db or res_db[0] != session_token:
                res.send_response(401)
                res.end_cors()
                res.end_headers()
                res.wfile.write(b"Sessao invalida. Faca login novamente.")
                return

            c.execute("UPDATE users SET cs_player_name = ? WHERE username = ?", (cleaned_player, cleaned_user))
            conn.commit()
        finally:
            conn.close()

        res.send_response(200)
        res.end_cors()
        res.end_headers()
        res.wfile.write(json.dumps({"status": "ok", "cs_player_name": cleaned_player}).encode("utf-8"))
    except Exception as e:
        res.send_response(500)
        res.end_cors()
        res.end_headers()
        res.wfile.write(str(e).encode("utf-8"))

@router.get("/api/cs/history")
def cs_history(req, res):
    try:
        conn = sqlite3.connect(DB_FILE)
        try:
            c = conn.cursor()
            c.execute("SELECT map, date, mvp, kills, scoreboard FROM cs_matches ORDER BY id DESC LIMIT 50")
            rows = c.fetchall()
            rows.reverse()
        finally:
            conn.close()
        all_players = set()
        for row in rows:
            scoreboard_list = json.loads(row[4]) if row[4] else []
            for p_score in scoreboard_list:
                all_players.add(p_score["player"])
        avatars_bulk = get_player_avatars_bulk(all_players)
        with stats_lock:
            cs_avatars = dict(global_stats.get("cs_avatars", {}))

        history_data = []
        for row in rows:
            scoreboard_list = json.loads(row[4]) if row[4] else []
            for p_score in scoreboard_list:
                avatar_url, avatar_orig = avatars_bulk.get(clean_name(p_score["player"]), (None, None))
                steam_avatar = cs_avatars.get(p_score["player"])
                if steam_avatar:
                    avatar_url = steam_avatar
                    avatar_orig = steam_avatar

                p_score["avatar"] = avatar_url
                p_score["avatar_original"] = avatar_orig
            history_data.append({
                "map": row[0],
                "date": row[1],
                "mvp": row[2],
                "kills": row[3],
                "scoreboard": scoreboard_list
            })
    except Exception as e:
        print("Erro ao carregar historico de CS:", e)
        history_data = []
    
    res.send_response(200)
    res.end_cors()
    res.send_header("Content-Type", "application/json")
    res.end_headers()
    res.wfile.write(json.dumps(history_data).encode("utf-8"))
