// ─── Utils / Generic Helpers ─────────────────────────────────────────────────

// Toast helper (SweetAlert2)
const Toast = (typeof Swal !== "undefined") ? Swal.mixin({
    toast: true,
    position: "top-end",
    showConfirmButton: false,
    timer: 3500,
    timerProgressBar: true,
    didOpen: (toast) => {
        toast.addEventListener("mouseenter", Swal.stopTimer);
        toast.addEventListener("mouseleave", Swal.resumeTimer);
    }
}) : null;

/**
 * @param {"success"|"error"|"warning"|"info"} icon
 * @param {string} message
 */
function showToast(icon, message) {
    if (Toast) {
        Toast.fire({ icon, title: message });
    } else {
        alert(message);
    }
}

function generateBrowserId() {
    return 'id-' + Date.now() + '-' + Math.random().toString(36).substring(2, 10);
}

function getToday() {
    return new Date().toISOString().split("T")[0];
}

function formatDateToBR(dateStr) {
    if (!dateStr) return "";
    const parts = dateStr.split(" ");
    if (parts.length !== 2) return dateStr;
    const dateParts = parts[0].split("-");
    if (dateParts.length !== 3) return dateStr;
    return `${dateParts[2]}/${dateParts[1]}/${dateParts[0]} ${parts[1]}`;
}

function escHtml(str) {
    return String(str)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function getMapImage(map) {
    const isCs = typeof window.GAME_MODE !== 'undefined' && window.GAME_MODE === 'cs';
    if (isCs) {
        let name = map.split('/').pop();
        if (name.toLowerCase().endsWith('.bsp')) {
            name = name.slice(0, -4);
        }
        name = name.trim().toLowerCase();
        // Mapas de GunGame/Deathmatch (de_dust2_cc_gg, de_dust2_cc_dm) sao
        // copias de mapas normais com sufixo extra - remove _gg/_dm antes do
        // _cc pra cair no mesmo alias/imagem do mapa original.
        if (name.endsWith('_gg') || name.endsWith('_dm')) {
            name = name.slice(0, -3);
        }
        if (name.endsWith('_cc')) {
            name = name.slice(0, -3);
        }
        const aliasMapping = {
            "de_dust2_css": "de_dust2",
            "de_dust2_go": "de_dust2",
            "cs2_dust2": "de_dust2",
            "cs_assault_go": "cs_assault",
            "cs_assault_css": "cs_assault",
            "de_nuke_cs2": "de_nuke",
            "cs2_italy": "cs_italy",
            "cs2_office": "cs_office",
            "de_inferno_remake": "de_inferno",
            "cs2_inferno_remake": "de_inferno",
            "csgo-de-dust": "de_dust",
            "csgo-de-aztec": "de_aztec",
            "de_train_cs2_new": "de_train",
            "de_cobble": "de_cbble",
            "de_cbble_s2": "de_cbble",
            "de_cbble_go": "de_cbble",
            "de_cache_cs2": "de_cache",
            "de_mirage_cs2": "de_mirage",
            "poolday": "pool_day",
            "cs_pool_day": "pool_day",
            "fy_pool_day": "pool_day",
            "fy_poolday": "pool_day"
        };
        const key = aliasMapping[name] || name;
        return `img/cs/maps/${key}.jpg`;
    } else {
        return `img/urban/maps/${mapImages[map] || "placeholder.jpg"}`;
    }
}

function formatMapName(map) {
    if (!map || map === "Nenhum") return map || "Nenhum";
    const isCs = typeof window.GAME_MODE !== 'undefined' && window.GAME_MODE === 'cs';
    if (!isCs) return map;
    
    let name = map.split('/').pop();
    if (name.toLowerCase().endsWith('.bsp')) {
        name = name.slice(0, -4);
    }
    name = name.trim().toLowerCase();
    let modeSuffix = '';
    if (name.endsWith('_gg')) {
        name = name.slice(0, -3);
        modeSuffix = ' (GunGame)';
    } else if (name.endsWith('_dm')) {
        name = name.slice(0, -3);
        modeSuffix = ' (Deathmatch)';
    }
    if (name.endsWith('_cc')) {
        name = name.slice(0, -3);
    }

    const mapping = {
        "de_dust2": "Dust 2",
        "de_dust2_css": "Dust 2",
        "de_dust2_go": "Dust 2",
        "cs2_dust2": "Dust 2",
        "de_dust2_onlya": "Dust 2 Only A",
        "de_dust": "Dust",
        "csgo-de-dust": "Dust",
        "de_nuke": "Nuke",
        "de_nuke_cs2": "Nuke",
        "de_cache": "Cache",
        "de_cache_cs2": "Cache",
        "de_mirage": "Mirage",
        "de_mirage_cs2": "Mirage",
        "de_inferno": "Inferno",
        "de_inferno_remake": "Inferno",
        "cs2_inferno_remake": "Inferno",
        "cs_italy": "Italy",
        "cs2_italy": "Italy",
        "cs_office": "Office",
        "cs2_office": "Office",
        "cs_pool_day": "Pool Day",
        "poolday": "Pool Day",
        "pool_day": "Pool Day",
        "fy_pool_day": "Pool Day",
        "fy_poolday": "Pool Day",
        "cs_assault": "Assault",
        "cs_assault_go": "Assault",
        "cs_assault_css": "Assault",
        "de_train": "Train",
        "de_train_cs2_new": "Train",
        "de_aztec": "Aztec",
        "csgo-de-aztec": "Aztec",
        "cs_militia": "Militia",
        "de_cbble": "Cbble",
        "de_cobble": "Cbble",
        "de_cbble_s2": "Cbble",
        "de_chateau": "Chateau",
        "cs_compound": "Compound",
        "cs_havana": "Havana",
        "de_piranesi": "Piranesi",
        "de_port": "Port",
        "de_prodigy": "Prodigy",
        "de_tides": "Tides"
    };
    
    const baseName = mapping[name] || name.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
    return baseName + modeSuffix;
}
