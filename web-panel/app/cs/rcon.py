import os
import socket
import struct
import time

RCON_IP = os.environ.get("CS_RCON_HOST", "127.0.0.1")
RCON_PORT = int(os.environ.get("CS_RCON_PORT", 27015))
RCON_PASSWORD = os.environ.get("CS_RCON_PASSWORD", os.environ.get("RCON_PASSWORD", "changeme"))

SERVERDATA_AUTH = 3
SERVERDATA_EXECCOMMAND = 2

def _create_packet(packet_id, packet_type, body):
    body_enc = body.encode("utf-8") + b'\x00\x00'
    size = 8 + len(body_enc)
    packet = struct.pack("<iii", size, packet_id, packet_type) + body_enc
    return packet

def _read_packet(sock):
    size_data = sock.recv(4)
    if not size_data:
        return None, None, None
    size = struct.unpack("<i", size_data)[0]
    payload = b""
    while len(payload) < size:
        payload += sock.recv(size - len(payload))
    packet_id, packet_type = struct.unpack("<ii", payload[:8])
    body = payload[8:-2].decode("utf-8", errors="replace")
    return packet_id, packet_type, body

def send_rcon(command, timeout=2.0):
    try:
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(timeout)
        sock.connect((RCON_IP, RCON_PORT))
        
        # Auth
        auth_packet = _create_packet(1, SERVERDATA_AUTH, RCON_PASSWORD)
        sock.sendall(auth_packet)
        
        # Le a resposta do SERVERDATA_RESPONSE_VALUE (descartada) e depois AUTH_RESPONSE
        _read_packet(sock) # Pode ser a resposta vazia ou outra coisa
        pid, ptype, body = _read_packet(sock)
        
        if pid == -1:
            sock.close()
            return "Falha na autenticação RCON"
            
        # Executa o comando
        cmd_packet = _create_packet(2, SERVERDATA_EXECCOMMAND, command)
        sock.sendall(cmd_packet)
        
        # Le a resposta
        pid, ptype, body = _read_packet(sock)
        sock.close()
        
        return body
    except Exception as e:
        return str(e)

def is_server_running():
    """Sonda o servidor via conexão TCP na porta do RCON (o processo srcds roda em outro container)."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.settimeout(1.0)
            sock.connect((RCON_IP, RCON_PORT))
        return True
    except Exception:
        return False
