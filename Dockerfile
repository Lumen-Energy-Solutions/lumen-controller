#############################
# Etapa 1: Compilar React
#############################
FROM node:20-bookworm AS frontend

# Puerto de la API/WebSocket que el frontend compilado debe usar. Default =
# puertos de producción, así una build sin --build-arg se comporta igual que
# siempre. Un ambiente de pruebas expuesto en otros puertos de host DEBE
# pasar estos build-args, o su UI terminará hablando con producción.
ARG VITE_API_PORT=5000
ARG VITE_WS_PORT=8765
ENV VITE_API_PORT=$VITE_API_PORT
ENV VITE_WS_PORT=$VITE_WS_PORT

WORKDIR /app/ui

# Copiar archivos de dependencias
COPY ui/package*.json ./

# Si usas pnpm
RUN npm install -g pnpm
RUN pnpm install

# Copiar el resto del frontend
COPY ui .

# Compilar
RUN pnpm build


#############################
# Etapa 2: Backend Python
#############################
FROM python:3.9-slim

# Dependencias del sistema
RUN apt-get update && apt-get install -y \
    libsqlite3-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Instalar dependencias de Python
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copiar backend
COPY . .

# Copiar el frontend ya compilado
COPY --from=frontend /app/ui/dist ./ui/dist

EXPOSE 1883
EXPOSE 4173
EXPOSE 8765

CMD ["python", "main.py"]
