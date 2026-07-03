// Puertos del backend, configurables en build-time via VITE_API_PORT / VITE_WS_PORT
// (ver Dockerfile). El default es el puerto de producción: si no se pasan estas
// variables al build, el comportamiento es idéntico al de siempre.
//
// Esto existe porque el frontend se sirve en un puerto (p.ej. 4173) distinto al
// de la API/WebSocket (p.ej. 5000/8765); un ambiente de pruebas expuesto en otro
// puerto (p.ej. 4174) necesita que su JS apunte a SU PROPIA API/WS (p.ej. 5001/8766),
// no a las de producción.
const API_PORT = import.meta.env.VITE_API_PORT || 5000
const WS_PORT = import.meta.env.VITE_WS_PORT || 8765

export const API_BASE = `http://${window.location.hostname}:${API_PORT}`
export const WS_BASE = `ws://${window.location.hostname}:${WS_PORT}`
