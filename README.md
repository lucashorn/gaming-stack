<div align="center">

# 🎮 Gaming Stack

**Counter-Strike: Source + Urban Terror + Painel Web — tudo em Docker, com um comando.**

![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)
![Python](https://img.shields.io/badge/Painel-Python_3.11-3776AB?logo=python&logoColor=white)
![SourceMod](https://img.shields.io/badge/SourceMod-1.12-orange)
![Plataformas](https://img.shields.io/badge/Linux-Windows-lightgrey)

</div>

Stack completa para hospedar servidores de jogos entre amigos, com painel web de estatísticas, votação de mapas, ranking, perfis de jogador, minigames de treino e FastDL.

---

## 📑 Sumário

- [O que é](#-o-que-é)
- [Importante: o que NÃO está neste repositório](#%EF%B8%8F-importante-o-que-não-está-neste-repositório)
- [Dependências](#-dependências)
- [Instalação no Linux](#-instalação-no-linux)
- [Instalação no Windows](#-instalação-no-windows)
- [Configuração](#%EF%B8%8F-configuração)
- [Uso do dia a dia](#-uso-do-dia-a-dia)
- [Mapas customizados (FastDL)](#%EF%B8%8F-mapas-customizados-fastdl)
- [Plugins opcionais (GunGame / CSSDM)](#-plugins-opcionais-gungame--cssdm)
- [Estrutura do projeto](#-estrutura-do-projeto)
- [Solução de problemas](#-solução-de-problemas)

---

## 📦 O que é

| Container | Serviço | Porta |
|---|---|---|
| `css-server` | Counter-Strike: Source (Metamod + SourceMod + WarMod) | `27015` TCP/UDP |
| `urbanterror` | Urban Terror 4.3.4 | `27960` TCP/UDP |
| `web-panel` | Painel Web (Python) + FastDL | `8085` TCP |

Recursos do painel: ranking de kills, votação diária de mapa/modo, perfis com avatar, login por jogador, botão de iniciar/parar/reiniciar servidor, minigames de treino de mira e muito mais.

Plugins SourceMod próprios incluídos (compilados no build): `warmod` (com ajustes), `warmod_mapvote`, `mapmode_switch`, `bot_balancer`, `dm_full_ff_damage`, `dm_team_fraglimit`, `gungame_mapvote_cmd`, `gungame_random_spawn`.

## ⚖️ Importante: o que NÃO está neste repositório

Este repositório contém **apenas o código e as configurações** — o "cérebro" da stack. Nada com propriedade intelectual de terceiros é distribuído aqui. Tudo é **baixado das fontes oficiais durante o `build`** da imagem Docker:

| Componente | Fonte oficial | Quando baixa |
|---|---|---|
| Counter-Strike: Source Dedicated Server (~1.5 GB) | Valve via **SteamCMD** (AppID `232330`, login anônimo) | build do `css-server` |
| Metamod:Source e SourceMod | [AlliedModders](https://www.sourcemod.net) | build do `css-server` |
| Urban Terror 4.3.4 (~1.4 GB) | [FrozenSand / urbanterror.info](https://www.urbanterror.info/downloads/) | build do `urbanterror` |

Ao fazer o build você aceita os termos de uso de cada um (Steam Subscriber Agreement para o servidor da Valve, licença do Urban Terror etc.). Também **não** estão incluídos: thumbnails de mapas/logos dos jogos, bancos de dados, avatares e logs. Os mapas customizados comunitários estão incluídos (veja [Mapas customizados](#%EF%B8%8F-mapas-customizados-fastdl)).

## 🧰 Dependências

| Dependência | Para quê | Versão |
|---|---|---|
| **Docker Engine** (Linux) ou **Docker Desktop** (Windows) | Roda todos os containers | 24+ |
| **Docker Compose v2** (plugin `docker compose`) | Orquestra a stack | 2.24+ (necessário só no Windows/macOS) |
| **Git** | Clonar o repositório | qualquer |
| **WSL 2** (só Windows) | Backend do Docker Desktop e para usar `manage.sh` | Windows 10 22H2 / 11 |
| Internet no build | Baixar CS:S, SourceMod e Urban Terror | — |

**Recursos recomendados:** ~12 GB livres em disco (imagens + jogos), 4 GB de RAM, 2 vCPUs.

**Portas a liberar no firewall/roteador** (para jogar de fora da sua rede): `27015` (TCP+UDP), `27960` (TCP+UDP) e `8085` (TCP).

---

## 🐧 Instalação no Linux

Testado em Ubuntu 20.04 / 22.04 e Debian 11 / 12.

### 1. Instale o Docker e o Git

```bash
# Git
sudo apt update && sudo apt install -y git curl

# Docker Engine + Compose plugin (script oficial)
curl -fsSL https://get.docker.com | sudo sh

# Permite usar docker sem sudo (faça logout/login depois)
sudo usermod -aG docker $USER
```

Confira:

```bash
docker --version
docker compose version
```

> Outras distribuições: veja o guia oficial em <https://docs.docker.com/engine/install/>.

### 2. Baixe o projeto

```bash
git clone https://github.com/lucashorn/gaming-stack.git gaming-stack
cd gaming-stack
```

### 3. Prepare as pastas e o `.env`

```bash
./init.sh
```

O script cria os arquivos de dados vazios que o Compose monta como volume (se eles não existissem, o Docker criaria *pastas* no lugar) e copia `.env.example` para `.env`.

### 4. Configure (senha RCON e IP) — veja [Configuração](#%EF%B8%8F-configuração)

### 5. Construa e suba

```bash
./manage.sh build    # 10-20 min na primeira vez: baixa ~3 GB
./manage.sh start
```

### 6. Acesse

- Painel: **http://localhost:8085**
- CS:S: conecte em `SEU_IP:27015` · Urban Terror: `SEU_IP:27960`

---

## 🪟 Instalação no Windows

> ⚠️ Os servidores rodam em containers **Linux**. No Windows isso significa Docker Desktop com WSL 2. O caminho Windows foi montado seguindo a documentação do Docker Desktop, mas **ainda não foi testado em uma máquina Windows real** — se algo falhar, abra uma issue.

### 1. Instale os pré-requisitos

1. **WSL 2** — abra o PowerShell como administrador e rode:
   ```powershell
   wsl --install
   ```
   Reinicie o computador quando solicitado.
2. **Docker Desktop** — baixe em <https://www.docker.com/products/docker-desktop/>, instale com a opção *Use WSL 2 based engine* marcada e abra o programa uma vez até aparecer "Engine running".
3. **Git para Windows** — <https://git-scm.com/download/win> (ou `winget install Git.Git`).

Confira no PowerShell:

```powershell
docker --version
docker compose version   # precisa ser 2.24 ou maior
git --version
```

### 2. Baixe o projeto

```powershell
git clone https://github.com/lucashorn/gaming-stack.git gaming-stack
cd gaming-stack
```

> O repositório tem um `.gitattributes` que força finais de linha LF nos scripts, para não quebrar os containers.

### 3. Prepare as pastas e o `.env`

```powershell
powershell -ExecutionPolicy Bypass -File .\init.ps1
```

### 4. Configure (senha RCON e IP) — veja [Configuração](#%EF%B8%8F-configuração)

### 5. Construa e suba

No Docker Desktop não existe `network_mode: host` de verdade, por isso há um arquivo de override que publica as portas do CS:S:

```powershell
docker compose -f docker-compose.yml -f docker-compose.desktop.yml build
docker compose -f docker-compose.yml -f docker-compose.desktop.yml up -d
```

Dica: para não digitar os dois `-f` sempre, defina a variável de ambiente
`$env:COMPOSE_FILE = "docker-compose.yml;docker-compose.desktop.yml"` na sessão.

### 6. Acesse

- Painel: **http://localhost:8085**
- CS:S: `IP_DO_PC:27015` · Urban Terror: `IP_DO_PC:27960`
- Libere as portas no **Firewall do Windows** (Entrada: UDP/TCP 27015 e 27960, TCP 8085).

> Alternativa mais fiel ao Linux: instale uma distro Ubuntu no WSL 2 e siga o [guia Linux](#-instalação-no-linux) dentro dela.

---

## ⚙️ Configuração

Faça isso **antes** do primeiro `start`.

### 1. Senha RCON (obrigatório)

O painel controla os servidores por RCON. A senha padrão é `changeme` — **troque por uma senha sua nos 3 lugares**:

| Arquivo | Linha |
|---|---|
| `.env` | `RCON_PASSWORD=...` |
| `data/css/cstrike/cfg/server.cfg` | `rcon_password "..."` |
| `data/urt/q3ut4/server.cfg` | `set rconpassword "..."` |

Também troque `rcon_password` em `data/css/cstrike/cfg/warmod/server_info.cfg`.

Defina também `ADMIN_PASSWORD` no `.env`: é a senha das ações administrativas do painel (resetar votação, iniciar servidor).

### 2. IP do FastDL (obrigatório para mapas customizados)

Em `data/css/cstrike/cfg/server.cfg`:

```
sv_downloadurl "http://SEU_IP:8085/cstrike/"
```

Troque `SEU_IP` pelo IP da máquina que roda o Docker (ex.: `192.168.0.10`, ou o IP público/domínio).

### 3. Opcional

| O quê | Onde |
|---|---|
| Nome do servidor CS:S | `hostname` em `data/css/cstrike/cfg/server.cfg` |
| Nome/regras do Urban Terror | `data/urt/q3ut4/server.cfg` |
| Mapa inicial e max. jogadores do CS:S | `CSS_MAP` / `CSS_MAXPLAYERS` no `.env` |
| Rotação de mapas | `data/css/cstrike/mapcycle.txt`, `data/urt/q3ut4/mapcycle.txt` |
| Regras WarMod (MR5, MR12…) | `data/css/cstrike/cfg/warmod/` |
| Admins do SourceMod | `data/css/cstrike/addons/sourcemod/configs/admins_simple.ini` (criado no 1º boot) |

---

## 🕹️ Uso do dia a dia

**Linux / WSL**

```bash
./manage.sh start         # sobe tudo
./manage.sh stop          # para tudo
./manage.sh restart       # reinicia
./manage.sh status        # status dos containers
./manage.sh logs          # logs ao vivo (logs-css | logs-urt | logs-web)
./manage.sh rebuild       # reconstrói imagens e sobe (após atualizar o código)
./manage.sh css-map de_inferno   # troca o mapa do CS:S (reinicia o servidor)
./manage.sh shell-css     # shell dentro do container (shell-urt | shell-web)
```

**Windows (PowerShell)** — equivalentes diretos:

```powershell
docker compose -f docker-compose.yml -f docker-compose.desktop.yml up -d      # start
docker compose -f docker-compose.yml -f docker-compose.desktop.yml down       # stop
docker compose ps
docker compose logs -f css-server
docker compose -f docker-compose.yml -f docker-compose.desktop.yml up -d --build   # rebuild
```

**Atualizar o projeto:**

```bash
git pull
./manage.sh rebuild
```

**Atualizar o CS:S** (quando a Valve lançar patch): adicione `UPDATE_ON_START=1` em `environment` do serviço `css-server` (atualiza via SteamCMD a cada start) ou reconstrua sem cache: `docker compose build --no-cache css-server`.

---

## 🗺️ Mapas customizados (FastDL)

Os mapas comunitários usados no servidor já vêm no repositório, em `web-panel/app/cstrike/maps/` (de_mirage, de_cache, versões `_cc`, de_cbble_go, fy_pool_day, de_dust2_onlya…). Como o GitHub limita arquivos a 100 MB, eles ficam como **`.bsp.bz2`**; o painel descompacta no primeiro start (leva alguns minutos e ~1 GB de disco).

Como funciona:

1. No start, o painel descompacta os `.bsp.bz2` e copia os `.bsp`/`.nav`/`.txt` para um volume compartilhado, de onde o CS:S os carrega.
2. Ele serve a pasta por HTTP em `http://SEU_IP:8085/cstrike/` (FastDL). Os jogadores baixam o `.bz2` automaticamente, que é bem menor.

**Adicionar um mapa seu:** coloque o `.bsp` (e `.nav`, se houver) em `web-panel/app/cstrike/maps/`, rode `./manage.sh rebuild` e inclua o nome em `data/css/cstrike/mapcycle.txt`. Para versionar no git, comprima antes (`bzip2 -k meu_mapa.bsp`) — o `.gitignore` ignora os `.bsp` crus.

> Os mapas oficiais do CS:S (`de_dust2`, `de_inferno`…) já vêm com o servidor. Os mapas customizados pertencem aos seus respectivos autores; verifique as licenças de cada um antes de redistribuir.

## 🔌 Plugins opcionais (GunGame / CSSDM)

As configurações de **GunGame** (`data/css/cstrike/cfg/gungame/`) e **CSSDM** (`data/css/cstrike/cfg/cssdm/`) estão no repositório, mas os plugins em si são de terceiros e **não** são instalados automaticamente. Se quiser usar os modos GunGame/Deathmatch, baixe os plugins nos fóruns da [AlliedModders](https://forums.alliedmods.net/) e coloque os `.smx`/extensões em `data/css/cstrike/addons/sourcemod/{plugins,extensions}/` (e `gamedata`/`translations` correspondentes). O plugin `mapmode_switch` ajusta o WarMod automaticamente quando o mapa termina em `_gg` ou `_dm`.

---

## 🗂️ Estrutura do projeto

```
gaming-stack/
├── docker-compose.yml          # Stack principal (Linux)
├── docker-compose.desktop.yml  # Override p/ Docker Desktop (Windows/macOS)
├── manage.sh                   # Comandos de gerenciamento (Linux/WSL)
├── init.sh / init.ps1          # Prepara pastas e arquivos de dados
├── .env.example                # Variáveis (senha RCON, mapa inicial…)
├── css-server/
│   ├── Dockerfile              # SteamCMD + Metamod + SourceMod + compila plugins
│   ├── entrypoint.sh
│   └── plugins/                # Fontes dos plugins SourceMod próprios
├── urbanterror/
│   ├── Dockerfile              # Baixa o Urban Terror do CDN oficial
│   └── entrypoint.sh
├── web-panel/
│   ├── Dockerfile
│   └── app/                    # Painel: server.py, core/, cs/, urban/, js/, templates/
└── data/                       # Configs editáveis (montadas como volume)
    ├── css/cstrike/cfg/        # server.cfg, warmod/, sourcemod/, gungame/, cssdm/
    ├── urt/q3ut4/              # server.cfg, mapcycle.txt
    └── web/                    # Bancos e estatísticas (gerados em runtime)
```

## 🩺 Solução de problemas

| Sintoma | Solução |
|---|---|
| `permission denied` ao usar docker (Linux) | `sudo usermod -aG docker $USER` e faça logout/login |
| Docker criou *pastas* no lugar de `urban.db`, `votes.json`… | Rode `docker compose down`, apague essas pastas em `data/web/` e rode `./init.sh` de novo |
| Build do CS:S falha no SteamCMD | Tente de novo (`./manage.sh build`); os servidores da Steam às vezes oscilam |
| Jogadores não baixam os mapas | Confira `sv_downloadurl` e se a porta `8085` está liberada |
| Painel não consegue reiniciar servidores | O container precisa do `/var/run/docker.sock` (já configurado no compose) |
| CS:S não aparece na busca da LAN (Windows) | Esperado no modo Docker Desktop; conecte direto por IP |
| `docker compose` não entende `!reset` | Atualize o Docker Compose para 2.24+ |
| Scripts `.sh` com `^M` / `bad interpreter` | Final de linha CRLF; rode `git config core.autocrlf false` e clone de novo |

---

> Counter-Strike: Source © Valve Corporation. Urban Terror © FrozenSand. SourceMod e Metamod:Source © AlliedModders. Este projeto não é afiliado nem endossado por nenhum deles.
