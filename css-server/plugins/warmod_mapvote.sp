#include <sourcemod>
#include <mapchooser>

#pragma semicolon 1
#pragma newdecls required

public Plugin myinfo = {
    name = "WarMod Map Vote Trigger",
    description = "Triggers instant map vote on match end",
    author = "GameTech",
    version = "1.1",
    url = ""
};

// de_cache, de_mirage e de_cbble_go (~173MB) sao muito maiores que os outros mapas do ciclo
// (de_mirage.bsp tem ~111MB, a maioria dos outros fica na faixa de
// 20-60MB) e demoram bem mais pra carregar de verdade. O WarMod chama
// ResetMatch() -> exec on_match_end.cfg -> sm_force_match_vote toda vez
// que UM MAPA COMECA (OnMapStart), nao so quando uma partida de verdade
// termina - em mapas normais isso nao incomoda porque o load ja terminou,
// mas no cache/mirage o voto de proximo mapa dispara e da changelevel
// enquanto o mapa ainda esta no meio do carregamento, cortando ele pela
// metade. Ignora sm_force_match_vote nesses dois mapas por uma janela de
// carencia logo apos o map start, pra dar tempo do load terminar de
// verdade antes de aceitar outro changelevel.
#define SLOW_MAP_GRACE_SECONDS 90

char g_SlowLoadingMaps[][] = { "de_cache", "de_mirage", "de_cbble_go" };

int g_iMapStartTime;

public void OnMapStart() {
    g_iMapStartTime = GetTime();
}

public void OnPluginStart() {
    RegServerCmd("sm_force_match_vote", Command_ForceVote, "Forces a map vote and changes map instantly");
}

bool IsSlowLoadingMap() {
    char map[64];
    GetCurrentMap(map, sizeof(map));
    for (int i = 0; i < sizeof(g_SlowLoadingMaps); i++) {
        if (StrEqual(map, g_SlowLoadingMaps[i])) {
            return true;
        }
    }
    return false;
}

// Mapas _dm/_gg (CSSDM/GunGame, cuidados pelo mapmode_switch.sp) nao tem
// "fim de partida" de verdade pro WarMod - eles rodam continuamente ate
// fraglimit/completar a escada de armas. Mas o ResetMatch() do WarMod
// dispara o mesmo sm_force_match_vote de sempre a cada map start, o que
// derruba o mapa por voto instantaneo do mapchooser poucos segundos depois
// de comecar (mesmo bug do cache/mirage acima, so que sem a janela de
// carencia cobrir esses mapas). Por isso ignora o voto forcado nesses
// mapas por completo, nao so por uma janela de tempo.
bool IsContinuousModeMap() {
    char map[64];
    GetCurrentMap(map, sizeof(map));
    int len = strlen(map);
    return (len > 3 && StrEqual(map[len - 3], "_dm")) ||
           (len > 3 && StrEqual(map[len - 3], "_gg"));
}

// wm_min_ready (cvar do proprio WarMod) exige pelo menos 2 jogadores de
// verdade pra considerar uma partida "pronta". Um reset por times vazios/
// desbalanceados (comentado em on_match_end.cfg - jogador reconectando
// bem na hora do map start, por exemplo) acontece com 0-1 jogador real
// conectado, nunca configuraria uma partida de verdade pro WarMod, e por
// isso nao deveria ser capaz de disparar um voto de mapa real. Isso cobre
// o reset em QUALQUER mapa (nao so cache/mirage/_dm/_gg), sem depender de
// adivinhar quais mapas sao lentos ou continuos.
#define MIN_REAL_PLAYERS_FOR_VOTE 2

int CountRealPlayers() {
    int count = 0;
    for (int i = 1; i <= MaxClients; i++) {
        if (IsClientInGame(i) && !IsFakeClient(i)) {
            count++;
        }
    }
    return count;
}

public Action Command_ForceVote(int args) {
    char map[64];
    GetCurrentMap(map, sizeof(map));
    int realPlayers = CountRealPlayers();
    LogMessage("[WarMod Map Vote] sm_force_match_vote recebido (mapa='%s', jogadores reais=%d).", map, realPlayers);

    if (realPlayers < MIN_REAL_PLAYERS_FOR_VOTE) {
        PrintToServer("[WarMod Map Vote] Ignorado: menos de %d jogadores reais (reset por time vazio/desbalanceado, nao fim de partida).", MIN_REAL_PLAYERS_FOR_VOTE);
        return Plugin_Handled;
    }

    if (IsContinuousModeMap()) {
        PrintToServer("[WarMod Map Vote] Ignorado: mapa e modo continuo (_dm/_gg), sem fim de partida por voto.");
        return Plugin_Handled;
    }

    if (IsSlowLoadingMap() && (GetTime() - g_iMapStartTime) < SLOW_MAP_GRACE_SECONDS) {
        PrintToServer("[WarMod Map Vote] Ignorado: mapa ainda dentro da janela de carencia de carregamento.");
        return Plugin_Handled;
    }

    if (LibraryExists("mapchooser")) {
        if (CanMapChooserStartVote()) {
            InitiateMapChooserVote(MapChange_Instant);
            PrintToChatAll("\x03<WarMod>\x04 Starting map vote for next match...");
        } else {
            PrintToServer("Map vote is already running or cannot be started.");
        }
    } else {
        PrintToServer("Mapchooser library is not loaded.");
    }
    return Plugin_Handled;
}
