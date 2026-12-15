#include <sourcemod>
#include <sdkhooks>
#include <cstrike>

#pragma semicolon 1
#pragma newdecls required

public Plugin myinfo = {
	name        = "DM Full FF Damage",
	description = "Contorna a reducao nativa de dano entre jogadores do mesmo time nos mapas de GunGame (_gg), onde time e so cosmetico (FFA)",
	author      = "gaming-stack",
	version     = "1.1",
	url         = ""
};

int g_iRealTeam[MAXPLAYERS + 1];
bool g_bTeamSwapped[MAXPLAYERS + 1];

public void OnClientPutInServer(int client) {
	SDKHook(client, SDKHook_OnTakeDamage, Hook_OnTakeDamage);
	SDKHook(client, SDKHook_OnTakeDamagePost, Hook_OnTakeDamagePost);
}

// So mapas _gg (GunGame FFA) - o _dm (de_dust2_cc_dm) e Team Deathmatch de
// verdade (cssdm_ffa_enabled "0", placar por time via dm_team_fraglimit.smx),
// entao la o fogo amigo reduzido/normal do CS:S entre companheiros de time
// deve continuar valendo, senao o time deixa de fazer sentido.
bool IsFfaMap() {
	char map[64];
	GetCurrentMap(map, sizeof(map));
	return StrEndsWith(map, "_gg");
}

bool StrEndsWith(const char[] str, const char[] suffix) {
	int strLen = strlen(str);
	int sufLen = strlen(suffix);
	if (sufLen > strLen) {
		return false;
	}
	return strcmp(str[strLen - sufLen], suffix) == 0;
}

// O CS:S reduz o dano quando atacante e vitima estao no mesmo time, mesmo
// com cssdm_ffa_enabled/mp_friendlyfire ligados (esse check e interno do
// binario do jogo, dentro de CCSPlayer::OnTakeDamage - o patch do CSSDM
// deveria contornar isso mas na pratica o dano continua reduzido nesse
// servidor). Como nao da pra desligar esse check via SourcePawn, a gente
// engana ele: troca o time da vitima pro time oposto só durante a chamada
// de OnTakeDamage (entre o hook PRE e o POST), deixa o dano cheio passar
// batido pelo check de "mesmo time", e devolve o time real assim que o
// dano ja foi aplicado - rapido o suficiente pra nao aparecer pra ninguem
// (scoreboard, cor do time, etc. so atualizam depois).
public Action Hook_OnTakeDamage(int victim, int &attacker, int &inflictor, float &damage, int &damagetype) {
	g_bTeamSwapped[victim] = false;

	if (!IsFfaMap()) {
		return Plugin_Continue;
	}
	if (attacker < 1 || attacker > MaxClients || !IsClientInGame(attacker) || attacker == victim) {
		return Plugin_Continue;
	}

	int attackerTeam = GetClientTeam(attacker);
	int victimTeam = GetClientTeam(victim);
	if (attackerTeam != victimTeam || attackerTeam < CS_TEAM_T) {
		return Plugin_Continue;
	}

	g_iRealTeam[victim] = victimTeam;
	g_bTeamSwapped[victim] = true;
	SetEntProp(victim, Prop_Send, "m_iTeamNum", (victimTeam == CS_TEAM_T) ? CS_TEAM_CT : CS_TEAM_T);

	return Plugin_Continue;
}

public void Hook_OnTakeDamagePost(int victim, int attacker, int inflictor, float damage, int damagetype) {
	if (g_bTeamSwapped[victim]) {
		SetEntProp(victim, Prop_Send, "m_iTeamNum", g_iRealTeam[victim]);
		g_bTeamSwapped[victim] = false;
	}
}
