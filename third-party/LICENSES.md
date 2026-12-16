# Componentes de terceiros

Este repositório **não redistribui** código ou binários de terceiros, com uma exceção (WarMod, abaixo).
Tudo é baixado das fontes dos autores durante o `docker compose build`. Cada componente continua sob a
licença e os direitos de seus autores, que você aceita ao fazer o build.

| Componente | Baixado de | Licença |
|---|---|---|
| **Counter-Strike: Source** | Valve, via SteamCMD (AppID 232330) | Proprietária (Steam Subscriber Agreement) |
| **Urban Terror 4.3.4** | FrozenSand — <https://www.urbanterror.info/downloads/> | Proprietária (FrozenSand) |
| **Metamod:Source**, **SourceMod** | AlliedModders — <https://www.sourcemod.net> | Zlib/libpng (Metamod), GPL v3 (SourceMod) |
| **CSSDM** (Deathmatch) | Release oficial mais recente (o build resolve `latest`; fallback `v2.1.6-git328`) — <https://github.com/alliedmodders/cssdm/releases> | GPL v2 |
| **GunGame:SM** | Repositório do autor (altexdim), commit fixado — <https://github.com/altexdim/sourcemod-plugin-gungame> · tópico <https://forums.alliedmods.net/showthread.php?t=93977> | Não declarada pelo autor |

## Incluído neste repositório

- `css-server/plugins/` — plugins SourceMod escritos para este projeto (`mapmode_switch`, `warmod_mapvote`,
  `bot_balancer`, `dm_*`, `gungame_mapvote_cmd`, `gungame_random_spawn`).
- `css-server/plugins/warmod.sp` e `warmod.inc` — **WarMod** (criador original: Twelve-60 / GameTech; porte para o
  SourceMod atual: @TheNomUser, conforme o cabeçalho do arquivo), com uma pequena correção de compilação.
  O projeto original não declara licença nos arquivos; se o autor pedir a remoção, ela será feita.
- `data/css/cstrike/cfg/{gungame,cssdm}/` — arquivos de configuração desses modos.
- `web-panel/app/cstrike/maps/` — mapas comunitários, pertencentes aos seus autores.

## Versões

Para mudar as versões baixadas: `docker compose build --build-arg CSSDM_TAG=... --build-arg GUNGAME_COMMIT=... --build-arg SM_BRANCH=... css-server`.
