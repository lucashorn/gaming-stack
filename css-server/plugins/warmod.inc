//
// 	Warmode for Counter-Strike: Source v91
//
// 	for Sourcemod v-1.10.0
//
//	Original Creator:
//
// Ported By @TheNomUser
//
//

#define SPECTATOR_TEAM 1
#define TERRORIST_TEAM 2
#define COUNTER_TERRORIST_TEAM 3

#define DEFAULT_CT_NAME "Counter-Terrorists"
#define DEFAULT_T_NAME "Terrorists"

#define PLAYER_DISC -1
#define PLAYER_READY 1
#define PLAYER_UNREADY 2

#define SCORE_CT 0
#define SCORE_T 1

#define SCORE_FIRST_HALF 0
#define SCORE_SECOND_HALF 1

#define DMG_MSG_SIZE 8192

#define NUM_WEAPONS        28
#define LOG_HIT_OFFSET     7

#define	LOG_HIT_SHOTS      0
#define	LOG_HIT_HITS       1
#define	LOG_HIT_KILLS      2
#define	LOG_HIT_HEADSHOTS  3
#define	LOG_HIT_TEAMKILLS  4
#define	LOG_HIT_DAMAGE     5
#define	LOG_HIT_DEATHS     6
#define LOG_HIT_GENERIC    7
#define LOG_HIT_HEAD       8
#define LOG_HIT_CHEST      9
#define LOG_HIT_STOMACH    10
#define LOG_HIT_LEFTARM    11
#define LOG_HIT_RIGHTARM   12
#define LOG_HIT_LEFTLEG    13
#define LOG_HIT_RIGHTLEG   14
#define LOG_HIT_NUM        15

#define CLUTCH_LAST        0
#define CLUTCH_VERSUS      1
#define CLUTCH_FRAGS       2
#define CLUTCH_WON         3
#define CLUTCH_NUM         4

#define WM_VERSION "3.0.11"
#define WM_DESCRIPTION "An automative service created by Twelve-60 of GameTech for CS:S competition matches Ported By @TheNomUser"


/*********************************************************
 *  called when a match starting LiveOn3 
 * 
 * @noreturn		
 *********************************************************/
forward OnLiveOn3();


/*********************************************************
 *  called when a match reaches half time
 *  includes when in overtime
 * 
 * @noreturn
 *********************************************************/
forward OnHalfTime();


/*********************************************************
 *  called when a match reaches full time
 *  not called if match is prematurely reset
 * 
 * @noreturn
 *********************************************************/
forward OnEndMatch();


/*********************************************************
 *  called when a match half is reset
 *  only occurs if match was currently underway
 * 
 * @noreturn
 *********************************************************/
forward OnResetHalf();


/*********************************************************
 *  called when a match is reset
 *  only occurs if match was currently underway
 * 
 * @noreturn
 *********************************************************/
forward OnResetMatch();


/*********************************************************
 *  get the logstring ("player<userid><authid><team>") for the specified client
 * 
 * @param  client		the client index to get name for
 * @param  String:LogString	the buffer to save the logstring in
 * @param  size			the size of the buffer
 * @return 			-1 on not connected
 *				client index
 *********************************************************/

stock CS_GetLogString(client, String:LogString[], size)
{
	if (client < 1 || client > MaxClients || !IsClientInGame(client))
	{
		LogString[0] = '\0';
		return -1;
	}

	new String:player_name[32];
	new userid;
	new String:authid[32];
	new String:team[32];
	
	GetClientName(client, player_name, sizeof(player_name));
	GetClientAuthString(client, authid, sizeof(authid));
	userid = GetClientUserId(client);
	
	if (GetClientTeam(client) == TERRORIST_TEAM)
	{
		team = "TERRORIST";
	}
	else if(GetClientTeam(client) == COUNTER_TERRORIST_TEAM)
	{
		team = "CT";
	}
	else if(GetClientTeam(client) == SPECTATOR_TEAM)
	{
		team = "Spectator";
	}
	
	Format(LogString, size, "%s<%d><%s><%s>", player_name, userid, authid, team);

	return client;
}


/*********************************************************
 *  get the advanced logstring ("player<userid><authid><team><origin_x><origin_y><origin_z><velocity_x><velocity_y><velocity_z><health><armour><helmut>") for the specified client
 * 
 * @param  client		the client index to get name for
 * @param  String:LogString	the buffer to save the logstring in
 * @param  size			the size of the buffer
 * @return 			-1 on not connected
 *				client index
 * *********************************************************/

stock CS_GetAdvLogString(client, String:LogString[], size)
{
	if (client < 1 || client > MaxClients || !IsClientInGame(client))
	{
		LogString[0] = '\0';
		return -1;
	}
	
	new String:player_name[32];
	new userid;
	new String:authid[32];
	new String:team[32];
	new Float:player_origin[3];
	new Float:eye_angles[3];
	
	GetClientName(client, player_name, sizeof(player_name));
	GetClientAuthString(client, authid, sizeof(authid));
	userid = GetClientUserId(client);
	
	if (GetClientTeam(client) == TERRORIST_TEAM)
	{
		team = "TERRORIST";
	}
	else if(GetClientTeam(client) == COUNTER_TERRORIST_TEAM)
	{
		team = "CT";
	}
	else if(GetClientTeam(client) == SPECTATOR_TEAM)
	{
		team = "Spectator";
	}
		
	GetClientAbsOrigin(client, player_origin);
	
	eye_angles[0] = GetEntPropFloat(client, Prop_Send, "m_angEyeAngles[0]");
	eye_angles[1] = GetEntPropFloat(client, Prop_Send, "m_angEyeAngles[1]");
	eye_angles[2] = 0.0;
	
	if (eye_angles[0] < -360.0 || eye_angles[0] > 360.0 || eye_angles[1] < -360.0 || eye_angles[1] > 360.0)
	{
		eye_angles[0] = 0.0;
		eye_angles[1] = 0.0;
		eye_angles[2] = 0.0;
	}

	Format(LogString, size, "%s<%d><%s><%s><%.2f><%.2f><%.2f><%.2f><%.2f><%.2f><%.2f><%.2f><%.2f><%d><%d><%d>", player_name, userid, authid, team, player_origin[0], player_origin[1], player_origin[2] + GetEntPropFloat(client, Prop_Send, "m_vecViewOffset[2]"), eye_angles[0], eye_angles[1], eye_angles[2], GetEntPropFloat(client, Prop_Send, "m_vecVelocity[0]"), GetEntPropFloat(client, Prop_Send, "m_vecVelocity[1]"), GetEntPropFloat(client, Prop_Send, "m_vecVelocity[2]"), GetEntProp(client, Prop_Send, "m_iHealth"), GetEntProp(client, Prop_Send, "m_ArmorValue"), GetEntProp(client, Prop_Send, "m_bHasHelmet"));

	return client;
}


/*********************************************************
 *  get the comma'd string version of an integer
 * 
 * @param  OldMoney		the integer to convert
 * @param  String:NewMoney	the buffer to save the string in
 * @param  size			the size of the buffer
 * @noreturn
 *********************************************************/

stock IntToMoney(OldMoney, String:NewMoney[], size)
{
	new String:OldMoneyStr[32];
	IntToString(OldMoney, OldMoneyStr, sizeof(OldMoneyStr));
	
	new len = strlen(OldMoneyStr);
	new newLen = 0;
	
	for (new i = 0; i < len; i++)
	{
		if (newLen < size - 1)
		{
			NewMoney[newLen++] = OldMoneyStr[i];
			if ((len - 1 - i) > 0 && (len - 1 - i) % 3 == 0 && newLen < size - 1)
			{
				NewMoney[newLen++] = ',';
			}
		}
	}
	NewMoney[newLen] = '\0';
}


/*********************************************************
 *  get the team index opposite to the specified team
 * 
 * @param  team		team index to get opposite of
 * @return		false on error
 *			team index
 *********************************************************/

stock GetOtherTeam(team)
{
	if (team == 2)
	{
		return 3;
	}
	else if (team == 3)
	{
		return 2;
	}
	else
	{
		return false;
	}
}


/*********************************************************
 *  swap all players to the opposite team
 *  allows for skin choice
 * 
 * @noreturn
 *********************************************************/

stock CS_SwapTeams()
{
	new max_clients = GetMaxClients();
	for (new i = 1; i <= max_clients; i++)
	{
		if (IsClientInGame(i) && !IsFakeClient(i) && GetClientTeam(i) > 1)
		{
			ChangeClientTeam(i, GetOtherTeam(GetClientTeam(i)));
		}
	}
}


/*********************************************************
 *  returns number of clients currently playing on a team
 * 
 * return		count
 *********************************************************/

stock CS_GetPlayingCount()
{
	new count;
	new max_clients = GetMaxClients();
	for (new i = 1; i <= max_clients; i++)
	{
		if (IsClientInGame(i) && !IsFakeClient(i) && GetClientTeam(i) > 1)
		{
			count++;
		}
	}
	return count;
}


/*********************************************************
 *  strip all weapons from specified client but the knife
 * 
 * @noreturn
 *********************************************************/

stock CS_StripButKnife(client)
{
	if (IsClientInGame(client) && IsPlayerAlive(client))
	{
		for (new i = 0; i < 64; i++)
		{
			new ent = GetEntPropEnt(client, Prop_Send, "m_hMyWeapons", i);
			if (ent != -1 && IsValidEntity(ent))
			{
				new String:classname[64];
				GetEdictClassname(ent, classname, sizeof(classname));
				if (!StrEqual(classname, "weapon_knife"))
				{
					RemovePlayerItem(client, ent);
					new ref = EntIndexToEntRef(ent);
					CreateTimer(0.1, Timer_KillWeaponSafe, ref);
				}
			}
		}
	}
}

stock bool:HasPrimaryWeapon(client)
{
	if (!IsClientInGame(client) || !IsPlayerAlive(client)) return false;
	for (new i = 0; i < 64; i++)
	{
		new ent = GetEntPropEnt(client, Prop_Send, "m_hMyWeapons", i);
		if (ent != -1 && IsValidEntity(ent))
		{
			new String:classname[64];
			GetEdictClassname(ent, classname, sizeof(classname));
			if (StrContains(classname, "weapon_") == 0)
			{
				if (!StrEqual(classname, "weapon_glock") &&
					!StrEqual(classname, "weapon_usp") &&
					!StrEqual(classname, "weapon_p228") &&
					!StrEqual(classname, "weapon_deagle") &&
					!StrEqual(classname, "weapon_elite") &&
					!StrEqual(classname, "weapon_fiveseven") &&
					!StrEqual(classname, "weapon_knife") &&
					!StrEqual(classname, "weapon_c4") &&
					!StrEqual(classname, "weapon_hegrenade") &&
					!StrEqual(classname, "weapon_flashbang") &&
					!StrEqual(classname, "weapon_smokegrenade"))
				{
					return true;
				}
			}
		}
	}
	return false;
}


/*********************************************************
 *  return the number of players alive on a given team
 * 
 * @noreturn
 *********************************************************/

stock GetNumAlive(team)
{
	new count;
	new max_clients = GetMaxClients();
	for (new i = 1; i < max_clients; i++)
	{
		if (IsClientInGame(i) && IsPlayerAlive(i) && GetClientTeam(i) == team)
		{
			count++;
		}
	}
	return count;
}


/*********************************************************
 *  Equip the specified client with the knife
 * 
 * @noreturn
 *********************************************************/

stock CS_EquipKnife(client)
{
	ClientCommand(client, "slot3");
}


/*********************************************************
 *  Removing filename invalid characters
 * 
 * @noreturn
 *********************************************************/

stock StripFilename(String:filename[], size)
{
	ReplaceString(filename, size, "\\", "");
	ReplaceString(filename, size, "/", "");
	ReplaceString(filename, size, ":", "");
	ReplaceString(filename, size, "*", "");
	ReplaceString(filename, size, "?", "");
	ReplaceString(filename, size, "<", "");
	ReplaceString(filename, size, ">", "");
	ReplaceString(filename, size, "|", "");
	ReplaceString(filename, size, ";", "");
	ReplaceString(filename, size, "-", "+");
	ReplaceString(filename, size, " ", "_");
}


/*********************************************************
 *  Converting a string to lowercase
 * 
 * @noreturn
 *********************************************************/

stock StringToLower(String:input[], size)
{
	for (new i = 0; i < size; i++)
	{
		input[i] = CharToLower(input[i]);
	}
}


/*********************************************************
 *  Hide setting an int cvar
 * 
 * @noreturn
 *********************************************************/
 
stock SetConVarIntHidden(Handle:cvar, const value)
{
	new String:cvar_name[64];
	new String:value_string[512];
	new flags = GetConVarFlags(cvar);
	SetConVarFlags(cvar, flags & ~FCVAR_NOTIFY);
	SetConVarInt(cvar, value);
	GetConVarName(cvar, cvar_name, sizeof(cvar_name));
	IntToString(value, value_string, sizeof(value_string));
	SetConVarFlags(cvar, flags);
}


/*********************************************************
 *  Hide setting a string cvar
 * 
 * @noreturn
 *********************************************************/
 
stock SetConVarStringHidden(Handle:cvar, String:value[])
{
	new String:cvar_name[64];
	new flags = GetConVarFlags(cvar);
	SetConVarFlags(cvar, flags & ~FCVAR_NOTIFY);
	SetConVarString(cvar, value);
	GetConVarName(cvar, cvar_name, sizeof(cvar_name));
	SetConVarFlags(cvar, flags);
}