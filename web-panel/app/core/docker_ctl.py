import subprocess

DOCKER_SOCK = "/var/run/docker.sock"

def docker_action(container_name, action):
    """Envia start/stop/restart pra um container via socket do Docker. Retorna True se OK (ou já no estado pedido)."""
    if not container_name:
        return False
    try:
        result = subprocess.run(
            ["curl", "-s", "-o", "/dev/null", "-w", "%{http_code}",
             "--unix-socket", DOCKER_SOCK, "-X", "POST",
             f"http://localhost/containers/{container_name}/{action}"],
            capture_output=True, text=True, timeout=15
        )
        return result.stdout.strip() in ("204", "304")
    except Exception:
        return False
