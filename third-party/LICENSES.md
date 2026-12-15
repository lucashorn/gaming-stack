# Componentes de terceiros

Este diretório e a pasta `css-server/mods/` reúnem software que **não foi escrito por este projeto**.
Cada componente continua sob a licença e os direitos de seus autores.

| Componente | Onde está | Autor / origem | Licença |
|---|---|---|---|
| **CSSDM** (Counter-Strike Source Deathmatch) | binários em `css-server/mods/`; código-fonte completo em `third-party/cssdm/` | David "BAILOPAN" Anderson / AlliedModders — <https://github.com/alliedmodders/cssdm> (commit `72440d6`) | **GPL v2** — texto em `third-party/cssdm/license.txt` |
| **GunGame:SM** | apenas binários `.smx` e traduções em `css-server/mods/` | altexdim — <https://github.com/altexdim/sourcemod-plugin-gungame> · tópico <https://forums.alliedmods.net/showthread.php?t=93977> | **Não declarada** pelo autor (o repositório não traz arquivo de licença) |
| **WarMod** | `css-server/plugins/warmod.sp` (com pequena correção de compilação) e `warmod.inc` | Criador original: Twelve-60 (GameTech); porte para SourceMod atual: @TheNomUser (conforme cabeçalho do arquivo) | **Não declarada** nos arquivos |
| **Metamod:Source**, **SourceMod** | baixados no build, não versionados | AlliedModders | Zlib/libpng (Metamod), GPL v3 (SourceMod) |
| **Counter-Strike: Source**, **Urban Terror** | baixados no build, não versionados | Valve, FrozenSand | Proprietárias |

## Observações

- **CSSDM (GPL v2):** o código-fonte correspondente aos binários distribuídos está em `third-party/cssdm/`. Os arquivos continuam GPL v2; o resto deste repositório não é afetado por ela.
- **GunGame:SM e WarMod:** como não há licença declarada, os direitos de redistribuição não estão explícitos. Os arquivos estão aqui apenas para uso neste servidor. Se o autor ou um detentor de direitos pedir a remoção, eles serão retirados. O código-fonte e a documentação oficiais estão no link acima.
- Os plugins escritos para este projeto (`mapmode_switch`, `warmod_mapvote`, `bot_balancer`, etc.) estão em `css-server/plugins/`.
