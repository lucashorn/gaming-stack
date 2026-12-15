#include <sourcemod>
#include <sdktools>
#include <cstrike>

public Plugin myinfo = {
    name = "Bot Balancer",
    author = "Antigravity",
    description = "Balances teams dynamically with named bots",
    version = "1.0",
    url = ""
};

ConVar g_hBotQuota;
Handle g_hBalanceTimer = null;

char g_BotNames[][] = {
    "Jader",
    "Jamiel",
    "Larri",
    "Fernando K.",
    "Augusto",
    "Job",
    "Niumar",
    "Paulo Koetz"
};

public void OnPluginStart() {
    g_hBotQuota = FindConVar("bot_quota");

    HookEvent("player_team", Event_PlayerTeam, EventHookMode_Post);
    HookEvent("player_disconnect", Event_PlayerDisconnect, EventHookMode_Pre);
    HookEvent("round_start", Event_RoundStart, EventHookMode_Post);
    
    AddCommandListener(Command_JoinTeam, "jointeam");
}

public void OnMapStart() {
    CreateTimer(2.0, Timer_CheckBalance, _, TIMER_REPEAT|TIMER_FLAG_NO_MAPCHANGE);
    
    ServerCommand("mp_autoteambalance 0");
    ServerCommand("mp_limitteams 0");
    ServerCommand("bot_quota_mode normal");
    ServerCommand("bot_join_after_player 0");
    ServerCommand("bot_auto_vacate 0");
}

public Action Timer_CheckBalance(Handle timer) {
    BalanceTeams();
    return Plugin_Continue;
}

public void Event_PlayerTeam(Event event, const char[] name, bool dontBroadcast) {
    if (g_hBalanceTimer == null) {
        g_hBalanceTimer = CreateTimer(0.5, Timer_BalanceOnce);
    }
}

public void Event_PlayerDisconnect(Event event, const char[] name, bool dontBroadcast) {
    if (g_hBalanceTimer == null) {
        g_hBalanceTimer = CreateTimer(0.5, Timer_BalanceOnce);
    }
}

public void Event_RoundStart(Event event, const char[] name, bool dontBroadcast) {
    BalanceTeams();
}

public Action Timer_BalanceOnce(Handle timer) {
    g_hBalanceTimer = null;
    BalanceTeams();
    return Plugin_Stop;
}

public Action Command_JoinTeam(int client, const char[] command, int argc) {
    if (client == 0 || !IsClientInGame(client))
        return Plugin_Continue;

    char arg[10];
    GetCmdArg(1, arg, sizeof(arg));
    int targetTeam = StringToInt(arg);

    if (targetTeam == 1) {
        return Plugin_Continue;
    }

    // Em mapas GunGame/Deathmatch (FFA - o time e so cosmetico, todo mundo
    // pode matar todo mundo) ignora o time escolhido/balanceamento e
    // sorteia aleatorio, pra galera comecar espalhada em vez de se
    // aglomerar do mesmo lado.
    if (IsFfaMap()) {
        ChangeClientTeam(client, GetRandomInt(CS_TEAM_T, CS_TEAM_CT));
        return Plugin_Handled;
    }

    int humansT = GetHumanCount(CS_TEAM_T);
    int humansCT = GetHumanCount(CS_TEAM_CT);
    
    int currentTeam = GetClientTeam(client);
    if (currentTeam == CS_TEAM_T) humansT--;
    else if (currentTeam == CS_TEAM_CT) humansCT--;

    int assignTeam = targetTeam;

    if (targetTeam == 0) {
        if (humansT < humansCT) assignTeam = CS_TEAM_T;
        else if (humansCT < humansT) assignTeam = CS_TEAM_CT;
        else assignTeam = GetRandomInt(CS_TEAM_T, CS_TEAM_CT);
        
        ChangeClientTeam(client, assignTeam);
        return Plugin_Handled;
    } else if (targetTeam == CS_TEAM_T || targetTeam == CS_TEAM_CT) {
        if (targetTeam == CS_TEAM_T && humansT > humansCT) {
            PrintToChat(client, "\x04[Server] \x01A equipe Terrorista ja tem mais jogadores. Movendo para Contra-Terrorista.");
            ChangeClientTeam(client, CS_TEAM_CT);
            return Plugin_Handled;
        } else if (targetTeam == CS_TEAM_CT && humansCT > humansT) {
            PrintToChat(client, "\x04[Server] \x01A equipe Contra-Terrorista ja tem mais jogadores. Movendo para Terrorista.");
            ChangeClientTeam(client, CS_TEAM_T);
            return Plugin_Handled;
        }
    }

    return Plugin_Continue;
}

bool IsFfaMap() {
    char map[64];
    GetCurrentMap(map, sizeof(map));
    return StrEndsWith(map, "_dm") || StrEndsWith(map, "_gg");
}

bool StrEndsWith(const char[] str, const char[] suffix) {
    int strLen = strlen(str);
    int sufLen = strlen(suffix);
    if (sufLen > strLen) {
        return false;
    }
    return strcmp(str[strLen - sufLen], suffix) == 0;
}

int GetHumanCount(int team) {
    int count = 0;
    for (int i = 1; i <= MaxClients; i++) {
        if (IsClientInGame(i) && !IsFakeClient(i) && GetClientTeam(i) == team) {
            count++;
        }
    }
    return count;
}

int GetBotCount(int team) {
    int count = 0;
    for (int i = 1; i <= MaxClients; i++) {
        if (IsClientInGame(i) && IsFakeClient(i) && GetClientTeam(i) == team) {
            if (IsClientSourceTV(i) || IsClientReplay(i)) continue;
            count++;
        }
    }
    return count;
}

void BalanceTeams() {
    int humansT = GetHumanCount(CS_TEAM_T);
    int humansCT = GetHumanCount(CS_TEAM_CT);
    int botsT = GetBotCount(CS_TEAM_T);
    int botsCT = GetBotCount(CS_TEAM_CT);
    
    int maxHumans = (humansT > humansCT) ? humansT : humansCT;
    
    if (humansT == 0 && humansCT == 0) {
        KickBots(CS_TEAM_T, botsT);
        KickBots(CS_TEAM_CT, botsCT);
        return;
    }
    
    int targetSize = maxHumans;
    if (targetSize < 4) {
        targetSize = 4;
    }
    
    int neededBotsT = targetSize - humansT;
    int neededBotsCT = targetSize - humansCT;
    
    bool botsChanged = false;
    
    if (botsT < neededBotsT) {
        for (int i = 0; i < neededBotsT - botsT; i++) ServerCommand("bot_add_t");
        botsChanged = true;
    } else if (botsT > neededBotsT) {
        KickBots(CS_TEAM_T, botsT - neededBotsT);
        botsChanged = true;
    }
    
    if (botsCT < neededBotsCT) {
        for (int i = 0; i < neededBotsCT - botsCT; i++) ServerCommand("bot_add_ct");
        botsChanged = true;
    } else if (botsCT > neededBotsCT) {
        KickBots(CS_TEAM_CT, botsCT - neededBotsCT);
        botsChanged = true;
    }
    
    if (botsChanged || (botsT > 0 || botsCT > 0)) {
        CreateTimer(0.5, Timer_RenameBots);
    }
}

void KickBots(int team, int count) {
    int kicked = 0;
    for (int i = 1; i <= MaxClients; i++) {
        if (kicked >= count) break;
        if (IsClientInGame(i) && IsFakeClient(i) && GetClientTeam(i) == team) {
            if (IsClientSourceTV(i) || IsClientReplay(i)) continue;
            KickClient(i, "Bot Balanced");
            kicked++;
            
            if (g_hBotQuota != null) {
                int current = g_hBotQuota.IntValue;
                if (current > 0) {
                    g_hBotQuota.IntValue = current - 1;
                }
            }
        }
    }
}

public Action Timer_RenameBots(Handle timer) {
    for (int i = 1; i <= MaxClients; i++) {
        if (IsClientInGame(i) && IsFakeClient(i)) {
            if (IsClientSourceTV(i) || IsClientReplay(i)) continue;
            
            char currentName[64];
            GetClientName(i, currentName, sizeof(currentName));
            
            bool isCustom = false;
            for (int j = 0; j < sizeof(g_BotNames); j++) {
                if (StrEqual(currentName, g_BotNames[j])) {
                    isCustom = true;
                    break;
                }
            }
            
            if (!isCustom) {
                for (int j = 0; j < sizeof(g_BotNames); j++) {
                    bool used = false;
                    for (int k = 1; k <= MaxClients; k++) {
                        if (IsClientInGame(k)) {
                            char otherName[64];
                            GetClientName(k, otherName, sizeof(otherName));
                            if (StrEqual(otherName, g_BotNames[j])) {
                                used = true;
                                break;
                            }
                        }
                    }
                    if (!used) {
                        SetClientName(i, g_BotNames[j]);
                        break;
                    }
                }
            }
        }
    }
    return Plugin_Stop;
}
