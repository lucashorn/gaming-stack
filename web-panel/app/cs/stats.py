import os
import json
import threading
import sqlite3
from core.config import CS_STATS_FILE, DB_FILE, clean_name

stats_lock = threading.RLock()
global_stats = {}
cached_match_stats = {}
cached_match_stats_lock = threading.RLock()

def load_stats():
    global global_stats
    if os.path.exists(CS_STATS_FILE):
        try:
            with open(CS_STATS_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                global_stats.clear()
                global_stats.update(data)
        except Exception:
            pass
    if "offset" not in global_stats:
        global_stats["offset"] = 0
    if "daily_date" not in global_stats:
        global_stats["daily_date"] = ""
    for p in ["all", "daily"]:
        if p not in global_stats:
            global_stats[p] = {"kills": {}, "deaths": {}, "weapons": {}, "relationships": {}}
        if "relationships" not in global_stats[p]:
            global_stats[p]["relationships"] = {}
        for key in ["hits", "headshots", "triple_kills", "max_streak"]:
            if key not in global_stats[p]:
                global_stats[p][key] = {}
        if "hit_locations" not in global_stats[p]:
            global_stats[p]["hit_locations"] = {}
    if "history" not in global_stats:
        global_stats["history"] = []
    if "baselines" not in global_stats:
        global_stats["baselines"] = {}
    if "steam_ids" not in global_stats:
        global_stats["steam_ids"] = {}
    if "cs_avatars" not in global_stats:
        global_stats["cs_avatars"] = {}

def save_stats():
    with open(CS_STATS_FILE, "w", encoding="utf-8") as f:
        json.dump(global_stats, f)

def get_match_stats():
    conn = sqlite3.connect(DB_FILE)
    try:
        c = conn.cursor()
        c.execute("SELECT mvp, scoreboard, duration FROM cs_matches")
        rows = c.fetchall()
    finally:
        conn.close()

    stats = {}
    for mvp, scoreboard_json, duration in rows:
        match_duration = duration if duration is not None else 0.0
        if mvp and mvp != "Ninguém":
            clean_mvp = clean_name(mvp)
            if clean_mvp not in stats:
                stats[clean_mvp] = { "matches": 0, "mvps": 0, "max_kills": 0, "playtime": 0.0 }
            stats[clean_mvp]["mvps"] += 1
            
        if scoreboard_json:
            try:
                scoreboard = json.loads(scoreboard_json)
                for entry in scoreboard:
                    p = clean_name(entry["player"])
                    if p not in stats:
                        stats[p] = { "matches": 0, "mvps": 0, "max_kills": 0, "playtime": 0.0 }
                    stats[p]["matches"] += 1
                    stats[p]["max_kills"] = max(stats[p]["max_kills"], entry.get("kills", 0))
                    stats[p]["playtime"] += match_duration
            except Exception:
                pass
    return stats

def update_cached_match_stats():
    global cached_match_stats
    try:
        stats = get_match_stats()
        with cached_match_stats_lock:
            cached_match_stats = stats
        print(f"[INFO] Cached CS match stats updated for {len(stats)} players")
    except Exception as e:
        print("Erro ao atualizar cached_match_stats do CS:", e)

def save_match(map_name, date, mvp, kills, scoreboard_list, duration=0.0):
    conn = None
    try:
        conn = sqlite3.connect(DB_FILE)
        c = conn.cursor()
        c.execute("INSERT INTO cs_matches (map, date, mvp, kills, scoreboard, duration) VALUES (?, ?, ?, ?, ?, ?)",
                  (map_name, date, mvp, kills, json.dumps(scoreboard_list), duration))
        conn.commit()
        update_cached_match_stats()
    except Exception as e:
        print("Erro ao salvar partida de CS:", e)
    finally:
        if conn is not None:
            conn.close()

def rename_cs_player_data(old_name, new_name):
    old_clean = clean_name(old_name)
    new_clean = clean_name(new_name)
    if not old_clean or not new_clean or old_clean == new_clean:
        return False

    with stats_lock:
        for period in ["all", "daily"]:
            stats = global_stats.get(period, {})
            for key in ["kills", "deaths", "hits", "headshots", "triple_kills", "max_streak", "hit_locations"]:
                if key in stats and old_clean in stats[key]:
                    # soma se ja existir
                    if new_clean in stats[key] and isinstance(stats[key][old_clean], int):
                        stats[key][new_clean] += stats[key].pop(old_clean)
                    else:
                        stats[key][new_clean] = stats[key].pop(old_clean)
            
            if "weapons" in stats and old_clean in stats["weapons"]:
                old_weapons = stats["weapons"].pop(old_clean)
                if new_clean not in stats["weapons"]:
                    stats["weapons"][new_clean] = old_weapons
                else:
                    for w, count in old_weapons.items():
                        stats["weapons"][new_clean][w] = stats["weapons"][new_clean].get(w, 0) + count
            
            if "relationships" in stats:
                if old_clean in stats["relationships"]:
                    old_rels = stats["relationships"].pop(old_clean)
                    if new_clean not in stats["relationships"]:
                        stats["relationships"][new_clean] = old_rels
                    else:
                        for target, count in old_rels.items():
                            stats["relationships"][new_clean][target] = stats["relationships"][new_clean].get(target, 0) + count
                
                for p in stats["relationships"]:
                    if old_clean in stats["relationships"][p]:
                        count = stats["relationships"][p].pop(old_clean)
                        stats["relationships"][p][new_clean] = stats["relationships"][p].get(new_clean, 0) + count
        
        if "cs_avatars" in global_stats and old_clean in global_stats["cs_avatars"]:
            global_stats["cs_avatars"][new_clean] = global_stats["cs_avatars"].pop(old_clean)
            
        save_stats()

    conn = None
    try:
        conn = sqlite3.connect(DB_FILE)
        c = conn.cursor()

        # Renomear no banco de dados (historico de partidas nao vamos tocar pois e um log estatico)
        # Mas vamos atualizar a tabela users caso alguem esteja vinculado
        c.execute("UPDATE users SET cs_player_name = ? WHERE cs_player_name = ?", (new_clean, old_clean))

        conn.commit()

        update_cached_match_stats()
        return True
    except Exception as e:
        print("Erro ao renomear dados do jogador CS:", e)
        return False
    finally:
        if conn is not None:
            conn.close()

