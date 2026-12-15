#pragma semicolon 1
#include <sourcemod>

#pragma newdecls required

public Plugin myinfo =
{
	name        = "GamingStack Map Mode Switch",
	author      = "gaming-stack",
	description = "Ajusta os cvars de round (mp_*) em mapas _dm/_gg para dar lugar ao CSSDM/GunGame, sem mexer nos mapas normais de Warmod",
	version     = "1.4",
	url         = ""
};

Handle g_hHudSync = null;
bool g_bAnnounced[MAXPLAYERS + 1];

// Nao existe um plugin "zBlock" separado instalado neste servidor - os
// cvars "zb_*" que aparecem em cfg/warmod/on_map_load.cfg sao residuais e
// nao correspondem a nenhum comando/convar real (confirmado em log: "Unknown
// command zb_active"). Quem realmente controla o fluxo de rounds no CS:S sao
// os cvars nativos mp_* (setados pelos ruleset_*.cfg do Warmod). Por isso,
// em mapas _dm/_gg, so mexemos nesses cvars nativos - e nao tocamos em nada
// nos mapas normais, pra nao interferir com partidas competitivas do Warmod.
public void OnPluginStart()
{
	// O Warmod reexecuta o ruleset competitivo (ex.: ruleset_mr5.cfg) quando
	// a partida passa de warmup pra "live" (jogadores dao ready), o que
	// reseta mp_roundtime/mp_freezetime/etc de volta pros valores
	// competitivos por cima do que a gente aplica no map start - e isso
	// acontece de novo a cada novo round tambem. Por isso reaplicamos os
	// cvars a cada round_start, nao so uma vez no inicio do mapa.
	HookEvent("round_start", Event_RoundStart, EventHookMode_Post);
	g_hHudSync = CreateHudSynchronizer();
}

public void OnMapStart()
{
	for (int i = 0; i <= MaxClients; i++)
	{
		g_bAnnounced[i] = false;
	}
}

public void OnConfigsExecuted()
{
	// Espera um pouco pra rodar depois de qualquer exec pendente do Warmod
	// (on_map_load.cfg, ruleset_warmup.cfg) nessa mesma janela de map start.
	CreateTimer(2.0, Timer_ApplyMapMode, _, TIMER_FLAG_NO_MAPCHANGE);
}

public Action Timer_ApplyMapMode(Handle timer)
{
	ApplyMapMode(true, true);
	return Plugin_Stop;
}

public void Event_RoundStart(Event event, const char[] name, bool dontBroadcast)
{
	// Sem mp_restartgame aqui - isso e so pra forcar o PRIMEIRO round a
	// pegar os cvars certos assim que o mapa carrega. Chamar de novo dentro
	// de um round_start criaria um loop de restart infinito.
	ApplyMapMode(false, false);
}

// Avisa quem entra depois do anuncio inicial (o mapa pode ja estar rolando
// ha tempo quando alguem conecta) - espera o cliente carregar de verdade
// antes de mostrar.
public void OnClientPutInServer(int client)
{
	if (IsFakeClient(client))
	{
		return;
	}
	CreateTimer(3.0, Timer_AnnounceToLateJoiner, GetClientUserId(client), TIMER_FLAG_NO_MAPCHANGE);
}

public Action Timer_AnnounceToLateJoiner(Handle timer, int userid)
{
	int client = GetClientOfUserId(userid);
	if (client == 0 || !IsClientInGame(client) || g_bAnnounced[client])
	{
		return Plugin_Stop;
	}

	char map[64];
	GetCurrentMap(map, sizeof(map));
	if (StrEndsWith(map, "_dm") || StrEndsWith(map, "_gg"))
	{
		AnnounceModeToClient(client, map);
	}
	return Plugin_Stop;
}

void ApplyMapMode(bool verbose, bool forceRestart)
{
	char map[64];
	GetCurrentMap(map, sizeof(map));

	if (StrEndsWith(map, "_dm") || StrEndsWith(map, "_gg"))
	{
		// mp_roundtime tem um teto de 9 (minutos) imposto pelo proprio
		// engine - so setar um valor mais alto nao adianta, o cvar fica
		// preso em 9 e o round reinicia sozinho a cada 9min mesmo em
		// GunGame/Deathmatch continuos. Remove esse teto pra o round durar
		// ate alguem de fato vencer (GunGame completar a escada de armas /
		// Deathmatch bater o fraglimit do time em dm_team_fraglimit.smx),
		// nao por tempo.
		ConVar hRoundTime = FindConVar("mp_roundtime");
		if (hRoundTime != null)
		{
			hRoundTime.SetBounds(ConVarBound_Upper, false);
		}

		// Warmod (MR5) segue ativo por padrao e quebra o GunGame/DM: reaplica
		// mp_roundtime 1.75 a cada round (round acaba em ~1min, anuncia
		// vencedor e reinicia) e faz o half_time/troca de lados a cada 5
		// rounds. Nesses mapas o fluxo de rounds e do GunGame/CSSDM, entao
		// o Warmod fica desligado (wm_active 0) e volta a ligar nos demais.
		ServerCommand("wm_active 0");
		ServerCommand("mp_maxrounds 0");
		ServerCommand("mp_timelimit 0");
		ServerCommand("mp_freezetime 0");
		ServerCommand("mp_roundtime 9999");
		ServerCommand("mp_buytime 0");

		// Deathmatch e por time (so mata o time adversario); GunGame e FFA
		// mesmo todo mundo estando no mesmo time (cssdm_ffa_enabled/FFA "1"
		// dependem de mp_friendlyfire ligado pra valer o dano). Por isso os
		// dois mapas precisam de valores opostos aqui, mesmo com o
		// ruleset_global.cfg do Warmod deixando "1" como padrao pras
		// partidas normais.
		if (StrEndsWith(map, "_dm"))
		{
			ServerCommand("mp_friendlyfire 0");
		}
		else
		{
			ServerCommand("mp_friendlyfire 1");
		}

		if (forceRestart)
		{
			ServerCommand("mp_restartgame 1");
		}
		if (verbose)
		{
			LogMessage("[MapModeSwitch] Mapa '%s': rounds liberados (sem freeze/buytime/limite/tempo) para CSSDM/GunGame.", map);
			AnnounceModeToAll(map);
		}
	}
	else
	{
		ServerCommand("wm_active 1");
		if (verbose)
		{
			LogMessage("[MapModeSwitch] Mapa '%s': mapa normal, nenhum cvar de round alterado (Warmod no comando).", map);
		}
	}
}

void AnnounceModeToAll(const char[] map)
{
	for (int i = 1; i <= MaxClients; i++)
	{
		if (IsClientInGame(i) && !IsFakeClient(i))
		{
			AnnounceModeToClient(i, map);
		}
	}
}

void AnnounceModeToClient(int client, const char[] map)
{
	g_bAnnounced[client] = true;

	char modeName[24];
	int r, g, b;
	if (StrEndsWith(map, "_gg"))
	{
		strcopy(modeName, sizeof(modeName), "GUNGAME");
		r = 255; g = 140; b = 0; // laranja
	}
	else
	{
		strcopy(modeName, sizeof(modeName), "TEAM DEATHMATCH");
		r = 255; g = 40; b = 40; // vermelho
	}

	SetHudTextParams(-1.0, 0.20, 6.0, r, g, b, 255, 0, 0.3, 0.3, 1.0);
	ShowSyncHudText(client, g_hHudSync, "MODO: %s", modeName);

	PrintToChat(client, "\x04[Modo]\x01 Este mapa e \x03%s\x01!", modeName);
}

bool StrEndsWith(const char[] str, const char[] suffix)
{
	int strLen = strlen(str);
	int sufLen = strlen(suffix);
	if (sufLen > strLen)
	{
		return false;
	}
	return strcmp(str[strLen - sufLen], suffix) == 0;
}
