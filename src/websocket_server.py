import asyncio
import json
from src.config import APPLICATION_ID, COMMANDS, WS_PORT
from datetime import datetime
from websockets.asyncio.server import serve

websocket_clients = set()

async def websocket_handler(websocket):
    websocket_clients.add(websocket)
    print_log(f"Cliente WebSocket conectado ({len(websocket_clients)} clientes)")
    try:
        async for message in websocket:
            data = json.loads(message)
            if data.get("devEui") and data.get("valveStatus"):
                print_log(f"Actualizando estado de la válvula para {data['devEui']} a {data['valveStatus']}")
                await update_device_valve_status(data["devEui"], data["valveStatus"])
    except Exception as e:
        print_log(f"Error inesperado: {e}")
    finally:
        websocket_clients.remove(websocket)
        print_log("Cliente WebSocket desconectado")

async def websocket_server():
    """Inicia el servidor WebSocket"""
    async with serve(websocket_handler, "0.0.0.0", WS_PORT, ping_interval=20, ping_timeout=20) as server:
        print_log(f"Servidor WebSocket iniciado en ws://localhost:{WS_PORT}")
        await server.serve_forever()
        await asyncio.Future()  # Mantener el servidor en ejecución

async def update_device_valve_status(devEui, valveStatus):
    """Encola un comando de válvula y lo publica hacia el LNS.

    El dispositivo es LoRaWAN Clase A: el comando queda en cola en el LNS
    y solo se entrega en la ventana de recepción que sigue al próximo
    uplink del medidor (hasta 12h). Por eso se registra como 'pending' y
    se resuelve (confirmed/failed) cuando llega ese uplink, comparando el
    estado reportado contra el solicitado (ver database._resolve_pending_command).
    """
    from src.database import record_valve_command
    sent_at = record_valve_command(devEui, valveStatus)

    topic = f"application/{APPLICATION_ID}/device/{devEui}/command/down"
    payload = {
        "devEui": devEui,
        "confirmed": True,
        "fPort": 26,
        "data": COMMANDS[valveStatus],
    }
    # Publicar el mensaje MQTT
    from src.mqtt_client import publish_message
    publish_message(topic, json.dumps(payload))

    # Confirmar a todos los clientes conectados que el comando quedó en cola
    if websocket_clients:
        ack = json.dumps({
            "devEui": devEui,
            "commandQueued": True,
            "pendingValveStatus": valveStatus,
            "commandSentAt": sent_at,
            "commandResult": "pending",
        })
        await asyncio.gather(*(c.send(ack) for c in websocket_clients), return_exceptions=True)

def print_log(message):
    """Imprime un mensaje en la consola."""
    # formato: [HH:MM:SS] mensaje 
    print(f"[{datetime.now().strftime('%H:%M:%S')}][ws] {message}")