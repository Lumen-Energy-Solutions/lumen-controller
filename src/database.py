import sqlite3
from src.config import APPLICATION_ID, ENVIRONMENT, DB_CONNECTION
import os
import bcrypt
from datetime import datetime
# crear carpeta database si no existe
if ENVIRONMENT == "development" and not os.path.exists("./data"):
    os.makedirs("./data")

# Conectar a la base de datos SQLite
conn = sqlite3.connect(DB_CONNECTION, check_same_thread=False)
cursor = conn.cursor()

# Crear la tabla si no existe
cursor.execute(
    """
CREATE TABLE IF NOT EXISTS devices (
    devEui TEXT PRIMARY KEY,
    valveStatus TEXT,
    applicationId TEXT,
    name TEXT,
    location TEXT,
    lastUpdate TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    batteryLevel DECIMAL(10, 2),
    waterCount DECIMAL(5, 2)
)
"""
)

# Columnas para rastrear comandos de válvula en curso (dispositivo LoRaWAN
# Clase A: el comando queda en cola en el LNS hasta el próximo uplink).
# ALTER TABLE ... ADD COLUMN no soporta IF NOT EXISTS en SQLite, por eso
# se intenta y se ignora el error si la columna ya existe (bases de datos
# creadas antes de este cambio).
for _column, _coltype in [
    ("pendingValveStatus", "TEXT"),
    ("commandSentAt", "INTEGER"),
    ("commandResult", "TEXT"),
    ("commandResolvedAt", "INTEGER"),
]:
    try:
        cursor.execute(f"ALTER TABLE devices ADD COLUMN {_column} {_coltype}")
    except sqlite3.OperationalError:
        pass

# Historial de comandos enviados por válvula, para trazabilidad
cursor.execute(
    """
CREATE TABLE IF NOT EXISTS valve_commands (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    devEui TEXT NOT NULL,
    requestedStatus TEXT NOT NULL,
    sentAt INTEGER NOT NULL,
    resolvedAt INTEGER,
    result TEXT NOT NULL DEFAULT 'pending'
)
"""
)


# Crear la tabla users si no existe
cursor.execute(
    """
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    password TEXT NOT NULL,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
)
"""
)

conn.commit()



def update_device(devEui, data, control_code):
    # TIMESTAMP IN MS
    CURRENT_TIMESTAMP = int(datetime.now().timestamp() * 1000)
    if control_code == 129:
        # Insertar o actualizar el último telemetry por dispositivo
        cursor.execute(
            f"""
            INSERT INTO devices (
                devEui,valveStatus,
                applicationId, lastUpdate, batteryLevel, waterCount, name
            ) VALUES (?, ? , ? , {CURRENT_TIMESTAMP}, ? , ? , ?)
            ON CONFLICT(devEui) DO UPDATE SET
                valveStatus = excluded.valveStatus,
                applicationId = excluded.applicationId,
                lastUpdate = {CURRENT_TIMESTAMP},
                batteryLevel = excluded.batteryLevel,
                waterCount = excluded.waterCount,
                name = excluded.name
            """,
            (
                devEui,
                data.get("valveStatus"),
                APPLICATION_ID,
                data.get("batteryPercentage"),
                data.get("waterCount"),
                data.get("name")
            ),
        )
    elif control_code == 132:
        # Insertar o actualizar el último telemetry por dispositivo
        cursor.execute(
            f"""
            INSERT INTO devices (
                devEui,valveStatus,lastUpdate
            ) VALUES (?, ? , {CURRENT_TIMESTAMP})
            ON CONFLICT(devEui) DO UPDATE SET
                valveStatus = excluded.valveStatus,
                lastUpdate = {CURRENT_TIMESTAMP}
            """,
            (devEui, data.get("valveStatus")),
        )

    reported_status = data.get("valveStatus")
    if reported_status is not None:
        _resolve_pending_command(devEui, reported_status, CURRENT_TIMESTAMP)

    conn.commit()

    cursor.execute(
        "SELECT pendingValveStatus, commandSentAt, commandResult, commandResolvedAt FROM devices WHERE devEui = ?",
        (devEui,),
    )
    row = cursor.fetchone()
    pending_status, command_sent_at, command_result, command_resolved_at = row if row else (None, None, None, None)

    return {
        "lastUpdate": CURRENT_TIMESTAMP,
        "pendingValveStatus": pending_status,
        "commandSentAt": command_sent_at,
        "commandResult": command_result,
        "commandResolvedAt": command_resolved_at,
    }


def _resolve_pending_command(devEui, reported_status, ts):
    """Compara el estado reportado por el uplink contra el último comando
    pendiente. Si coincide, el comando se aplicó; si no, se marca como
    fallido para que la UI ofrezca reintentar."""
    cursor.execute(
        "SELECT pendingValveStatus, commandResult FROM devices WHERE devEui = ?",
        (devEui,),
    )
    row = cursor.fetchone()
    if not row:
        return
    pending_status, command_result = row
    if command_result != "pending" or pending_status is None:
        return

    result = "confirmed" if reported_status == pending_status else "failed"
    cursor.execute(
        "UPDATE devices SET commandResult = ?, commandResolvedAt = ? WHERE devEui = ?",
        (result, ts, devEui),
    )
    cursor.execute(
        "SELECT id FROM valve_commands WHERE devEui = ? AND result = 'pending' ORDER BY sentAt DESC LIMIT 1",
        (devEui,),
    )
    cmd_row = cursor.fetchone()
    if cmd_row:
        cursor.execute(
            "UPDATE valve_commands SET result = ?, resolvedAt = ? WHERE id = ?",
            (result, ts, cmd_row[0]),
        )


def record_valve_command(devEui, requestedStatus):
    """Registra un comando de válvula enviado por el usuario como 'pending'.
    Se resuelve (confirmed/failed) cuando llega el siguiente uplink del
    dispositivo, ver _resolve_pending_command."""
    sent_at = int(datetime.now().timestamp() * 1000)
    cursor.execute(
        "INSERT INTO valve_commands (devEui, requestedStatus, sentAt, result) VALUES (?, ?, ?, 'pending')",
        (devEui, requestedStatus, sent_at),
    )
    cursor.execute(
        """UPDATE devices SET pendingValveStatus = ?, commandSentAt = ?, commandResult = 'pending', commandResolvedAt = NULL
           WHERE devEui = ?""",
        (requestedStatus, sent_at, devEui),
    )
    conn.commit()
    return sent_at

def create_default_admin():
    # Verificar si hay al menos un usuario en la tabla
    cursor.execute("SELECT COUNT(*) FROM users")
    user_count = cursor.fetchone()[0]

    if user_count == 0:
        admin_username = "admin"
        admin_password = "admin"  # Contraseña por defecto
        admin_email = "admin@example.com"
        admin_name = "Administrator"

        # Hashear la contraseña
        hashed_password = bcrypt.hashpw(admin_password.encode("utf-8"), bcrypt.gensalt())

        # Insertar usuario admin
        cursor.execute(
            "INSERT INTO users (username, password, name, email) VALUES (?, ?, ?, ?)",
            (admin_username, hashed_password.decode("utf-8"), admin_name, admin_email),
        )
        conn.commit()
        print("Usuario admin creado exitosamente.")
    else:
        print("Ya existen usuarios en la base de datos. No se creará el usuario admin.")

# Crear el usuario por defecto solo si no hay usuarios
create_default_admin()