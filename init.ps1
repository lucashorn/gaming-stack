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

# Preenche SERVER_IP no .env com o IP da máquina, se ainda estiver vazio.
$envText = Get-Content ".env" -Raw
if ($envText -match "(?m)^SERVER_IP=\s*$") {
    $ip = (Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue |
           Where-Object { $_.IPAddress -notlike "127.*" -and $_.IPAddress -notlike "169.254.*" -and $_.InterfaceAlias -notlike "*WSL*" -and $_.InterfaceAlias -notlike "*vEthernet*" } |
           Select-Object -First 1).IPAddress
    if ($ip) {
        $envText = $envText -replace "(?m)^SERVER_IP=\s*$", "SERVER_IP=$ip"
        [IO.File]::WriteAllText((Join-Path $PWD ".env"), $envText)
        Write-Host "SERVER_IP preenchido automaticamente com $ip (confira no .env)."
    }
}

Write-Host "OK. Próximos passos:"
Write-Host "  1) Edite o .env: RCON_PASSWORD, ADMIN_PASSWORD, SERVER_IP e os opcionais"
Write-Host "  2) docker compose -f docker-compose.yml -f docker-compose.desktop.yml up -d --build"
