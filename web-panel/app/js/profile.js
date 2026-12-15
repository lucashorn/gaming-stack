// ─── Profile & Comparison Module ──────────────────────────────────────────────

let activeProfileData = null;
let currentProfilePeriod = "all";

const CS_ACH_TRANSLATIONS = {
    "win_bomb_plant": { name: "Alguém Plantou a Bomba", desc: "Vence uma rodada plantando a bomba", target: 1 },
    "kill_enemy_low": { name: "Papa-defuntos", desc: "Mata 25 inimigos", target: 25 },
    "kill_enemy_med": { name: "Coveiro", desc: "Mata 500 inimigos", target: 500 },
    "kill_enemy_high": { name: "Mercenário", desc: "Mata 10.000 inimigos", target: 10000 },
    "win_bomb_defuse": { name: "Ritual do Primeiro Desarmamento", desc: "Vence uma rodada desarmando a bomba", target: 1 },
    "win_rounds_low": { name: "Nova Ordem de Noobs", desc: "Vence 10 rodadas", target: 10 },
    "win_rounds_med": { name: "Ordem de Profissionais", desc: "Vence 200 rodadas", target: 200 },
    "win_rounds_high": { name: "Dominação Global", desc: "Vence 5.000 rodadas", target: 5000 },
    "kill_enemy_blind": { name: "Fúria Cega", desc: "Mata um inimigo enquanto estiver cego por uma flashbang", target: 1 },
    "kill_enemy_low_hp": { name: "Três do Modo Difícil", desc: "Mata um inimigo estando com apenas 1 de vida", target: 1 },
    "kill_enemy_airborne": { name: "Tiro no Ar", desc: "Mata um inimigo enquanto estiver no ar", target: 1 },
    "kill_enemy_grenade": { name: "Enterro Prematuro", desc: "Mata um inimigo com uma granada após você ter morrido", target: 1 },
    "kill_enemies_grenade": { name: "Dano em Lote", desc: "Mata múltiplos inimigos com uma única granada", target: 1 },
    "kill_two_with_one_shot": { name: "Economia de Munição", desc: "Mata dois inimigos com um único tiro", target: 1 },
    "earn_money_low": { name: "Bônus de Guerra", desc: "Ganha um total de $50.000", target: 50000 },
    "earn_money_med": { name: "Espólios de Guerra", desc: "Ganha um total de $2.500.000", target: 250000 },
    "earn_money_high": { name: "Dinheiro de Sangue", desc: "Ganha um total de $50.000.000", target: 50000000 },
    "win_map_cs_office": { name: "Festa no Escritório", desc: "Vence 100 rodadas no cs_office", target: 100 },
    "win_map_de_dust2": { name: "Veterano da Dust2", desc: "Vence 100 rodadas no de_dust2", target: 100 },
    "win_map_de_inferno": { name: "Veterano da Inferno", desc: "Vence 100 rodadas no de_inferno", target: 100 },
    "win_map_de_nuke": { name: "Veterano da Nuke", desc: "Vence 100 rodadas no de_nuke", target: 100 },
    "win_map_de_cbble": { name: "Veterano da Cobble", desc: "Vence 100 rodadas no de_cbble", target: 100 },
    "win_map_de_aztec": { name: "Veterano da Aztec", desc: "Vence 100 rodadas no de_aztec", target: 100 }
};

function getCsAchievementDetails(key, name, desc, unlocked, kills, totalHits) {
    let ptName = name;
    let ptDesc = desc;
    let target = 0;
    let current = 0;
    
    const trans = CS_ACH_TRANSLATIONS[key];
    if (trans) {
        ptName = trans.name;
        ptDesc = trans.desc;
        target = trans.target;
    } else {
        ptDesc = desc
            .replace(/Kill (\d+)/g, "Matar $1")
            .replace(/Win (\d+)/g, "Vencer $1")
            .replace(/Kill an enemy/g, "Matar um inimigo")
            .replace(/Win a round/g, "Vencer uma rodada")
            .replace(/enemies/g, "inimigos")
            .replace(/rounds/g, "rodadas")
            .replace(/with a/g, "com uma")
            .replace(/defusing a bomb/g, "desarmando a bomba")
            .replace(/planting a bomb/g, "plantando a bomba");
            
        const numMatch = desc.match(/(\d[\d,]*)/);
        if (numMatch) {
            target = parseInt(numMatch[1].replace(/,/g, ""));
        }
    }
    
    if (unlocked) {
        current = target || 1;
    } else {
        const lowerDesc = desc.toLowerCase();
        if (lowerDesc.includes("kill") || lowerDesc.includes("matar")) {
            current = kills;
        } else if (lowerDesc.includes("damage") || lowerDesc.includes("hit") || lowerDesc.includes("dano")) {
            current = totalHits;
        } else {
            current = 0;
        }
    }
    
    const statusText = unlocked ? "Desbloqueado" : "Bloqueado";
    let tooltip = `${ptName} - ${statusText}\n${ptDesc}`;
    
    if (target > 0) {
        const pct = Math.min(100, Math.round((current / target) * 100));
        const filled = Math.round(pct / 10);
        const empty = 10 - filled;
        const bar = "█".repeat(filled) + "░".repeat(empty);
        tooltip += `\n\nProgresso: ${current} / ${target}\n${bar} ${pct}%`;
    }
    
    return { name: ptName, desc: ptDesc, tooltip };
}


function resetComparisonMode() {
    const selectorContainer = document.getElementById("compareSelectorContainer");
    const compareBtn = document.getElementById("profileCompareBtn");
    const compareMeBtn = document.getElementById("profileCompareMeBtn");
    const closeBtn = document.getElementById("closeCompareBtn");
    const compLayout = document.getElementById("profileComparisonLayout");
    const normalLayout = document.querySelector(".profile-body-layout");
    
    if (selectorContainer) selectorContainer.style.display = "none";
    if (compareBtn) {
        compareBtn.style.display = "inline-flex";
        compareBtn.disabled = false;
    }
    if (compareMeBtn) {
        const auth = JSON.parse(localStorage.getItem("urban_auth") || "null");
        const currentProfileName = activeProfileData ? activeProfileData.player : "";
        const isCs = typeof window.GAME_MODE !== 'undefined' && window.GAME_MODE === 'cs';
        const myIdentifier = auth ? ((isCs ? auth.cs_player_name : auth.player_name) || auth.username) : null;
        if (myIdentifier && myIdentifier !== currentProfileName) {
            compareMeBtn.style.display = "inline-flex";
        } else {
            compareMeBtn.style.display = "none";
        }
    }
    if (closeBtn) closeBtn.style.display = "none";
    if (compLayout) {
        compLayout.style.display = "none";
        compLayout.innerHTML = "";
    }
    if (normalLayout) normalLayout.style.display = "flex";
    
    const selectEl = document.getElementById("comparePlayerSelect");
    if (selectEl) {
        if ($(selectEl).hasClass("select2-hidden-accessible")) {
            $(selectEl).val(null).trigger("change");
        } else {
            selectEl.value = "";
        }
    }
}

function colorMiniHeatmap(container, hitLocations) {
    if (!container) return;
    if (!hitLocations) {
        container.querySelectorAll(`[data-zone]`).forEach(el => {
            el.querySelectorAll("path").forEach(p => p.setAttribute("fill", "transparent"));
            el.style.opacity = "0";
        });
        return;
    }
    const baseColor = "#ff3b30";
    const maxPct = Math.max(...Object.keys(ZONE_META).map(z => (hitLocations[z] || { pct: 0 }).pct || 0));
    
    Object.entries(ZONE_META).forEach(([zone, meta]) => {
        const info = hitLocations[zone] || { count: 0, pct: 0 };
        const pct = info.pct || 0;
        const t = maxPct > 0 ? pct / maxPct : 0;
        const opacity = pct > 0 ? (0.2 + 0.65 * t) : 0;
        
        const zoneEls = container.querySelectorAll(`[data-zone="${zone}"]`);
        zoneEls.forEach(zoneEl => {
            zoneEl.querySelectorAll("path").forEach(p => {
                p.setAttribute("fill", baseColor);
                p.setAttribute("pointer-events", "all");
            });
            zoneEl.style.opacity = opacity.toString();
        });
    });
}

function getStatRowHtml(label, valA, valB, higherIsBetter = true) {
    let winnerClassA = "";
    let winnerClassB = "";
    
    let numA = parseFloat(valA);
    let numB = parseFloat(valB);
    
    if (isNaN(numA)) numA = 0;
    if (isNaN(numB)) numB = 0;
    
    if (label === "Tempo de Reação") {
        if (numA === 0 && numB > 0) {
            winnerClassB = "winner";
        } else if (numB === 0 && numA > 0) {
            winnerClassA = "winner";
        } else if (numA > 0 && numB > 0 && numA !== numB) {
            if (numA < numB) winnerClassA = "winner";
            else winnerClassB = "winner";
        }
    } else {
        if (numA !== numB) {
            if (higherIsBetter) {
                if (numA > numB) winnerClassA = "winner";
                else winnerClassB = "winner";
            } else {
                if (numA < numB) winnerClassA = "winner";
                else winnerClassB = "winner";
            }
        }
    }
    
    return `
    <div class="comp-stat-row">
        <span class="comp-stat-val val-a ${winnerClassA}">${valA}</span>
        <span class="comp-stat-label">${label}</span>
        <span class="comp-stat-val val-b ${winnerClassB}">${valB}</span>
    </div>
    `;
}

function getRarityClass(ach) {
    if (!ach.unlocked) return "locked";
    const pct = ach.percent;
    if (pct < 5) return "legendary";
    if (pct < 20) return "epic";
    if (pct < 50) return "rare";
    return "common";
}

function renderComparison(playerA, playerB) {
    const avatarHtmlA = playerA.avatar 
        ? `<img src="${playerA.avatar}" class="comp-avatar">` 
        : `<div class="comp-avatar" style="display:flex;align-items:center;justify-content:center;color:#ff3333;"><i class="fas fa-user-circle" style="font-size:2.8em;"></i></div>`;
        
    const avatarHtmlB = playerB.avatar 
        ? `<img src="${playerB.avatar}" class="comp-avatar">` 
        : `<div class="comp-avatar" style="display:flex;align-items:center;justify-content:center;color:#00ffff;"><i class="fas fa-user-circle" style="font-size:2.8em;"></i></div>`;
        
    const bannerHtml = `
    <div class="comparison-versus-banner">
        <div class="comp-player-card player-a">
            ${avatarHtmlA}
            <h3 class="comp-player-name">${playerA.player}</h3>
        </div>
        <div class="comp-vs-badge">VS</div>
        <div class="comp-player-card player-b">
            ${avatarHtmlB}
            <h3 class="comp-player-name">${playerB.player}</h3>
        </div>
    </div>
    `;
    
    const bestWeaponA = playerA.topWeapon || "N/A";
    const bestWeaponB = playerB.topWeapon || "N/A";
    const bestMapA = playerA.bestMap || "Nenhum";
    const bestMapB = playerB.bestMap || "Nenhum";

    const bestWeaponRow = `
    <div class="comp-stat-row">
        <span class="comp-stat-val val-a">${bestWeaponA}</span>
        <span class="comp-stat-label">Melhor Arma</span>
        <span class="comp-stat-val val-b">${bestWeaponB}</span>
    </div>
    `;
    const bestMapRow = `
    <div class="comp-stat-row">
        <span class="comp-stat-val val-a">${formatMapName(bestMapA)}</span>
        <span class="comp-stat-label">Melhor Mapa</span>
        <span class="comp-stat-val val-b">${formatMapName(bestMapB)}</span>
    </div>
    `;

    const statsHtml = `
    <div class="comparison-section">
        <h4 class="comparison-section-title"><i class="fas fa-chart-bar"></i> Duelo de Estatísticas</h4>
        <div class="comparison-stats-box">
            ${getStatRowHtml("Kills", playerA.kills, playerB.kills, true)}
            ${getStatRowHtml("Mortes", playerA.deaths, playerB.deaths, false)}
            ${getStatRowHtml("K/D Ratio", playerA.kd !== undefined ? playerA.kd : "0.00", playerB.kd !== undefined ? playerB.kd : "0.00", true)}
            ${getStatRowHtml("Kills/min", playerA.killsPerMin !== undefined ? playerA.killsPerMin : "0.00", playerB.killsPerMin !== undefined ? playerB.killsPerMin : "0.00", true)}
            ${getStatRowHtml("Maior Seq.", playerA.maxStreak || 0, playerB.maxStreak || 0, true)}
            ${getStatRowHtml("Headshot %", playerA.hsPercent !== undefined ? playerA.hsPercent : 0.0, playerB.hsPercent !== undefined ? playerB.hsPercent : 0.0, true)}
            ${bestWeaponRow}
            ${bestMapRow}
        </div>
    </div>
    `;

    const minigamesHtml = `
    <div class="comparison-section">
        <h4 class="comparison-section-title"><i class="fas fa-gamepad"></i> Duelo de Minigames</h4>
        <div class="comparison-stats-box">
            ${getStatRowHtml("Treino de Mira", `${playerA.aimHighscore || 0} pts`, `${playerB.aimHighscore || 0} pts`, true)}
            ${getStatRowHtml("Tempo de Reação", playerA.reactionHighscore ? `${playerA.reactionHighscore} ms` : "Sem recorde", playerB.reactionHighscore ? `${playerB.reactionHighscore} ms` : "Sem recorde", false)}
            ${getStatRowHtml("Controle de Recuo", `${playerA.sprayHighscore || 0}%`, `${playerB.sprayHighscore || 0}%`, true)}
            ${getStatRowHtml("Amigo ou Inimigo", `${playerA.fofHighscore || 0} pts`, `${playerB.fofHighscore || 0} pts`, true)}
            ${getStatRowHtml("Trajetória de Granada", `${playerA.grenadeHighscore || 0} pts`, `${playerB.grenadeHighscore || 0} pts`, true)}
        </div>
    </div>
    `;
    
    const baseSvg = document.querySelector(".body-heatmap-inner").innerHTML;
    
    const makeSvgUnique = (svgText, suffix) => {
        return svgText
            .replace(/id=(?:["'])?clip/gi, `id="clip_${suffix}_`)
            .replace(/id=(?:["'])?heatmap-/gi, `id="heatmap-${suffix}-`)
            .replace(/url\((?:&quot;|\\?["'])?#clip/gi, match => match.replace('#clip', `#clip_${suffix}_`));
    };
    
    const svgHtmlA = makeSvgUnique(baseSvg, "comp_a");
    const svgHtmlB = makeSvgUnique(baseSvg, "comp_b");
    
    const precisionRowsHtml = Object.entries(ZONE_META).map(([zone, meta]) => {
        const pctA = playerA.hitLocations && playerA.hitLocations[zone] ? playerA.hitLocations[zone].pct : 0.0;
        const pctB = playerB.hitLocations && playerB.hitLocations[zone] ? playerB.hitLocations[zone].pct : 0.0;
        
        let winnerClassA = "";
        let winnerClassB = "";
        if (pctA !== pctB) {
            if (pctA > pctB) winnerClassA = "winner";
            else winnerClassB = "winner";
        }
        
        return `
        <div class="comp-precision-row">
            <span class="comp-precision-val val-a ${winnerClassA}">${pctA.toFixed(1)}%</span>
            <span class="comp-precision-label">${meta.label}</span>
            <span class="comp-precision-val val-b ${winnerClassB}">${pctB.toFixed(1)}%</span>
        </div>
        `;
    }).join("");
    
    const heatmapsHtml = `
    <div class="comparison-section">
        <h4 class="comparison-section-title"><i class="fas fa-crosshairs"></i> Duelo de Precisão</h4>
        <div class="comparison-heatmaps-container">
            <div class="comp-heatmap-wrapper player-a">
                <span class="comp-heatmap-title">${playerA.player}</span>
                <div id="compHeatmapA" class="comp-heatmap-svg-container">
                    ${svgHtmlA}
                </div>
            </div>
            <div class="comp-heatmap-wrapper player-b">
                <span class="comp-heatmap-title">${playerB.player}</span>
                <div id="compHeatmapB" class="comp-heatmap-svg-container">
                    ${svgHtmlB}
                </div>
            </div>
        </div>
        <div class="comp-precision-table">
            <div class="comp-precision-row header">
                <span class="comp-precision-val val-a">${playerA.player}</span>
                <span class="comp-precision-label">Zona de Impacto</span>
                <span class="comp-precision-val val-b">${playerB.player}</span>
            </div>
            ${precisionRowsHtml}
        </div>
    </div>
    `;
    
    let achievementsRowsHtml = "";
    const isCs = typeof window.GAME_MODE !== 'undefined' && window.GAME_MODE === 'cs';
    if (isCs) {
        const achKeys = Object.keys(playerA.achievements || playerB.achievements || {});
        if (achKeys.length > 0) {
            achKeys.forEach(key => {
                const achA = (playerA.achievements && playerA.achievements[key]) || { unlocked: false, name: key, description: "", icon: "", icon_gray: "" };
                const achB = (playerB.achievements && playerB.achievements[key]) || { unlocked: false, name: key, description: "", icon: "", icon_gray: "" };
                
                const name = achA.name || achB.name || key;
                const description = achA.description || achB.description || "";
                const icon = achA.icon || achB.icon;
                const icon_gray = achA.icon_gray || achB.icon_gray || icon;

                const iconSrcA = achA.unlocked ? icon : icon_gray;
                const iconSrcB = achB.unlocked ? icon : icon_gray;
                
                const classA = achA.unlocked ? "unlocked" : "locked";
                const classB = achB.unlocked ? "unlocked" : "locked";
                
                const statusTextA = achA.unlocked ? "Desbloqueado" : "Bloqueado";
                const statusTextB = achB.unlocked ? "Desbloqueado" : "Bloqueado";
                
                let diffHtmlA = "";
                let diffHtmlB = "";
                if (achA.unlocked && !achB.unlocked) {
                    diffHtmlA = `<span class="comp-ach-diff ahead-a">À Frente</span>`;
                } else if (!achA.unlocked && achB.unlocked) {
                    diffHtmlB = `<span class="comp-ach-diff ahead-b">À Frente</span>`;
                }

                achievementsRowsHtml += `
                <div class="comp-ach-row cs-comp-row">
                    <div class="comp-ach-player-side side-a">
                        <div class="comp-ach-status">
                            ${diffHtmlA}
                            <img src="${iconSrcA}" class="comp-ach-steam-icon ${classA}" style="width:32px;height:32px;border-radius:4px;${!achA.unlocked ? 'filter:grayscale(100%);opacity:0.4;' : ''}">
                            <span class="comp-ach-val-text">${statusTextA}</span>
                        </div>
                    </div>
                    
                    <div class="comp-ach-center">
                        <div class="comp-ach-header" style="justify-content: center; gap: 8px;">
                            <span class="comp-ach-name" style="font-weight: 600;">${name}</span>
                        </div>
                        <span class="comp-ach-desc" style="display: block; text-align: center; font-size: 0.85em; color: #8b949e; margin-top: 4px;">${description}</span>
                    </div>
                    
                    <div class="comp-ach-player-side side-b">
                        <div class="comp-ach-status">
                            ${diffHtmlB}
                            <img src="${iconSrcB}" class="comp-ach-steam-icon ${classB}" style="width:32px;height:32px;border-radius:4px;${!achB.unlocked ? 'filter:grayscale(100%);opacity:0.4;' : ''}">
                            <span class="comp-ach-val-text">${statusTextB}</span>
                        </div>
                    </div>
                </div>
                `;
            });
        } else {
            achievementsRowsHtml = `
            <div style="text-align: center; color: #8b949e; padding: 20px; font-size: 0.9em; background: rgba(255,255,255,0.02); border-radius: 8px; border: 1px dashed #30363d; width: 100%;">
                Nenhum dos jogadores possui conquistas públicas da Steam vinculadas.
            </div>
            `;
        }
    } else {
        Object.keys(ACHIEVEMENTS_METADATA).forEach(id => {
            const meta = ACHIEVEMENTS_METADATA[id];
            const achA = playerA.achievements[id] || { unlocked: false, level: 0, roman: "", current: 0, target: 100, percent: 0.0 };
            const achB = playerB.achievements[id] || { unlocked: false, level: 0, roman: "", current: 0, target: 100, percent: 0.0 };
            
            const rarityClassA = getRarityClass(achA);
            const rarityClassB = getRarityClass(achB);
            
            const lvlTextA = achA.unlocked ? achA.roman : "-";
            const lvlTextB = achB.unlocked ? achB.roman : "-";
            
            const progressPctA = achA.target > 0 ? Math.min(100, Math.round((achA.current / achA.target) * 100)) : 0;
            const progressPctB = achB.target > 0 ? Math.min(100, Math.round((achB.current / achB.target) * 100)) : 0;
            
            let diffHtmlA = "";
            let diffHtmlB = "";
            
            if (achA.level > achB.level) {
                diffHtmlA = `<span class="comp-ach-diff ahead-a">+${achA.level - achB.level} Nív</span>`;
            } else if (achB.level > achA.level) {
                diffHtmlB = `<span class="comp-ach-diff ahead-b">+${achB.level - achA.level} Nív</span>`;
            } else {
                if (achA.unlocked && !achB.unlocked) {
                    diffHtmlA = `<span class="comp-ach-diff ahead-a">Liberado</span>`;
                } else if (!achA.unlocked && achB.unlocked) {
                    diffHtmlB = `<span class="comp-ach-diff ahead-b">Liberado</span>`;
                }
            }
            
            achievementsRowsHtml += `
            <div class="comp-ach-row">
                <div class="comp-ach-player-side side-a">
                    <div class="comp-ach-status">
                        ${diffHtmlA}
                        <span class="comp-ach-badge ${rarityClassA}">${lvlTextA}</span>
                        <span class="comp-ach-val-text">${achA.current}/${achA.target}</span>
                    </div>
                    <div class="comp-ach-bar-bg">
                        <div class="comp-ach-bar-fill" style="width: ${progressPctA}%;"></div>
                    </div>
                </div>
                
                <div class="comp-ach-center">
                    <div class="comp-ach-header">
                        <i class="${meta.icon}"></i>
                        <span class="comp-ach-name">${meta.name}</span>
                    </div>
                    <span class="comp-ach-desc">${meta.description}</span>
                </div>
                
                <div class="comp-ach-player-side side-b">
                    <div class="comp-ach-status">
                        ${diffHtmlB}
                        <span class="comp-ach-badge ${rarityClassB}">${lvlTextB}</span>
                        <span class="comp-ach-val-text">${achB.current}/${achB.target}</span>
                    </div>
                    <div class="comp-ach-bar-bg">
                        <div class="comp-ach-bar-fill" style="width: ${progressPctB}%;"></div>
                    </div>
                </div>
            </div>
            `;
        });
    }
    
    const achievementsSectionHtml = `
    <div class="comparison-section">
        <h4 class="comparison-section-title"><i class="fas fa-medal"></i> Duelo de Conquistas</h4>
        <div class="comp-achievements-list">
            ${achievementsRowsHtml}
        </div>
    </div>
    `;

    const comparisonLayout = document.getElementById("profileComparisonLayout");
    comparisonLayout.innerHTML = `
        ${bannerHtml}
        ${statsHtml}
        ${minigamesHtml}
        ${heatmapsHtml}
        ${achievementsSectionHtml}
    `;
    comparisonLayout.style.display = "flex";
    
    colorMiniHeatmap(document.getElementById("compHeatmapA"), playerA.hitLocations);
    colorMiniHeatmap(document.getElementById("compHeatmapB"), playerB.hitLocations);
}

function initCompareEvents() {
    const compareBtn = document.getElementById("profileCompareBtn");
    const compareMeBtn = document.getElementById("profileCompareMeBtn");
    const selectEl = document.getElementById("comparePlayerSelect");
    const closeBtn = document.getElementById("closeCompareBtn");
    
    if (compareBtn) {
        compareBtn.onclick = async () => {
            compareBtn.style.display = "none";
            if (compareMeBtn) compareMeBtn.style.display = "none";
            document.getElementById("compareSelectorContainer").style.display = "flex";
            if (closeBtn) closeBtn.style.display = "inline-block";
            
            if (selectEl) {
                if ($(selectEl).hasClass("select2-hidden-accessible")) {
                    $(selectEl).select2("destroy");
                }
                selectEl.innerHTML = '<option value=""></option>';
                
                try {
                    const isCs = typeof window.GAME_MODE !== 'undefined' && window.GAME_MODE === 'cs';
                    const playersUrl = isCs ? `${API_BASE}/players-all` : `${API_URL}/players-all`;
                    const res = await fetch(playersUrl);
                    const players = await res.json();
                    
                    const currentPlayer = activeProfileData ? activeProfileData.player : "";
                    players.forEach(p => {
                        if (!p.display || p.display === currentPlayer) return;
                        const opt = document.createElement("option");
                        opt.value = p.display;
                        opt.dataset.hasKills = p.has_kills ? "1" : "0";
                        opt.dataset.hasMinigame = p.has_minigame ? "1" : "0";
                        opt.dataset.linked = p.linked ? "1" : "0";
                        opt.dataset.avatar = p.avatar || "";
                        opt.innerText = p.display;
                        selectEl.appendChild(opt);
                    });
                } catch (e) {
                    console.error("Erro ao carregar jogadores", e);
                }
                
                $(selectEl).select2({
                    placeholder: "Buscar jogador...",
                    allowClear: true,
                    width: "280px",
                    dropdownParent: document.getElementById("compareSelectorContainer"),
                    templateResult: (data) => {
                        if (!data.id) return data.text;
                        const el = data.element;
                        const hasKills    = el && el.dataset.hasKills    === "1";
                        const hasMinigame = el && el.dataset.hasMinigame === "1";
                        const linked      = el && el.dataset.linked      === "1";
                        const avatar      = el ? (el.dataset.avatar || "") : "";
                        
                        const img = avatar
                            ? `<img src="${avatar}" style="width:22px;height:22px;border-radius:50%;object-fit:cover;margin-right:6px;vertical-align:middle;">`
                            : `<i class="fas fa-user-circle" style="margin-right:6px;color:#8b949e;"></i>`;
                        const killIcon     = hasKills    ? `<i class="fas fa-skull" title="Tem kills no jogo" style="margin-left:4px;color:#ff4d4d;font-size:0.75em;"></i>` : "";
                        const minigameIcon = hasMinigame ? `<i class="fas fa-gamepad" title="Tem records em minigames" style="margin-left:4px;color:#a855f7;font-size:0.75em;"></i>` : "";
                        const siteTag      = !linked     ? `<span style="font-size:0.7em;color:#666;margin-left:6px;">[site]</span>` : "";
                        
                        const $el = $(`<span>${img}${data.text}${killIcon}${minigameIcon}${siteTag}</span>`);
                        return $el;
                    },
                    templateSelection: (data) => data.text || "Buscar jogador..."
                });
                
                $(selectEl).select2("open");
                
                $(selectEl).off("change.compare").on("change.compare", async () => {
                    const opponent = $(selectEl).val();
                    if (!opponent) {
                        const compLayout = document.getElementById("profileComparisonLayout");
                        const normalLayout = document.querySelector(".profile-body-layout");
                        if (compLayout) compLayout.style.display = "none";
                        if (normalLayout) normalLayout.style.display = "flex";
                        return;
                    }
                    
                    Swal.fire({ title: "Carregando comparação...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
                    try {
                        const normalLayout = document.querySelector(".profile-body-layout");
                        if (normalLayout) normalLayout.style.display = "none";
                        
                        const res = await fetch(`${API_BASE}/profile?player=${encodeURIComponent(opponent)}&period=${currentProfilePeriod}`);
                        const opponentData = await res.json();
                        
                        Swal.close();
                        if (activeProfileData) {
                            renderComparison(activeProfileData, opponentData);
                        }
                    } catch (e) {
                        Swal.close();
                        showToast("error", "Erro ao buscar oponente.");
                        console.error("Erro ao buscar oponente", e);
                    }
                });
            }
        };
    }
    
    if (compareMeBtn) {
        compareMeBtn.onclick = async () => {
            const auth = JSON.parse(localStorage.getItem("urban_auth") || "null");
            const isCs = typeof window.GAME_MODE !== 'undefined' && window.GAME_MODE === 'cs';
            const myIdentifier = auth ? ((isCs ? auth.cs_player_name : auth.player_name) || auth.username) : null;
            if (!myIdentifier) return;
            
            compareBtn.style.display = "none";
            compareMeBtn.style.display = "none";
            if (closeBtn) closeBtn.style.display = "inline-block";
            
            Swal.fire({ title: "Carregando comparação...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
            try {
                const normalLayout = document.querySelector(".profile-body-layout");
                if (normalLayout) normalLayout.style.display = "none";
                
                const res = await fetch(`${API_BASE}/profile?player=${encodeURIComponent(myIdentifier)}&period=${currentProfilePeriod}`);
                const opponentData = await res.json();
                
                const hasLinkedPlayer = isCs ? auth.cs_player_name : auth.player_name;
                if (!hasLinkedPlayer) {
                    const aimScores = JSON.parse(localStorage.getItem("aim_trainer_highscores") || "{}");
                    const localAim = Math.max(0, ...Object.values(aimScores).map(Number));
                    const localReaction = parseInt(localStorage.getItem("reaction_highscore") || "0");
                    const localSpray   = parseInt(localStorage.getItem("spray_highscore")    || "0");
                    const localFof     = parseInt(localStorage.getItem("fof_highscore")      || "0");
                    const localGrenade = parseInt(localStorage.getItem("grenade_highscore")  || "0");
                    if (localAim     > (opponentData.aimHighscore     || 0)) opponentData.aimHighscore     = localAim;
                    if (localReaction > (opponentData.reactionHighscore || 0)) opponentData.reactionHighscore = localReaction;
                    if (localSpray   > (opponentData.sprayHighscore   || 0)) opponentData.sprayHighscore   = localSpray;
                    if (localFof     > (opponentData.fofHighscore     || 0)) opponentData.fofHighscore     = localFof;
                    if (localGrenade > (opponentData.grenadeHighscore || 0)) opponentData.grenadeHighscore = localGrenade;
                }
                
                Swal.close();
                if (activeProfileData) {
                    renderComparison(activeProfileData, opponentData);
                }
            } catch (e) {
                Swal.close();
                showToast("error", "Erro ao comparar comigo.");
                console.error("Erro ao comparar comigo", e);
            }
        };
    }
    
    if (closeBtn) {
        closeBtn.onclick = () => {
            resetComparisonMode();
        };
    }

    const checkbox = document.getElementById("profilePeriodCheckbox");
    if (checkbox) {
        checkbox.onchange = async () => {
            const period = checkbox.checked ? "daily" : "all";
            if (activeProfileData && activeProfileData.player) {
                openProfile(activeProfileData.player, period);
            }
        };
    }
}

async function openProfile(playerName, period) {
    currentProfilePeriod = period || (typeof activeKillTab !== 'undefined' ? activeKillTab : "all");
    
    // Update switch toggle UI
    const checkbox = document.getElementById("profilePeriodCheckbox");
    if (checkbox) {
        checkbox.checked = (currentProfilePeriod === "daily");
    }
    const labelAll = document.querySelector(".toggle-label-all");
    const labelDaily = document.querySelector(".toggle-label-daily");
    if (labelAll && labelDaily) {
        if (currentProfilePeriod === "daily") {
            labelAll.classList.remove("active");
            labelDaily.classList.add("active");
        } else {
            labelAll.classList.add("active");
            labelDaily.classList.remove("active");
        }
    }

    const modal = document.getElementById("profileModal");
    modal.style.display = "flex";
    document.getElementById("profileName").innerText = playerName;

    const steamLink = document.getElementById("profileSteamLink");
    if (steamLink) steamLink.style.display = "none";

    resetComparisonMode();
    const compareBtn = document.getElementById("profileCompareBtn");
    if (compareBtn) compareBtn.disabled = true;

    document.getElementById("profileAvatarIcon").style.display = "block";
    document.getElementById("profileAvatarImg").style.display = "none";

    const achContainer = document.getElementById("profileAchievements");
    if (achContainer) {
        achContainer.innerHTML = "";
    }

    Swal.fire({ title: "Carregando perfil...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    try {
        const res = await fetch(`${API_BASE}/profile?player=${encodeURIComponent(playerName)}&period=${currentProfilePeriod}`);
        const data = await res.json();
        activeProfileData = data;
        Swal.close();

        const avatarImg = document.getElementById("profileAvatarImg");
        const avatarIcon = document.getElementById("profileAvatarIcon");
        if (avatarImg) {
            avatarImg.src = data.avatar || "img/default_avatar.png";
            avatarImg.dataset.original = data.avatar_original || data.avatar || "img/default_avatar.png";
            avatarImg.style.display = "block";
        }
        if (avatarIcon) {
            avatarIcon.style.display = "none";
        }

        const steamLink = document.getElementById("profileSteamLink");
        if (steamLink) {
            if (data.steamProfileUrl) {
                steamLink.href = data.steamProfileUrl;
                steamLink.style.display = "flex";
            } else {
                steamLink.style.display = "none";
            }
        }

        document.getElementById("profileKills").innerText = data.kills;
        document.getElementById("profileDeaths").innerText = data.deaths;
        document.getElementById("profileKD").innerText = data.kd !== undefined ? data.kd : "-";
        document.getElementById("profileKillsMin").innerText = data.killsPerMin !== undefined ? data.killsPerMin : "-";
        document.getElementById("profileBestMap").innerText = formatMapName(data.bestMap || "Nenhum");
        document.getElementById("profileMaxStreak").innerText = `${data.maxStreak || 0} kills`;
        document.getElementById("profileHS").innerText = `${data.hsPercent || 0.0}%`;

        const mapImgEl = document.getElementById("profileBestMapImg");
        if (data.bestMap && data.bestMap !== "Nenhum") {
            mapImgEl.src = getMapImage(data.bestMap);
            mapImgEl.style.display = "block";
            mapImgEl.onerror = () => { mapImgEl.style.display = "none"; };
        } else {
            mapImgEl.style.display = "none";
        }

        const topWeapon = data.topWeapon || "N/A";
        document.getElementById("profileWeapon").innerText = topWeapon;

        let slug = weaponImages[topWeapon];
        if (!slug && topWeapon) {
            const lower = topWeapon.toLowerCase();
            slug = Object.values(weaponImages).find(s => s.toLowerCase() === lower);
        }

        const imgEl = document.getElementById("profileWeaponImg");
        if (slug) {
            const isCs = typeof window.GAME_MODE !== 'undefined' && window.GAME_MODE === 'cs';
            const folder = isCs ? 'img/cs/weapons' : 'img/urban/weapons';
            imgEl.src = `${folder}/${slug}.webp?v=${Date.now()}`;
            imgEl.style.display = "block";
        } else {
            imgEl.style.display = "none";
        }
        document.getElementById("profileVictim").innerText = data.favoriteVictim;
        document.getElementById("profileVictimKills").innerText = `${data.favoriteVictimKills} kills`;
        document.getElementById("profileNemesis").innerText = data.nemesis;
        document.getElementById("profileNemesisKills").innerText = `${data.nemesisKills} mortes`;

        const isCs = typeof window.GAME_MODE !== 'undefined' && window.GAME_MODE === 'cs';
        if (isCs) {
            if (data.achievements && Object.keys(data.achievements).length > 0 && achContainer) {
                const playerKills = data.kills || 0;
                const playerTotalHits = data.totalHits || 0;
                
                // Create shared floating tooltip if it doesn't exist
                let floatingTT = document.getElementById("csAchTooltip");
                if (!floatingTT) {
                    floatingTT = document.createElement("div");
                    floatingTT.id = "csAchTooltip";
                    document.body.appendChild(floatingTT);
                }
                
                Object.keys(data.achievements).forEach(key => {
                    const ach = data.achievements[key];
                    const details = getCsAchievementDetails(key, ach.name, ach.description, ach.unlocked, playerKills, playerTotalHits);
                    
                    const item = document.createElement("div");
                    item.className = "achievement-item cs-achievement";
                    if (!ach.unlocked) {
                        item.classList.add("locked");
                    }
                    
                    const img = document.createElement("img");
                    img.src = ach.unlocked ? ach.icon : (ach.icon_gray || ach.icon);
                    item.appendChild(img);

                    // Build tooltip HTML and store as data attribute
                    let tooltipHTML = `<div class="ach-tt-name">${details.name}</div>`;
                    tooltipHTML += `<div class="ach-tt-status ${ach.unlocked ? 'unlocked' : 'locked'}">${ach.unlocked ? '✅ Desbloqueado' : '🔒 Bloqueado'}</div>`;
                    tooltipHTML += `<div class="ach-tt-desc">${details.desc}</div>`;
                    
                    if (ach.unlocked && ach.unlock_time) {
                        const date = new Date(ach.unlock_time * 1000);
                        const dateStr = date.toLocaleDateString("pt-BR") + " " + date.toLocaleTimeString("pt-BR", {hour: '2-digit', minute:'2-digit'});
                        tooltipHTML += `<div class="ach-tt-date">🗓 ${dateStr}</div>`;
                    }
                    
                    const trans = CS_ACH_TRANSLATIONS[key];
                    if (trans && trans.target > 0) {
                        const current = ach.unlocked ? trans.target : Math.min(playerKills, trans.target);
                        const pct = Math.min(100, Math.round((current / trans.target) * 100));
                        const barClass = pct >= 100 ? "complete" : "partial";
                        tooltipHTML += `<div class="ach-tt-progress">`;
                        tooltipHTML += `<div class="ach-tt-progress-label">${current.toLocaleString("pt-BR")} / ${trans.target.toLocaleString("pt-BR")} (${pct}%)</div>`;
                        tooltipHTML += `<div class="ach-tt-bar"><div class="ach-tt-bar-fill ${barClass}" style="width:${pct}%"></div></div>`;
                        tooltipHTML += `</div>`;
                    }
                    
                    item.dataset.ttHtml = tooltipHTML;
                    
                    item.addEventListener("mouseenter", function() {
                        const tt = document.getElementById("csAchTooltip");
                        if (!tt) return;
                        tt.innerHTML = this.dataset.ttHtml;
                        const rect = this.getBoundingClientRect();
                        let top = rect.top - tt.offsetHeight - 8;
                        if (top < 5) top = rect.bottom + 8;
                        let left = rect.left + rect.width / 2 - 110;
                        if (left < 5) left = 5;
                        if (left + 220 > window.innerWidth) left = window.innerWidth - 225;
                        tt.style.top = top + "px";
                        tt.style.left = left + "px";
                        tt.classList.add("visible");
                    });
                    
                    item.addEventListener("mouseleave", function() {
                        const tt = document.getElementById("csAchTooltip");
                        if (tt) tt.classList.remove("visible");
                    });
                    
                    achContainer.appendChild(item);
                });
            } else if (achContainer) {
                const warning = document.createElement("div");
                warning.style.gridColumn = "span 5";
                warning.style.textAlign = "center";
                warning.style.color = "#8b949e";
                warning.style.fontSize = "0.9em";
                warning.style.padding = "20px 10px";
                warning.style.background = "rgba(255, 255, 255, 0.03)";
                warning.style.borderRadius = "8px";
                warning.style.border = "1px dashed #30363d";
                warning.innerHTML = `
                    <i class="fas fa-exclamation-triangle" style="color:#ffaa00;font-size:1.5em;margin-bottom:8px;display:block;"></i>
                    Nenhuma conquista encontrada.<br>
                    <span style="font-size:0.85em;color:#666;">Certifique-se de que a Steam ID está vinculada e que as configurações de privacidade da sua conta Steam estão definidas como <strong>Públicas</strong>.</span>
                `;
                achContainer.appendChild(warning);
            }
        } else {
            if (data.achievements && achContainer) {
                Object.keys(ACHIEVEMENTS_METADATA).forEach(id => {
                    const meta = ACHIEVEMENTS_METADATA[id];
                    const playerAch = data.achievements[id] || { unlocked: false, level: 0, roman: "", current: 0, target: 100, percent: 0.0 };

                    const item = document.createElement("div");
                    item.className = "achievement-item";

                    if (!playerAch.unlocked) {
                        item.classList.add("locked");
                    } else {
                        const pct = playerAch.percent;
                        if (pct < 5) {
                            item.classList.add("legendary");
                        } else if (pct < 20) {
                            item.classList.add("epic");
                        } else if (pct < 50) {
                            item.classList.add("rare");
                        } else {
                            item.classList.add("common");
                        }

                        if (playerAch.roman) {
                            const badge = document.createElement("span");
                            badge.className = "achievement-level";
                            badge.innerText = playerAch.roman;
                            item.appendChild(badge);
                        }
                    }

                    const lvlText = playerAch.unlocked ? `Nível ${playerAch.roman} (${playerAch.level})` : "Bloqueado";
                    const rarityText = playerAch.percent < 5 ? "Lendária" : playerAch.percent < 20 ? "Épica" : playerAch.percent < 50 ? "Rara" : "Comum";
                    const progressText = `Progresso: ${playerAch.current} / ${playerAch.target}`;
                    const rarityPctText = `Raridade: ${playerAch.percent}% dos jogadores (${rarityText})`;

                    const tooltipText = `${meta.name} - ${lvlText}\n${meta.description}\n\n${progressText}\n${rarityPctText}`;
                    item.setAttribute("data-tooltip", tooltipText);

                    const icon = document.createElement("i");
                    icon.className = meta.icon;
                    item.appendChild(icon);

                    achContainer.appendChild(item);
                });
            }
        }
        
        try {
            const anatomicalSvgs = {
                "musculo.svg": {
                    clipZones: {
                        "clip0_64_73": "legs",
                        "clip1_64_73": "torso",
                        "clip2_64_73": "torso",
                        "clip3_64_73": "torso",
                        "clip4_64_73": "arms",
                        "clip5_64_73": "arms",
                        "clip6_64_73": "arms",
                        "clip7_64_73": "head"
                    }
                },
                "tpose.svg": {
                    clipZones: {
                        "clip0_66_99": "legs",
                        "clip1_66_99": "torso",
                        "clip3_66_99": "arms",
                        "clip2_66_99": "arms",
                        "clip4_66_99": "head"
                    }
                },
                "dance.svg": {
                    clipZones: {
                        "clip9_68_32": "head",
                        "clip4_68_32": "torso",
                        "clip3_68_32": "torso",
                        "clip2_68_32": "legs",
                        "clip5_68_32": "arms",
                        "clip7_68_32": "arms",
                        "clip6_68_32": "arms",
                        "clip8_68_32": "arms",
                        "clip1_68_32": "legs",
                        "clip0_68_32": "legs"
                    }
                },
                "espacate.svg": {
                    clipZones: {
                        "clip0_73_25": "legs",
                        "clip1_73_25": "torso",
                        "clip3_73_25": "arms",
                        "clip2_73_25": "head",
                        "clip4_73_25": "arms"
                    }
                },
                "ashtasharan.svg": {
                    clipZones: {
                        "clip0_73_49": "legs",
                        "clip1_73_49": "torso",
                        "clip2_73_49": "arms",
                        "clip3_73_49": "arms",
                        "clip4_73_49": "head"
                    }
                },
                "hamster.svg": {
                    clipZones: {
                        "clip0_73_131": "legs",
                        "clip1_73_131": "torso",
                        "clip2_73_131": "torso",
                        "clip3_73_131": "torso",
                        "clip4_73_131": "torso",
                        "clip5_73_131": "torso",
                        "clip6_73_131": "head",
                        "clip7_73_131": "arms",
                        "clip8_73_131": "arms",
                        "clip9_73_131": "arms",
                        "clip10_73_131": "arms",
                        "clip11_73_131": "arms",
                        "clip12_73_131": "arms",
                        "clip13_73_131": "arms"
                    }
                }
            };

            const svgFiles = Object.keys(anatomicalSvgs);
            const randomFile = svgFiles[Math.floor(Math.random() * svgFiles.length)];
            const config = anatomicalSvgs[randomFile];

            const svgRes = await fetch(`svg/${randomFile}`);
            const svgText = await svgRes.text();

            const parser = new DOMParser();
            const svgDoc = parser.parseFromString(svgText, "image/svg+xml");
            const svgElement = svgDoc.documentElement;

            if (randomFile === "musculo.svg") {
                const clip1 = svgElement.querySelector("#clip1_64_73 rect");
                const clip2 = svgElement.querySelector("#clip2_64_73 rect");
                if (clip1) {
                    const w = parseFloat(clip1.getAttribute("width") || "196");
                    clip1.setAttribute("width", (w + 3).toString());
                }
                if (clip2) {
                    const w = parseFloat(clip2.getAttribute("width") || "188");
                    clip2.setAttribute("width", (w + 3).toString());
                }
            }

            if (randomFile === "dance.svg") {
                const clip4d = svgElement.querySelector("#clip4_68_32 rect");
                if (clip4d) {
                    const h = parseFloat(clip4d.getAttribute("height") || "403");
                    clip4d.setAttribute("height", (h + 1.2).toString());
                }
                const clip3d = svgElement.querySelector("#clip3_68_32 rect");
                if (clip3d) {
                    const h = parseFloat(clip3d.getAttribute("height") || "125");
                    clip3d.setAttribute("height", (h + 1.2).toString());
                }
                const clip2d = svgElement.querySelector("#clip2_68_32 rect");
                if (clip2d) {
                    const h = parseFloat(clip2d.getAttribute("height") || "48");
                    clip2d.setAttribute("height", (h + 1.2).toString());
                }
                const clip1d = svgElement.querySelector("#clip1_68_32 rect");
                if (clip1d) {
                    const transform = clip1d.getAttribute("transform");
                    const translateMatch = transform ? transform.match(/translate\(\s*(-?\d+\.?\d*)\s*[, ]\s*(-?\d+\.?\d*)\s*\)/) : null;
                    const h = parseFloat(clip1d.getAttribute("height") || "64");

                    if (translateMatch) {
                        const tx = parseFloat(translateMatch[1]);
                        const ty = parseFloat(translateMatch[2]);
                        clip1d.setAttribute("transform", `translate(${tx} ${ty - 1.2})`);
                    } else {
                        const y = parseFloat(clip1d.getAttribute("y") || "740");
                        clip1d.setAttribute("y", (y - 1.2).toString());
                    }
                    clip1d.setAttribute("height", (h + 2.4).toString());
                }
                const clip5d = svgElement.querySelector("#clip5_68_32 rect");
                if (clip5d) {
                    const h = parseFloat(clip5d.getAttribute("height") || "278");
                    clip5d.setAttribute("height", (h + 1.2).toString());
                }
            }

            if (randomFile === "espacate.svg") {
                const clip1e = svgElement.querySelector("#clip1_73_25 rect");
                if (clip1e) {
                    const h = parseFloat(clip1e.getAttribute("height") || "466");
                    clip1e.setAttribute("height", (h + 1.5).toString());
                }
                const clip2e = svgElement.querySelector("#clip2_73_25 rect");
                if (clip2e) {
                    const h = parseFloat(clip2e.getAttribute("height") || "206");
                    clip2e.setAttribute("height", (h + 1.5).toString());
                }
                const clip3e = svgElement.querySelector("#clip3_73_25 rect");
                if (clip3e) {
                    const h = parseFloat(clip3e.getAttribute("height") || "172");
                    clip3e.setAttribute("height", (h + 1.5).toString());
                }
                const clip4e = svgElement.querySelector("#clip4_73_25 rect");
                if (clip4e) {
                    const w = parseFloat(clip4e.getAttribute("width") || "158");
                    const h = parseFloat(clip4e.getAttribute("height") || "516");
                    clip4e.setAttribute("width", (w + 1.5).toString());
                    clip4e.setAttribute("height", (h + 1.5).toString());
                }
            }

            if (randomFile === "ashtasharan.svg") {
                const clip1e = svgElement.querySelector("#clip1_73_49 rect");
                if (clip1e) {
                    const h = parseFloat(clip1e.getAttribute("height") || "595");
                    clip1e.setAttribute("height", (h + 1.5).toString());
                }
                const clip4e = svgElement.querySelector("#clip4_73_49 rect");
                if (clip4e) {
                    const h = parseFloat(clip4e.getAttribute("height") || "258");
                    clip4e.setAttribute("height", (h + 1.5).toString());
                }
                const clip2e = svgElement.querySelector("#clip2_73_49 rect");
                if (clip2e) {
                    const w = parseFloat(clip2e.getAttribute("width") || "322");
                    clip2e.setAttribute("width", (w + 1.5).toString());
                }
                const clip3e = svgElement.querySelector("#clip3_73_49 rect");
                if (clip3e) {
                    const w = parseFloat(clip3e.getAttribute("width") || "203");
                    const transform = clip3e.getAttribute("transform");
                    const translateMatch = transform ? transform.match(/translate\(\s*(-?\d+\.?\d*)\s*[, ]\s*(-?\d+\.?\d*)\s*\)/) : null;
                    if (translateMatch) {
                        const tx = parseFloat(translateMatch[1]);
                        const ty = parseFloat(translateMatch[2]);
                        clip3e.setAttribute("transform", `translate(${tx - 1.5} ${ty})`);
                    } else {
                        const x = parseFloat(clip3e.getAttribute("x") || "651");
                        clip3e.setAttribute("x", (x - 1.5).toString());
                    }
                    clip3e.setAttribute("width", (w + 1.5).toString());
                }
            }

            if (randomFile === "hamster.svg") {
                svgElement.querySelectorAll("clipPath rect").forEach(rect => {
                    const w = parseFloat(rect.getAttribute("width") || "0");
                    const h = parseFloat(rect.getAttribute("height") || "0");
                    if (w > 0 && h > 0) {
                        rect.setAttribute("width", (w + 2.0).toString());
                        rect.setAttribute("height", (h + 2.0).toString());
                    }
                });

                const torsoClips = ["clip5_73_131", "clip4_73_131", "clip3_73_131", "clip2_73_131"];
                torsoClips.forEach(id => {
                    const rect = svgElement.querySelector(`#${id} rect`);
                    if (rect) {
                        const h = parseFloat(rect.getAttribute("height") || "0");
                        rect.setAttribute("height", (h + 15.0).toString());
                    }
                });

                const leftArmClips = ["clip10_73_131", "clip11_73_131", "clip12_73_131"];
                leftArmClips.forEach(id => {
                    const rect = svgElement.querySelector(`#${id} rect`);
                    if (rect) {
                        const w = parseFloat(rect.getAttribute("width") || "0");
                        rect.setAttribute("width", (w + 15.0).toString());
                    }
                });

                const rightArmClips = ["clip8_73_131", "clip9_73_131"];
                rightArmClips.forEach(id => {
                    const rect = svgElement.querySelector(`#${id} rect`);
                    if (rect) {
                        const w = parseFloat(rect.getAttribute("width") || "0");
                        rect.setAttribute("width", (w + 15.0).toString());
                    }
                });
            }

            const bodyGroups = Array.from(svgElement.children).filter(child => child.tagName.toLowerCase() === "g" && child.hasAttribute("clip-path"));

            const bgGroupWrapper = document.createElementNS("http://www.w3.org/2000/svg", "g");
            bgGroupWrapper.id = "heatmap-bg-layer";
            bodyGroups.forEach(g => {
                const clone = g.cloneNode(true);
                clone.querySelectorAll("path").forEach(p => p.setAttribute("fill", "#181a1f"));
                bgGroupWrapper.appendChild(clone);
            });

            const heatGroupWrapper = document.createElementNS("http://www.w3.org/2000/svg", "g");
            heatGroupWrapper.id = "heatmap-glow-layer";

            const zoneWrappers = {};
            Object.values(config.clipZones).forEach(zoneName => {
                if (zoneName && !zoneWrappers[zoneName]) {
                    const wrapper = document.createElementNS("http://www.w3.org/2000/svg", "g");
                    wrapper.setAttribute("data-zone", zoneName);
                    wrapper.setAttribute("style", "cursor:pointer; transition: opacity 0.25s ease; opacity: 0;");
                    heatGroupWrapper.appendChild(wrapper);
                    zoneWrappers[zoneName] = wrapper;
                }
            });

            bodyGroups.forEach(g => {
                const clone = g.cloneNode(true);
                const clipPathAttr = clone.getAttribute("clip-path");
                const match = clipPathAttr.match(/#([^)]+)/);
                if (match) {
                    const clipId = match[1];
                    const zoneName = config.clipZones[clipId];
                    if (zoneName && zoneWrappers[zoneName]) {
                        clone.querySelectorAll("path").forEach(p => {
                            p.setAttribute("fill", "transparent");
                        });
                        zoneWrappers[zoneName].appendChild(clone);
                        return;
                    }
                }
                heatGroupWrapper.appendChild(clone);
            });

            const outlineGroupWrapper = document.createElementNS("http://www.w3.org/2000/svg", "g");
            outlineGroupWrapper.id = "heatmap-outline-layer";
            outlineGroupWrapper.setAttribute("style", "pointer-events: none;");

            if (bodyGroups.length > 0) {
                const outerClone = bodyGroups[0].cloneNode(true);
                outerClone.removeAttribute("clip-path");
                outerClone.querySelectorAll("path").forEach(p => {
                    p.setAttribute("fill", "none");
                    p.setAttribute("stroke", "rgba(255, 255, 255, 0.85)");
                    p.setAttribute("stroke-width", "1.5");
                    p.setAttribute("vector-effect", "non-scaling-stroke");
                    p.setAttribute("stroke-linejoin", "round");
                    p.setAttribute("stroke-linecap", "round");
                });
                outlineGroupWrapper.appendChild(outerClone);
            }

            bodyGroups.forEach(g => {
                const clipPathAttr = g.getAttribute("clip-path");
                if (clipPathAttr) {
                    const match = clipPathAttr.match(/#([^)]+)/);
                    if (match) {
                        const clipId = match[1];
                        const zoneName = config.clipZones[clipId];
                        if (zoneName === "torso") {
                            return;
                        }
                    }
                }
                const clone = g.cloneNode(true);
                clone.querySelectorAll("path").forEach(p => {
                    p.setAttribute("fill", "none");
                    p.setAttribute("stroke", "rgba(255, 255, 255, 0.25)");
                    p.setAttribute("stroke-width", "1.2");
                    p.setAttribute("vector-effect", "non-scaling-stroke");
                    p.setAttribute("stroke-linejoin", "round");
                    p.setAttribute("stroke-linecap", "round");
                });
                outlineGroupWrapper.appendChild(clone);
            });

            bodyGroups.forEach(g => svgElement.removeChild(g));
            svgElement.appendChild(bgGroupWrapper);
            svgElement.appendChild(heatGroupWrapper);
            svgElement.appendChild(outlineGroupWrapper);

            svgElement.classList.add("body-heatmap-svg");

            const bodyContainer = document.querySelector(".body-heatmap-inner");
            bodyContainer.innerHTML = svgElement.outerHTML;

        } catch (err) {
            console.error("Erro ao carregar SVG anatômico", err);
        }

        renderBodyHeatmap(data.hitLocations || null, data.totalHits || 0);
        
        const compareBtn = document.getElementById("profileCompareBtn");
        if (compareBtn) compareBtn.disabled = false;

        const compareMeBtn = document.getElementById("profileCompareMeBtn");
        if (compareMeBtn) {
            const auth = JSON.parse(localStorage.getItem("urban_auth") || "null");
            const isCs = typeof window.GAME_MODE !== 'undefined' && window.GAME_MODE === 'cs';
            const myIdentifier = auth ? ((isCs ? auth.cs_player_name : auth.player_name) || auth.username) : null;
            if (myIdentifier && myIdentifier !== playerName) {
                compareMeBtn.style.display = "inline-flex";
                compareMeBtn.disabled = false;
            } else {
                compareMeBtn.style.display = "none";
            }
        }

    } catch (e) {
        Swal.close();
        console.error(e);
        document.getElementById("profileName").innerText = "Erro ao carregar";
    }
}

function renderBodyHeatmap(hitLocations, totalHits) {
    const emptyEl = document.getElementById("bodyHeatmapEmpty");
    const legendEl = document.getElementById("bodyHeatmapLegend");
    const tooltip = document.getElementById("bodyHeatmapTooltip");

    legendEl.innerHTML = "";

    if (!hitLocations || totalHits === 0) {
        emptyEl.style.display = "block";
        document.querySelectorAll(`.body-heatmap-svg [data-zone]`).forEach(el => {
            el.querySelectorAll("path").forEach(p => p.setAttribute("fill", "transparent"));
            el.style.opacity = "0";
        });
        return;
    }
    emptyEl.style.display = "none";

    const baseColor = "#ff3b30";
    const maxPct = Math.max(...Object.keys(ZONE_META).map(z => (hitLocations[z] || { pct: 0 }).pct || 0));

    Object.entries(ZONE_META).forEach(([zone, meta]) => {
        const info = hitLocations[zone] || { count: 0, pct: 0 };
        const pct = info.pct || 0;
        const count = info.count || 0;

        const t = maxPct > 0 ? pct / maxPct : 0;
        const opacity = pct > 0 ? (0.2 + 0.65 * t) : 0;
        const color = baseColor;
        const legendColor = pct > 0 ? baseColor : "#2a2a2a";

        const barWidth = maxPct > 0 ? Math.round((pct / maxPct) * 100) : 0;

        const zoneEls = document.querySelectorAll(`[data-zone="${zone}"]`);
        zoneEls.forEach(zoneEl => {
            zoneEl.querySelectorAll("path").forEach(p => {
                p.setAttribute("fill", color);
                p.setAttribute("pointer-events", "all");
            });
            zoneEl.style.opacity = opacity.toString();
            zoneEl.style.cursor = "pointer";

            zoneEl.onmouseenter = (e) => {
                tooltip.innerHTML = `<strong>${meta.label}</strong>${count} acertos &bull; ${pct}%`;
                tooltip.style.display = "block";

                document.querySelectorAll(`.body-heatmap-svg [data-zone]`).forEach(el => {
                    const elZone = el.getAttribute("data-zone");
                    const elInfo = hitLocations[elZone] || { pct: 0 };
                    if (elZone === zone) {
                        if (pct === 0) {
                            el.style.opacity = "0.08";
                        } else {
                            el.style.opacity = "0.95";
                        }
                    } else {
                        const otherT = maxPct > 0 ? elInfo.pct / maxPct : 0;
                        const otherOpacity = elInfo.pct > 0 ? (0.2 + 0.65 * otherT) : 0;
                        el.style.opacity = elInfo.pct > 0 ? (otherOpacity * 0.35).toString() : "0";
                    }
                });
            };
            zoneEl.onmousemove = (e) => {
                tooltip.style.left = (e.clientX + 14) + "px";
                tooltip.style.top = (e.clientY - 10) + "px";
            };
            zoneEl.onmouseleave = () => {
                tooltip.style.display = "none";

                document.querySelectorAll(`.body-heatmap-svg [data-zone]`).forEach(el => {
                    const elZone = el.getAttribute("data-zone");
                    const elInfo = hitLocations[elZone] || { pct: 0 };
                    const elT = maxPct > 0 ? elInfo.pct / maxPct : 0;
                    if (elInfo.pct > 0) {
                        el.style.opacity = (0.2 + 0.65 * elT).toString();
                    } else {
                        el.style.opacity = "0";
                    }
                });
            };
        });

        const row = document.createElement("div");
        row.className = "heatmap-legend-row";
        row.innerHTML = `
            <span class="heatmap-legend-dot" style="background:${legendColor};opacity:${pct > 0 ? opacity : 0.3};box-shadow:0 0 4px ${legendColor};"></span>
            <span class="heatmap-legend-label">${meta.label}</span>
            <div class="heatmap-legend-bar-wrap">
                <div class="heatmap-legend-bar" style="width:0%;background:${legendColor};opacity:${pct > 0 ? opacity : 0.3};" data-target="${barWidth}"></div>
            </div>
            <span class="heatmap-legend-pct">${pct}%</span>
        `;

        row.onmouseenter = (e) => {
            tooltip.innerHTML = `<strong>${meta.label}</strong>${count} acertos &bull; ${pct}%`;
            tooltip.style.display = "block";

            document.querySelectorAll(`.body-heatmap-svg [data-zone]`).forEach(el => {
                const elZone = el.getAttribute("data-zone");
                const elInfo = hitLocations[elZone] || { pct: 0 };
                if (elZone === zone) {
                    if (pct === 0) {
                        el.style.opacity = "0.08";
                    } else {
                        el.style.opacity = "0.95";
                    }
                } else {
                    const otherT = maxPct > 0 ? elInfo.pct / maxPct : 0;
                    const otherOpacity = elInfo.pct > 0 ? (0.2 + 0.65 * otherT) : 0;
                    el.style.opacity = elInfo.pct > 0 ? (otherOpacity * 0.35).toString() : "0";
                }
            });
        };

        row.onmousemove = (e) => {
            tooltip.style.left = (e.clientX + 14) + "px";
            tooltip.style.top = (e.clientY - 10) + "px";
        };

        row.onmouseleave = () => {
            tooltip.style.display = "none";

            document.querySelectorAll(`.body-heatmap-svg [data-zone]`).forEach(el => {
                const elZone = el.getAttribute("data-zone");
                const elInfo = hitLocations[elZone] || { pct: 0 };
                const elT = maxPct > 0 ? elInfo.pct / maxPct : 0;
                if (elInfo.pct > 0) {
                    el.style.opacity = (0.2 + 0.65 * elT).toString();
                } else {
                    el.style.opacity = "0";
                }
            });
        };

        legendEl.appendChild(row);
    });

    requestAnimationFrame(() => {
        setTimeout(() => {
            legendEl.querySelectorAll(".heatmap-legend-bar").forEach(bar => {
                bar.style.width = bar.dataset.target + "%";
            });
        }, 80);
    });
}

document.getElementById("profileClose").onclick = () => {
    document.getElementById("profileModal").style.display = "none";
};

// Initialize comparison events
initCompareEvents();

window.openProfile = openProfile;
window.resetComparisonMode = resetComparisonMode;
