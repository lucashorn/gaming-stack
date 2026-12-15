# Prepara as pastas/arquivos que o docker-compose monta como volume (Windows PowerShell).
# Se um arquivo montado não existir, o Docker cria uma PASTA no lugar.
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

foreach ($d in "data/web/avatars","data/urt/q3ut4/logs","data/css/cstrike/logs","data/css/cstrike/addons","web-panel/app/cstrike/maps") {
    New-Item -ItemType Directory -Force -Path $d | Out-Null
}
function Ensure($path, $content) { if (-not (Test-Path $path)) { [IO.File]::WriteAllText((Join-Path $PWD $path), $content) } }

Ensure "data/web/urban.db" ""
Ensure "data/web/votes.db" ""
Ensure "data/web/votes.json" "[]"
Ensure "data/web/cs_votes.json" "[]"
Ensure "data/web/kills_stats.json" "{}"
Ensure "data/web/cs_stats.json" "{}"
Ensure "data/css/cstrike/cfg/boot_map.txt" "de_dust2"
if (-not (Test-Path ".env")) { Copy-Item ".env.example" ".env" }

Write-Host "OK. Próximos passos:"
Write-Host "  1) Edite .env (RCON_PASSWORD) e as senhas em data/*/server.cfg"
Write-Host "  2) Edite sv_downloadurl em data/css/cstrike/cfg/server.cfg"
Write-Host "  3) docker compose -f docker-compose.yml -f docker-compose.desktop.yml up -d --build"
