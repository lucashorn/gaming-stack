#include <sourcemod>
#include <sdktools>
#include <mapchooser>

#pragma semicolon 1
#pragma newdecls required


#define VOTE_FALLBACK_DELAY 40.0   // se a troca nao ocorreu ate aqui, forca
#define HE_AMMO_INDEX 11           // m_iAmmo[11] = hegrenade no CS:S

bool g_bEnding = false;
bool g_bVoteStarted = false;

public Plugin myinfo = {
    name = "GunGame Map Vote Command",
    description = "Fim do GunGame: anuncia vencedor, abre voto de mapa e GARANTE a troca; recarrega granada infinita",
    author = "gaming-stack",
    version = "2.0",
    url = ""
};

public void OnPluginStart() {
    RegServerCmd("sm_gg_endvote", Command_EndVote, "Inicia o voto de proximo mapa e troca assim que terminar");
    HookEvent("weapon_fire", Event_WeaponFire);
}

public void OnMapStart() {
    g_bEnding = false;
    g_bVoteStarted = false;
}

// Forward do gungame.smx quando alguem vence (so o 1o parametro e usado).
// Forward do gungame.smx quando alguem vence (so o 1o parametro e usado).
public void GG_OnWinner(int client) {
    if (client > 0 && client <= MaxClients && IsClientInGame(client)) {
        PrintToChatAll("\x04[GunGame]\x01 \x03%N\x01 VENCEU a partida! Proximo mapa em instantes...", client);
        PrintCenterTextAll("%N venceu o GunGame!", client);
    }
    LogMessage("[GG EndVote] Vencedor: %N (voto antecipado=%d).", client, g_bVoteStarted);
    if (g_bEnding) {
        return;
    }
    g_bEnding = true;
    if (g_bVoteStarted) {
        // O voto ja foi aberto antes (gatilho de "lider perto do fim"): so espera
        // ele terminar e troca para o mapa escolhido.
        CreateTimer(1.0, Timer_WaitVote, _, TIMER_REPEAT | TIMER_FLAG_NO_MAPCHANGE);
    } else {
        CreateTimer(2.0, Timer_InstantVote, _, TIMER_FLAG_NO_MAPCHANGE);
    }
    // Rede de seguranca: troca de qualquer jeito.
    CreateTimer(VOTE_FALLBACK_DELAY, Timer_ForceChange, _, TIMER_FLAG_NO_MAPCHANGE);
}

// GunGame chama isto quando o lider chega perto do fim (VoteLevelLessWeaponCount),
// ANTES de alguem vencer. Ignorado de proposito: a votacao so abre na vitoria real.
public Action Command_EndVote(int args) {
    LogMessage("[GG EndVote] Gatilho antecipado do GunGame ignorado (votacao so na vitoria).");
    return Plugin_Handled;
}

public Action Timer_InstantVote(Handle timer) {
    if (LibraryExists("mapchooser") && CanMapChooserStartVote()) {
        InitiateMapChooserVote(MapChange_Instant);
    } else {
        LogMessage("[GG EndVote] mapchooser indisponivel - fallback sera usado.");
    }
    return Plugin_Stop;
}

public Action Timer_WaitVote(Handle timer) {
    if (IsVoteInProgress()) {
        return Plugin_Continue;
    }
    CreateTimer(1.0, Timer_ForceChange, _, TIMER_FLAG_NO_MAPCHANGE);
    return Plugin_Stop;
}

public Action Timer_ForceChange(Handle timer) {
    char next[PLATFORM_MAX_PATH];
    if (!GetNextMap(next, sizeof(next)) || !IsMapValid(next)) {
        ArrayList maps = new ArrayList(ByteCountToCells(PLATFORM_MAX_PATH));
        File f = OpenFile("mapcycle.txt", "r");
        if (f != null) {
            char line[PLATFORM_MAX_PATH];
            while (!f.EndOfFile() && f.ReadLine(line, sizeof(line))) {
                TrimString(line);
                if (line[0] != '\0' && line[0] != '/' && IsMapValid(line)) {
                    maps.PushString(line);
                }
            }
            delete f;
        }
        if (maps.Length > 0) {
            maps.GetString(GetRandomInt(0, maps.Length - 1), next, sizeof(next));
        } else {
            GetCurrentMap(next, sizeof(next));
        }
        delete maps;
    }
    LogMessage("[GG EndVote] Forcando troca de mapa para '%s'.", next);
    PrintToChatAll("\x04[GunGame]\x01 Trocando para \x03%s\x01...", next);
    ForceChangeLevel(next, "GunGame: fim da partida");
    return Plugin_Stop;
}

// ---- Granada infinita: rede de seguranca sobre UnlimitedNades do gungame.smx ----
public void Event_WeaponFire(Event event, const char[] name, bool dontBroadcast) {
    if (!IsGunGameRunning()) {
        return;
    }
    char weapon[32];
    event.GetString("weapon", weapon, sizeof(weapon));
    if (!StrEqual(weapon, "hegrenade")) {
        return;
    }
    int client = GetClientOfUserId(event.GetInt("userid"));
    LogMessage("[GG Nade] weapon_fire hegrenade de userid %d", event.GetInt("userid"));
    if (client > 0) {
        CreateTimer(0.4, Timer_Refill, GetClientUserId(client), TIMER_FLAG_NO_MAPCHANGE);
    }
}

bool IsGunGameRunning() {
    char map[64];
    GetCurrentMap(map, sizeof(map));
    int len = strlen(map);
    if (len < 3 || !StrEqual(map[len - 3], "_gg")) {
        return false;
    }
    ConVar cv = FindConVar("gungame_enabled");
    return cv != null && cv.BoolValue;
}

public Action Timer_Refill(Handle timer, int userid) {
    if (!IsGunGameRunning()) {
        return Plugin_Stop;
    }
    int client = GetClientOfUserId(userid);
    if (client <= 0 || !IsClientInGame(client) || !IsPlayerAlive(client)) {
        LogMessage("[GG Nade] userid %d: morto/ausente 0.4s apos arremesso, sem reposicao.", userid);
        return Plugin_Stop;
    }
    // Sem as natives do GunGame (indisponiveis): so quem esta no nivel da granada
    // consegue arremessar HE, entao o proprio arremesso identifica o nivel.
    int ammo = GetEntProp(client, Prop_Send, "m_iAmmo", _, HE_AMMO_INDEX);
    if (ammo > 0) {
        LogMessage("[GG Nade] %N ja tem %d HE (GunGame recarregou ou sobrou), sem reposicao.", client, ammo);
        return Plugin_Stop;
    }
    int ent = GivePlayerItem(client, "weapon_hegrenade");
    LogMessage("[GG Nade] Granada recarregada para %N (ent=%d, ammoHE agora=%d).", client, ent, GetEntProp(client, Prop_Send, "m_iAmmo", _, HE_AMMO_INDEX));
    return Plugin_Stop;
}
