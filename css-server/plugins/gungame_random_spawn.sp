#include <sourcemod>
#include <sdktools>

#pragma semicolon 1
#pragma newdecls required

public Plugin myinfo = {
    name = "GunGame Random Spawn",
    description = "Em mapas _gg, todo spawn (inclusive o inicial do round) vai pra um ponto aleatorio longe dos inimigos",
    author = "gaming-stack",
    version = "1.0",
    url = ""
};

ArrayList g_Spawns; // 6 floats por ponto: x y z pitch yaw roll
bool g_bActive = false;

public void OnPluginStart() {
    HookEvent("player_spawn", Event_PlayerSpawn);
}

public void OnMapStart() {
    delete g_Spawns;
    g_bActive = false;
    char map[64], path[PLATFORM_MAX_PATH];
    GetCurrentMap(map, sizeof(map));
    int len = strlen(map);
    if (len < 3 || !StrEqual(map[len - 3], "_gg")) {
        return;
    }
    BuildPath(Path_SM, path, sizeof(path), "../../cfg/cssdm/spawns/cstrike/%s.txt", map);
    File f = OpenFile(path, "r");
    if (f == null) {
        LogMessage("[GG RandomSpawn] sem arquivo de spawns: %s", path);
        return;
    }
    g_Spawns = new ArrayList(6);
    char line[256], p[6][32];
    while (!f.EndOfFile() && f.ReadLine(line, sizeof(line))) {
        if (ExplodeString(line, " ", p, 6, 32) < 5) {
            continue;
        }
        float v[6];
        for (int i = 0; i < 6; i++) {
            v[i] = StringToFloat(p[i]);
        }
        g_Spawns.PushArray(v);
    }
    delete f;
    g_bActive = g_Spawns.Length > 1;
    LogMessage("[GG RandomSpawn] %d spawns carregados (%s).", g_Spawns.Length, map);
}

public void Event_PlayerSpawn(Event event, const char[] name, bool dontBroadcast) {
    if (!g_bActive) {
        return;
    }
    int client = GetClientOfUserId(event.GetInt("userid"));
    if (client > 0) {
        // espera o CSSDM/engine terminarem de posicionar o jogador
        CreateTimer(0.1, Timer_Move, GetClientUserId(client), TIMER_FLAG_NO_MAPCHANGE);
    }
}

public Action Timer_Move(Handle timer, int userid) {
    int client = GetClientOfUserId(userid);
    if (!g_bActive || client <= 0 || !IsClientInGame(client) || !IsPlayerAlive(client) || GetClientTeam(client) < 2) {
        return Plugin_Stop;
    }
    // Pontua cada spawn pela distancia ao jogador vivo mais proximo e sorteia
    // entre os ~metade mais afastados: aleatorio, mas sem nascer colado em ninguem.
    int n = g_Spawns.Length;
    float dist[64];
    int idx[64];
    int cnt = 0;
    for (int s = 0; s < n && cnt < 64; s++) {
        float v[6], pos[3];
        g_Spawns.GetArray(s, v);
        pos[0] = v[0]; pos[1] = v[1]; pos[2] = v[2];
        float best = 999999.0;
        for (int c = 1; c <= MaxClients; c++) {
            if (c == client || !IsClientInGame(c) || !IsPlayerAlive(c)) {
                continue;
            }
            float cp[3];
            GetClientAbsOrigin(c, cp);
            float d = GetVectorDistance(pos, cp);
            if (d < best) {
                best = d;
            }
        }
        dist[cnt] = best;
        idx[cnt] = s;
        cnt++;
    }
    // ordena (selecao simples) decrescente por distancia
    for (int i = 0; i < cnt - 1; i++) {
        for (int j = i + 1; j < cnt; j++) {
            if (dist[j] > dist[i]) {
                float td = dist[i]; dist[i] = dist[j]; dist[j] = td;
                int ti = idx[i]; idx[i] = idx[j]; idx[j] = ti;
            }
        }
    }
    int pool = cnt / 2;
    if (pool < 1) {
        pool = 1;
    }
    float v[6], pos[3], ang[3];
    g_Spawns.GetArray(idx[GetRandomInt(0, pool - 1)], v);
    pos[0] = v[0]; pos[1] = v[1]; pos[2] = v[2];
    ang[0] = v[3]; ang[1] = v[4]; ang[2] = v[5];
    TeleportEntity(client, pos, ang, view_as<float>({0.0, 0.0, 0.0}));
    return Plugin_Stop;
}
