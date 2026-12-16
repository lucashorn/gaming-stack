# ============================================================
# Dockerfile - CS:S Server
# Base: Ubuntu 22.04 com suporte 32-bit para srcds_linux
# ============================================================

FROM ubuntu:22.04

ENV DEBIAN_FRONTEND=noninteractive

# Instala dependências 32-bit necessárias pro srcds
RUN dpkg --add-architecture i386 && \
    apt-get update && \
    apt-get install -y \
        lib32gcc-s1 \
        lib32stdc++6 \
        libc6:i386 \
        libncurses5:i386 \
        libstdc++6:i386 \
        curl \
        wget \
        ca-certificates \
        tar \
        gzip \
    && apt-get clean && rm -rf /var/lib/apt/lists/*

# Cria usuário não-root para rodar o servidor
RUN useradd -m -s /bin/bash steam

# Instala SteamCMD
RUN mkdir -p /home/steam/steamcmd && \
    cd /home/steam/steamcmd && \
    wget -q https://steamcdn-a.akamaihd.net/client/installer/steamcmd_linux.tar.gz && \
    tar -xzf steamcmd_linux.tar.gz && \
    rm steamcmd_linux.tar.gz && \
    chown -R steam:steam /home/steam/steamcmd

USER steam
WORKDIR /home/steam

# Baixa e instala o CS:S Dedicated Server via SteamCMD (AppID 232330)
RUN /home/steam/steamcmd/steamcmd.sh \
    +force_install_dir /home/steam/css \
    +login anonymous \
    +app_update 232330 validate \
    +quit

WORKDIR /home/steam/css

# ------------------------------------------------------------
# Metamod:Source + SourceMod (baixados dos servidores oficiais da
# AlliedModders) + compilação dos plugins próprios em ./plugins
# ------------------------------------------------------------
ARG SM_BRANCH=1.12
RUN set -e; \
    cd /home/steam/css/cstrike; \
    MM="$(curl -fsSL https://mms.alliedmods.net/mmsdrop/${SM_BRANCH}/mmsource-latest-linux)"; \
    SM="$(curl -fsSL https://sm.alliedmods.net/smdrop/${SM_BRANCH}/sourcemod-latest-linux)"; \
    curl -fsSL "https://mms.alliedmods.net/mmsdrop/${SM_BRANCH}/${MM}" | tar xz; \
    curl -fsSL "https://sm.alliedmods.net/smdrop/${SM_BRANCH}/${SM}" | tar xz; \
    # Os snapshots do SourceMod demoram a receber o gamedata dos updates do CS:S; um \
    # game.css.txt velho derruba o servidor (CS_SetTeamScore/WarMod). Sobrescreve com o \
    # da branch principal (mantém o do snapshot se o download falhar). \
    GD=addons/sourcemod/gamedata/sm-cstrike.games/game.css.txt; \
    if curl -fsSL "https://raw.githubusercontent.com/alliedmodders/sourcemod/master/gamedata/sm-cstrike.games/game.css.txt" -o /tmp/game.css.txt \
       && grep -q CTTeamScoreOffset /tmp/game.css.txt; then cp /tmp/game.css.txt "$GD"; \
    else echo "AVISO: gamedata do cstrike não atualizado"; fi; \
    rm -f /tmp/game.css.txt; \
    cd addons/sourcemod/plugins; \
    for p in mapchooser randomcycle rockthevote; do \
        cp disabled/$p.smx . ; \
    done

# ------------------------------------------------------------
# Modos GunGame (_gg) e Deathmatch (_dm), baixados das fontes dos autores:
#  - CSSDM: release oficial da AlliedModders (GPL v2), build para o SourceMod acima
#  - GunGame:SM: repositório do autor (altexdim), fixado em um commit; usa os
#    .smx publicados por ele no próprio repositório
# ------------------------------------------------------------
# CSSDM_TAG=latest usa a release mais recente (o FFA do CSSDM altera bytes do jogo e
# o gamedata precisa acompanhar cada update do CS:S; uma versão velha derruba o
# servidor com segfault). Se a API do GitHub falhar, cai no valor de CSSDM_FALLBACK.
ARG CSSDM_TAG=latest
ARG CSSDM_FALLBACK=v2.1.6-git328
ARG GUNGAME_COMMIT=f631f436037b3cb1d85af684441dfc66c4614a82
RUN set -e; \
    cd /home/steam/css/cstrike; \
    TAG="$CSSDM_TAG"; \
    if [ "$TAG" = "latest" ]; then \
        TAG="$(curl -fsSL https://api.github.com/repos/alliedmodders/cssdm/releases/latest | sed -n 's/.*"tag_name": *"\([^"]*\)".*/\1/p' | head -n1)" || true; \
        [ -n "$TAG" ] || TAG="$CSSDM_FALLBACK"; \
    fi; \
    echo "[build] CSSDM $TAG"; \
    curl -fsSL "https://github.com/alliedmodders/cssdm/releases/download/${TAG}/cssdm-${TAG#v}-sm${SM_BRANCH}-linux.tar.gz" | tar xz; \
    mkdir -p /tmp/gungame; \
    curl -fsSL "https://codeload.github.com/altexdim/sourcemod-plugin-gungame/tar.gz/${GUNGAME_COMMIT}" | tar xz -C /tmp/gungame --strip-components=1; \
    cp /tmp/gungame/addons/sourcemod/plugins/gungame*.smx addons/sourcemod/plugins/; \
    cp /tmp/gungame/addons/sourcemod/translations/*.txt addons/sourcemod/translations/; \
    rm -rf /tmp/gungame

COPY --chown=steam:steam plugins/ /tmp/plugins/
RUN set -e; \
    SCR=/home/steam/css/cstrike/addons/sourcemod/scripting; \
    mkdir -p /home/steam/custom/plugins /home/steam/custom/translations /home/steam/custom/configs; \
    cd /tmp/plugins; \
    for f in *.sp; do \
        $SCR/spcomp -i$SCR/include -i/tmp/plugins "$f" -o/home/steam/custom/plugins/${f%.sp}.smx; \
    done; \
    cp translations/* /home/steam/custom/translations/; \
    cp configs/* /home/steam/custom/configs/; \
    rm -rf /tmp/plugins

# Snapshot das pastas que o docker-compose monta por cima (cfg/ e addons/).
# O entrypoint usa isso para popular volumes vazios no primeiro boot.
RUN mkdir -p /home/steam/seed && \
    cp -a /home/steam/css/cstrike/addons /home/steam/seed/addons && \
    cp -a /home/steam/css/cstrike/cfg /home/steam/seed/cfg

# Expõe porta do jogo
EXPOSE 27015/tcp
EXPOSE 27015/udp

# Script de entrada
COPY entrypoint.sh /entrypoint.sh
USER root
RUN chmod +x /entrypoint.sh
USER steam

ENTRYPOINT ["/entrypoint.sh"]
