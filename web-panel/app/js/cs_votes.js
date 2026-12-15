const csMaps = [
    "cs_assault", "cs_compound", "cs_havana", "cs_militia",
    "de_chateau", "de_piranesi", "de_port", "de_prodigy", "de_tides",
    "de_mirage", "de_dust2_cc", "de_nuke_cc", "de_cache",
    "de_train_cc", "de_inferno_cc", "de_cbble_go", "de_dust_cc",
    "de_aztec", "cs_italy_cc", "cs_office_cc", "fy_pool_day",
    "de_dust2_onlya", "de_dust2_cc_dm", "de_dust2_cc_gg"
];

// Nomes de exibicao para os mapas com modo de jogo especial (sufixo _dm/_gg)
const csMapLabels = {
    "de_dust2_cc_dm": "de_dust2 (Deathmatch)",
    "de_dust2_cc_gg": "de_dust2 (GunGame)"
};

const csMapImages = {
    "cs_assault": "cs_assault.jpg",
    "cs_compound": "cs_compound.jpg",
    "cs_havana": "cs_havana.jpg",
    "cs_militia": "cs_militia.jpg",
    "de_chateau": "de_chateau.jpg",
    "de_piranesi": "de_piranesi.jpg",
    "de_port": "de_port.jpg",
    "de_prodigy": "de_prodigy.jpg",
    "de_tides": "de_tides.jpg",
    "de_mirage": "de_mirage.jpg",
    "de_dust2_cc": "de_dust2.jpg",
    "de_nuke_cc": "de_nuke.jpg",
    "de_cache": "de_cache.jpg",
    "de_train_cc": "de_train.jpg",
    "de_inferno_cc": "de_inferno.jpg",
    "de_cbble_go": "de_cbble.jpg",
    "de_dust_cc": "de_dust.jpg",
    "de_aztec": "de_aztec.jpg",
    "cs_italy_cc": "cs_italy.jpg",
    "cs_office_cc": "cs_office.jpg",
    "fy_pool_day": "pool_day.jpg",
    "de_dust2_onlya": "de_dust2.jpg",
    "de_dust2_cc_dm": "de_dust2.jpg",
    "de_dust2_cc_gg": "de_dust2.jpg"
};

let currentCsVotes = [];

async function loadCsVotes() {
    try {
        const response = await fetch(`${LOCAL_API_URL}/api/cs/votes`);
        if (response.ok) {
            currentCsVotes = await response.json();
            updateCsDashboard();
        }
    } catch (e) {
        console.error("Erro ao carregar votos do CS", e);
    }
}

function updateCsDashboard() {
    document.getElementById("totalVotes").innerText = currentCsVotes.length;
    if (currentCsVotes.length > 0) {
        const mapCounts = {};
        currentCsVotes.forEach(v => {
            mapCounts[v.map] = (mapCounts[v.map] || 0) + 1;
        });
        const topMap = Object.keys(mapCounts).reduce((a, b) => mapCounts[a] > mapCounts[b] ? a : b);
        document.getElementById("topMap").innerText = topMap;
    } else {
        document.getElementById("topMap").innerText = "Nenhum";
    }
    renderCsMapGrid();
}

async function voteCsMap(mapName) {
    const auth = JSON.parse(localStorage.getItem("urban_auth") || "null");
    if (!auth) {
        Swal.fire({
            title: 'Erro',
            text: 'Você precisa estar logado para votar!',
            icon: 'warning',
            background: '#161b22',
            color: '#c9d1d9'
        });
        return;
    }

    try {
        const payload = {
            user: auth.username,
            map: mapName
        };

        const response = await fetch(`${LOCAL_API_URL}/api/cs/votes/add`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            Swal.fire({
                title: 'Voto Registrado!',
                text: `Você votou no mapa ${mapName}`,
                icon: 'success',
                timer: 1500,
                showConfirmButton: false,
                background: '#161b22',
                color: '#c9d1d9'
            });
            loadCsVotes();
        } else {
            throw new Error('Falha ao registrar voto');
        }
    } catch (e) {
        Swal.fire('Erro', 'Ocorreu um erro ao votar', 'error');
    }
}

function renderCsMapGrid() {
    const grid = document.getElementById('csMapGrid');
    if(!grid) return;
    grid.innerHTML = '';

    const auth = JSON.parse(localStorage.getItem("urban_auth") || "null");
    const myVote = auth ? currentCsVotes.find(v => v.user === auth.username) : null;

    csMaps.forEach(map => {
        const votes = currentCsVotes.filter(v => v.map === map).length;
        const isMyVote = myVote && myVote.map === map;
        const imgName = csMapImages[map] || "de_dust2.jpg";
        const label = csMapLabels[map] || map;

        const card = document.createElement('div');
        card.className = `map-card ${isMyVote ? 'voted' : ''}`;
        
        card.style.position = 'relative';
        card.style.borderRadius = '10px';
        card.style.overflow = 'hidden';
        card.style.cursor = 'pointer';
        card.style.border = isMyVote ? '2px solid #00ff99' : '1px solid rgba(255,255,255,0.1)';
        card.style.transition = 'transform 0.2s';
        
        card.innerHTML = `
            <img src="img/cs/maps/${imgName}" alt="${map}" style="width: 100%; height: 100px; object-fit: cover; display: block;" onerror="this.src='img/cs/maps/de_dust2.jpg'">
            <div style="background: rgba(22, 27, 34, 0.9); padding: 8px; text-align: center;">
                <h3 style="font-size: 0.9em; margin-bottom: 5px; color: ${isMyVote ? '#00ff99' : 'white'};">${label}</h3>
                <div style="font-size: 0.8em; color: #8b949e;">
                    <i class="fas fa-vote-yea"></i> ${votes}
                </div>
            </div>
            ${isMyVote ? '<div style="position: absolute; top: 5px; right: 5px; background: #00ff99; color: #161b22; width: 20px; height: 20px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.7em;"><i class="fas fa-check"></i></div>' : ''}
        `;

        card.onmouseover = () => card.style.transform = 'scale(1.05)';
        card.onmouseout = () => card.style.transform = 'scale(1)';
        card.onclick = () => voteCsMap(map);

        grid.appendChild(card);
    });
}

$(document).ready(function() {
    if (document.getElementById('csMapGrid')) {
        loadCsVotes();
        setInterval(loadCsVotes, 5000);
    }
});
