import os
import re
import json
import time
import threading
from datetime import datetime
import urllib.request
import glob

from core.config import CS_LOGS_DIR
from cs.stats import global_stats, stats_lock, save_stats, save_match, rename_cs_player_data

def check_and_rename_steamid(player_name, steam_id):
    if not steam_id.startswith("STEAM_") and not steam_id.startswith("[U:"): return
    with stats_lock:
        if "steam_ids" not in global_stats:
            global_stats["steam_ids"] = {}
        old_name = global_stats["steam_ids"].get(steam_id)
        if old_name and old_name != player_name:
            print(f"[INFO] CS:S Player mudou o nick de {old_name} para {player_name}. Renomeando histórico...")
            rename_cs_player_data(old_name, player_name)
        global_stats["steam_ids"][steam_id] = player_name

def convert_steamid_to_64(steam_id):
    if steam_id.startswith("STEAM_"):
        try:
            parts = steam_id.split(":")
            y = int(parts[1])
            z = int(parts[2])
            return 76561197960265728 + (z * 2) + y
        except Exception:
            return None
    elif steam_id.startswith("[U:"):
        try:
            clean_id = steam_id.strip("[]")
            parts = clean_id.split(":")
            account_id = int(parts[2])
            return 76561197960265728 + account_id
        except Exception:
            return None
    return None

def fetch_steam_avatar_worker(steam_id, player_name):
    id64 = convert_steamid_to_64(steam_id)
    if not id64: return
    try:
        req = urllib.request.Request(f"https://steamcommunity.com/profiles/{id64}/?xml=1", headers={'User-Agent': 'Mozilla/5.0'})
        res = urllib.request.urlopen(req, timeout=5)
        xml = res.read().decode("utf-8")
        m = re.search(r"<avatarFull><!\[CDATA\[(.*?)\]\]></avatarFull>", xml)
        if m:
            avatar_url = m.group(1)
            with stats_lock:
                if "steam_ids" not in global_stats:
                    global_stats["steam_ids"] = {}
                if "cs_avatars" not in global_stats:
                    global_stats["cs_avatars"] = {}
                global_stats["steam_ids"][steam_id] = player_name
                global_stats["cs_avatars"][player_name] = avatar_url
                save_stats()
    except Exception as e:
        print(f"Erro ao buscar avatar da Steam para {player_name}:", e)

VALID_BOT_NAMES = {
    "Jader", "Jamiel", "Larri", "Fernando K.", "Augusto", "Job", "Niumar", "Paulo Koetz"
}

def is_valid_player(steam_id, player_name=""):
    if steam_id.startswith("STEAM_") or steam_id.startswith("[U:"):
        return True
    if steam_id == "BOT" and player_name in VALID_BOT_NAMES:
        return True
    return False

KILL_RE = re.compile(r'"(.+?)<\d+><([^>]+)><[^>]*>" killed "(.+?)<\d+><([^>]+)><[^>]*>" with "(.+?)"(?:\s+\((.+?)\))?')
HURT_RE = re.compile(r'"player_hurt"\s+\(attacker\s+"([^"]+?)<\d+><([^>]+)>.+?"\)\s+\(victim\s+"([^"]+?)<\d+><([^>]+)>.+?"\)\s+\(weapon\s+"([^"]+?)"\)\s+.*?\(hitgroup\s+"(\d+)"\)')
SUICIDE_RE = re.compile(r'"(.+?)<\d+><([^>]+)><[^>]*>" committed suicide')
MAP_RE = re.compile(r'Loading map "(.+?)"')
MATCH_END_RE = re.compile(r'World triggered "Game Over"')
# WarMod-specific: detect map going live and map change
WARMOD_LIVE_RE = re.compile(r'WarMod triggered "live_on_\d+"\s+\(map "(.+?)"\)')
WARMOD_MAP_END_RE = re.compile(r'WarMod triggered "map_end"')
# Log file start (used to extract timestamps for match dates)
LOG_START_RE = re.compile(r'Log file started')
# Timestamp extraction from log lines
TIMESTAMP_RE = re.compile(r'L (\d{2}/\d{2}/\d{4}) - (\d{2}:\d{2}:\d{2}):')

current_map_name = "desconhecido"
current_match_stats = {}
last_parsed_file = ""
last_file_offset = 0
_last_seen_timestamp = None  # Track the last timestamp seen in logs for accurate match dates

def _finalize_match(map_name, match_date=None):
    """Save the current match stats to the database and reset."""
    global current_match_stats
    if not current_match_stats:
        return
    
    mvp = "Ninguém"
    mvp_kills = 0
    for p, p_stats in current_match_stats.items():
        if p_stats["kills"] > mvp_kills:
            mvp = p
            mvp_kills = p_stats["kills"]
    
    scoreboard_data = []
    for p, p_stats in current_match_stats.items():
        scoreboard_data.append({
            "player": p,
            "kills": p_stats["kills"],
            "deaths": p_stats["deaths"]
        })
    scoreboard_data.sort(key=lambda x: (-x["kills"], x["deaths"]))
    
    if match_date is None:
        match_date = datetime.now().strftime("%Y-%m-%d %H:%M")
    
    save_match(map_name, match_date, mvp, mvp_kills, scoreboard_data)
    print(f"[INFO] Partida de CS salva: {map_name} | MVP: {mvp} ({mvp_kills} kills) | {len(scoreboard_data)} jogadores")
    current_match_stats = {}

def _extract_timestamp(line):
    """Extract a datetime string from a log line."""
    m = TIMESTAMP_RE.search(line)
    if m:
        date_str = m.group(1)  # MM/DD/YYYY
        time_str = m.group(2)  # HH:MM:SS
        try:
            dt = datetime.strptime(f"{date_str} {time_str}", "%m/%d/%Y %H:%M:%S")
            return dt.strftime("%Y-%m-%d %H:%M")
        except Exception:
            pass
    return None

def normalize_map_name(map_name):
    if not map_name:
        return "desconhecido"
    # Pega apenas a última parte do path (para mapas do workshop, ex: workshop/123456/de_mirage -> de_mirage)
    name = map_name.split('/')[-1]
    # Remove a extensão .bsp se houver
    if name.lower().endswith('.bsp'):
        name = name[:-4]
    
    name = name.strip().lower()
    
    # Mapeamento para nomes padrão de mapas do CS
    standard_maps = {
        "de_dust2_css": "de_dust2",
        "de_dust2_go": "de_dust2",
        "cs2_dust2": "de_dust2",
        "cs_assault_go": "cs_assault",
        "cs_assault_css": "cs_assault",
        "de_nuke_cs2": "de_nuke",
        "cs2_italy": "cs_italy",
        "cs2_office": "cs_office",
        "de_inferno_remake": "de_inferno",
        "cs2_inferno_remake": "de_inferno",
        "csgo-de-dust": "de_dust",
        "csgo-de-aztec": "de_aztec",
        "de_train_cs2_new": "de_train",
        "de_cobble": "de_cbble",
        "de_cbble_s2": "de_cbble",
        "de_cbble_go": "de_cbble",
        "de_cache_cs2": "de_cache",
        "de_mirage_cs2": "de_mirage"
    }
    return standard_maps.get(name, name)

def _process_line(line):
    """Process a single log line, updating stats and detecting match boundaries.
    Uses _last_seen_timestamp for accurate date tracking.
    Returns True if a match was finalized by this line."""
    global current_map_name, current_match_stats, _last_seen_timestamp
    
    match_finalized = False
    
    # Always update the last seen timestamp
    ts = _extract_timestamp(line)
    if ts:
        _last_seen_timestamp = ts
    
    # Check for map loading (standard srcds)
    m_map = MAP_RE.search(line)
    if m_map:
        new_map = normalize_map_name(m_map.group(1))
        # If there was a previous match in progress, finalize it
        if current_match_stats:
            match_date = _extract_timestamp(line) or _last_seen_timestamp
            _finalize_match(current_map_name, match_date)
            match_finalized = True
        current_map_name = new_map
        return match_finalized
    
    # Check for WarMod live_on (match officially starts on a map)
    m_live = WARMOD_LIVE_RE.search(line)
    if m_live:
        new_map = normalize_map_name(m_live.group(1))
        # If there was a previous LIVE match in progress (not warmup), finalize it
        if current_match_stats and current_map_name != "desconhecido":
            match_date = _extract_timestamp(line) or _last_seen_timestamp
            _finalize_match(current_map_name, match_date)
            match_finalized = True
        current_map_name = new_map
        # Reset/discard match stats (warmup kills before live_on are discarded)
        current_match_stats = {}
        return match_finalized
    
    # Check for standard "Game Over" (vanilla srcds, unlikely with WarMod)
    m_end = MATCH_END_RE.search(line)
    if m_end:
        if current_match_stats:
            match_date = _extract_timestamp(line) or _last_seen_timestamp
            _finalize_match(current_map_name, match_date)
            match_finalized = True
        return match_finalized
    
    # Check for WarMod map_end
    m_wm_end = WARMOD_MAP_END_RE.search(line)
    if m_wm_end:
        if current_match_stats:
            match_date = _extract_timestamp(line) or _last_seen_timestamp
            _finalize_match(current_map_name, match_date)
            match_finalized = True
        return match_finalized
        
    # Parse kills
    m_kill = KILL_RE.search(line)
    if m_kill:
        killer, killer_steam, victim, victim_steam, weapon, headshot = m_kill.groups()
        
        if killer_steam.startswith("STEAM_") or killer_steam.startswith("[U:"):
            check_and_rename_steamid(killer, killer_steam)
            if killer not in global_stats.get("cs_avatars", {}):
                threading.Thread(target=fetch_steam_avatar_worker, args=(killer_steam, killer), daemon=True).start()
                global_stats.setdefault("cs_avatars", {})[killer] = ""
            
        if victim_steam.startswith("STEAM_") or victim_steam.startswith("[U:"):
            check_and_rename_steamid(victim, victim_steam)
            if victim not in global_stats.get("cs_avatars", {}):
                threading.Thread(target=fetch_steam_avatar_worker, args=(victim_steam, victim), daemon=True).start()
                global_stats.setdefault("cs_avatars", {})[victim] = ""
        
        if killer != victim and is_valid_player(killer_steam, killer) and is_valid_player(victim_steam, victim):
            with stats_lock:
                for period in ["all", "daily"]:
                    stats = global_stats[period]
                    stats["kills"][killer] = stats.get("kills", {}).get(killer, 0) + 1
                    if killer not in stats["weapons"]:
                        stats["weapons"][killer] = {}
                    stats["weapons"][killer][weapon] = stats["weapons"][killer].get(weapon, 0) + 1
                    
                    if killer not in stats["relationships"]:
                        stats["relationships"][killer] = {}
                    stats["relationships"][killer][victim] = stats["relationships"][killer].get(victim, 0) + 1
                    
                    stats["deaths"][victim] = stats.get("deaths", {}).get(victim, 0) + 1
                    
                    if headshot and "headshot" in headshot:
                        stats["headshots"][killer] = stats.get("headshots", {}).get(killer, 0) + 1
                        
        if is_valid_player(victim_steam, victim):
            if victim not in current_match_stats:
                current_match_stats[victim] = {"kills": 0, "deaths": 0}
            current_match_stats[victim]["deaths"] += 1
        
        if killer != victim and is_valid_player(killer_steam, killer) and is_valid_player(victim_steam, victim):
            if killer not in current_match_stats:
                current_match_stats[killer] = {"kills": 0, "deaths": 0}
            current_match_stats[killer]["kills"] += 1
            
    # Parse hurt events
    m_hurt = HURT_RE.search(line)
    if m_hurt:
        attacker, attacker_steam, victim, victim_steam, weapon, hitgroup = m_hurt.groups()
        
        if attacker_steam.startswith("STEAM_") or attacker_steam.startswith("[U:"):
            check_and_rename_steamid(attacker, attacker_steam)
            if attacker not in global_stats.get("cs_avatars", {}):
                threading.Thread(target=fetch_steam_avatar_worker, args=(attacker_steam, attacker), daemon=True).start()
                global_stats.setdefault("cs_avatars", {})[attacker] = ""
                
        if victim_steam.startswith("STEAM_") or victim_steam.startswith("[U:"):
            check_and_rename_steamid(victim, victim_steam)
            if victim not in global_stats.get("cs_avatars", {}):
                threading.Thread(target=fetch_steam_avatar_worker, args=(victim_steam, victim), daemon=True).start()
                global_stats.setdefault("cs_avatars", {})[victim] = ""
                
        if attacker != victim and is_valid_player(attacker_steam, attacker) and is_valid_player(victim_steam, victim):
            # Map hitgroup to zone
            zone = "torso"
            if hitgroup == "1":
                zone = "head"
            elif hitgroup in ("2", "3"):
                zone = "torso"
            elif hitgroup in ("4", "5"):
                zone = "arms"
            elif hitgroup in ("6", "7"):
                zone = "legs"
            elif hitgroup == "10":
                zone = "groin"
                
            with stats_lock:
                for period in ["all", "daily"]:
                    stats = global_stats[period]
                    stats["hits"][attacker] = stats.get("hits", {}).get(attacker, 0) + 1
                    
                    if attacker not in stats["hit_locations"]:
                        stats["hit_locations"][attacker] = {"head": 0, "torso": 0, "arms": 0, "groin": 0, "legs": 0}
                    stats["hit_locations"][attacker][zone] = stats["hit_locations"][attacker].get(zone, 0) + 1
            
    # Parse suicides
    m_suicide = SUICIDE_RE.search(line)
    if m_suicide:
        victim, victim_steam = m_suicide.groups()
        
        if victim_steam.startswith("STEAM_") or victim_steam.startswith("[U:"):
            check_and_rename_steamid(victim, victim_steam)
            if victim not in global_stats.get("cs_avatars", {}):
                threading.Thread(target=fetch_steam_avatar_worker, args=(victim_steam, victim), daemon=True).start()
                global_stats.setdefault("cs_avatars", {})[victim] = ""
        if is_valid_player(victim_steam, victim):
            with stats_lock:
                for period in ["all", "daily"]:
                    stats = global_stats[period]
                    stats["deaths"][victim] = stats.get("deaths", {}).get(victim, 0) + 1
            
            if victim not in current_match_stats:
                current_match_stats[victim] = {"kills": 0, "deaths": 0}
            current_match_stats[victim]["deaths"] += 1

    return match_finalized

def parse_logs_worker():
    global current_map_name, current_match_stats, last_parsed_file, last_file_offset, _last_parsed_index
    
    with stats_lock:
        if not last_parsed_file:
            last_parsed_file = global_stats.get("last_file", "")
            if last_parsed_file and not os.path.isabs(last_parsed_file):
                last_parsed_file = os.path.join(CS_LOGS_DIR, last_parsed_file)
            last_file_offset = global_stats.get("offset", 0)
            
    while True:
        try:
            with stats_lock:
                today_str = datetime.now().strftime("%Y-%m-%d")
                if global_stats.get("daily_date") != today_str:
                    global_stats["daily_date"] = today_str
                    global_stats["daily"] = {
                        "kills": {}, "deaths": {}, "weapons": {}, "relationships": {},
                        "hits": {}, "headshots": {}, "triple_kills": {}, "max_streak": {},
                        "hit_locations": {}
                    }
                    save_stats()
                    print(f"[INFO] CS daily stats resetadas para o novo dia: {today_str}")

            if not os.path.exists(CS_LOGS_DIR):
                time.sleep(5)
                continue
                
            log_files = glob.glob(os.path.join(CS_LOGS_DIR, "[lL]*.log"))
            if not log_files:
                time.sleep(5)
                continue
                
            log_files.sort(key=os.path.getmtime)
            
            # Determine where to start processing
            start_index = 0
            if last_parsed_file and last_parsed_file in log_files:
                start_index = log_files.index(last_parsed_file)
            elif last_parsed_file:
                # File no longer exists or was renamed; find the closest one after it
                # Start from beginning if we can't find it
                start_index = 0
                last_file_offset = 0
            
            files_processed = False
            
            for i in range(start_index, len(log_files)):
                current_log = log_files[i]
                
                # For files before the current (already fully parsed), skip
                if current_log == last_parsed_file:
                    file_offset = last_file_offset
                elif i > start_index:
                    # New file we haven't seen - if there was a match in progress
                    # and we're moving to a new file, the old match ended with the old file
                    if current_match_stats:
                        _finalize_match(current_map_name, _last_seen_timestamp)
                    file_offset = 0
                else:
                    file_offset = 0
                
                current_size = os.path.getsize(current_log)
                if current_size < file_offset:
                    file_offset = 0
                
                if current_size == file_offset and i < len(log_files) - 1:
                    # This file hasn't changed and it's not the latest; skip it
                    # but update tracking
                    last_parsed_file = current_log
                    last_file_offset = file_offset
                    continue
                    
                with open(current_log, "r", encoding="utf-8", errors="replace") as f:
                    f.seek(file_offset)
                    new_data = False
                    
                    for line in f:
                        new_data = True
                        _process_line(line)

                    if new_data:
                        last_file_offset = f.tell()
                        last_parsed_file = current_log
                        files_processed = True
                        
                        with stats_lock:
                            global_stats["last_file"] = os.path.basename(current_log)
                            global_stats["offset"] = last_file_offset
                            save_stats()
                            
        except Exception as e:
            print("Erro no parser CS:", e)
            import traceback
            traceback.print_exc()
            
        time.sleep(5)
