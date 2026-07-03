export interface IValve {
  name: string
  status: boolean
  location: string
  devEui: string
  applicationId: string,
  isLoading?: boolean,
  lastUpdate?: string,
  batteryLevel?: number,
  waterCount: number,
  startedAt?: Date | null,
  // Comando en curso: dispositivo LoRaWAN Clase A, el comando queda en
  // cola en el LNS hasta el próximo uplink del medidor (hasta 12h).
  pendingValveStatus?: "open" | "closed" | null,
  commandSentAt?: number | null,
  commandResult?: "pending" | "confirmed" | "failed" | null,
  commandResolvedAt?: number | null,
}

export interface IValveCommand {
  id: number
  requestedStatus: "open" | "closed"
  sentAt: number
  resolvedAt: number | null
  result: "pending" | "confirmed" | "failed"
}
