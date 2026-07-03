import asyncio
import threading
from src.mqtt_client import connect_mqtt, start_mqtt, process_mqtt_messages, set_queue
from src.websocket_server import websocket_server
from src.api_server import start_flask  # Importamos la función que arrancará Flask
from src.static_server import start_static_server  # Sirve el frontend compilado (ui/dist)

async def main():
    """Ejecuta MQTT, WebSocket y API Flask en paralelo"""
    loop = asyncio.get_running_loop()
    mqtt_message_queue = asyncio.Queue()

    set_queue(mqtt_message_queue, loop)

    connect_mqtt()  # Conectar al broker antes de iniciar MQTT

    # Iniciar Flask en un hilo separado
    flask_thread = threading.Thread(target=start_flask, daemon=True)
    flask_thread.start()

    # Iniciar el servidor del frontend (puerto 4173) en otro hilo
    static_thread = threading.Thread(target=start_static_server, daemon=True)
    static_thread.start()

    # Ejecutar las tareas de MQTT y WebSocket en paralelo
    await asyncio.gather(
        start_mqtt(),
        websocket_server(),
        process_mqtt_messages(mqtt_message_queue),
    )

if __name__ == "__main__":
    asyncio.run(main())
