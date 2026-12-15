#include <sourcemod>
#include <cstrike>
#include <mapchooser>

#pragma semicolon 1
#pragma newdecls required

public Plugin myinfo = {
    name = "DM Team Fraglimit",
    description = "Primeiro time a chegar no limite de kills vence o deathmatch (mapas _dm) e chama o voto do proximo mapa",
    author = "gaming-stack",
    version = "1.0",
    url = ""
};

ConVar g_hFragLimit;
ConVar g_hEnabled;

int g_iTeamKills[4]; // indices usados: CS_TEAM_T (2) e CS_TEAM_CT (3)
bool g_bMatchEnded;

public void OnPluginStart() {
    g_hFragLimit = CreateConVar("sm_dm_team_fraglimit", "30", "Kills que um time precisa pra vencer o deathmatch (mapas _dm)", _, true, 1.0);
    g_hEnabled = CreateConVar("sm_dm_team_fraglimit_enabled", "1", "Liga/desliga o fraglimit de time no deathmatch");
    AutoExecConfig(true, "dm_team_fraglimit");

    HookEvent("player_death", Event_PlayerDeath);
}

public void OnMapStart() {
    g_iTeamKills[CS_TEAM_T] = 0;
    g_iTeamKills[CS_TEAM_CT] = 0;
    g_bMatchEnded = false;
}

bool IsDeathmatchMap() {
    char map[64];
    GetCurrentMap(map, sizeof(map));
    return StrEndsWith(map, "_dm");
}

bool StrEndsWith(const char[] str, const char[] suffix) {
    int strLen = strlen(str);
    int sufLen = strlen(suffix);
    if (sufLen > strLen) {
        return false;
    }
    return strcmp(str[strLen - sufLen], suffix) == 0;
}

public void Event_PlayerDeath(Event event, const char[] name, bool dontBroadcast) {
    if (g_bMatchEnded || !g_hEnabled.BoolValue || !IsDeathmatchMap()) {
        return;
    }

    int attacker = GetClientOfUserId(event.GetInt("attacker"));
    int victim = GetClientOfUserId(event.GetInt("userid"));
    if (attacker == 0 || attacker == victim || !IsClientInGame(attacker)) {
        return;
    }

    int team = GetClientTeam(attacker);
    if (team != CS_TEAM_T && team != CS_TEAM_CT) {
        return;
    }

    g_iTeamKills[team]++;
    int kills = g_iTeamKills[team];
    int limit = g_hFragLimit.IntValue;

    char teamName[32];
    FormatTeamName(team, teamName, sizeof(teamName));

    if (kills >= limit) {
        g_bMatchEnded = true;
        PrintToChatAll("\x04[Deathmatch]\x01 %s venceram com %d kills! Chamando votacao do proximo mapa...", teamName, kills);
        CreateTimer(3.0, Timer_TriggerVote);
    } else if (kills % 10 == 0) {
        PrintToChatAll("\x04[Deathmatch]\x01 %s chegaram a %d kills (faltam %d pra vencer).", teamName, kills, limit - kills);
    }
}

void FormatTeamName(int team, char[] buffer, int maxlen) {
    if (team == CS_TEAM_T) {
        strcopy(buffer, maxlen, "Terroristas");
    } else {
        strcopy(buffer, maxlen, "Contra-Terroristas");
    }
}

public Action Timer_TriggerVote(Handle timer) {
    // Nao usa sm_force_match_vote aqui: esse comando tambem e chamado pelo
    // proprio WarMod a cada map start (ResetMatch), e o warmod_mapvote.sp
    // ignora esse gatilho em mapas _dm/_gg de proposito (eles nao tem fim
    // de partida via WarMod). Se disparassemos o mesmo comando pro fim
    // real do deathmatch, ele cairia no mesmo bloqueio e o voto nunca
    // apareceria. Chama o mapchooser direto, sem passar pelo WarMod.
    if (LibraryExists("mapchooser") && CanMapChooserStartVote()) {
        InitiateMapChooserVote(MapChange_Instant);
    }
    return Plugin_Stop;
}
