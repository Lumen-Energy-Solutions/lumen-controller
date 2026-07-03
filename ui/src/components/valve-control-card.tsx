import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Switch } from "@/components/ui/switch"
import { Badge } from "@/components/ui/badge"
import { DropletIcon, MapPinIcon, EditIcon, Clock, AlertTriangle, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { IValve } from "@/interfaces"


interface ValveControlCardProps {
  valve: IValve
  onToggle: () => void
  onEdit: () => void
}

function formatRelative(ts?: number | null) {
  if (!ts) return ""
  const diffMs = Date.now() - ts
  const minutes = Math.floor(diffMs / 60000)
  if (minutes < 1) return "hace instantes"
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  return `hace ${days} d`
}

export default function ValveControlCard({ valve, onToggle, onEdit }: ValveControlCardProps) {
  const isPending = valve.commandResult === "pending"
  const isFailed = valve.commandResult === "failed"
  const isConfirmed = valve.commandResult === "confirmed"

  return (
    <Card
      className={`transition-all duration-300 ${valve.status ? "border-sky-500 shadow-sky-100 shadow-md" : "border-gray-200"}`}
    >
      <CardHeader className="pb-2">
        <div className="flex justify-between items-start">
          <div className="flex items-center gap-2">

            <CardTitle className="text-lg font-medium">{valve.name}</CardTitle>
          </div>
          <div className="flex items-center gap-2">

          {valve.batteryLevel && (
              <Badge variant="default" className="bg-neutral-100 text-neutral-600 text-xs">
                {parseInt(valve.batteryLevel.toString())}%
              </Badge>
            )}
              <Badge
            variant="default"
            className={`text-xs ${new Date().getTime() - new Date(valve.lastUpdate || '').getTime() > 86400000 ? "bg-red-500 text-white" : "bg-green-500 text-white"}`}
          >
            {new Date().getTime() - new Date(valve.lastUpdate || '').getTime() > 86400000 ? "Offline" : "Online"}
          </Badge>
            <Badge
              variant={valve.status ? "default" : "outline"}
              className={valve.status ? "bg-sky-500 hover:bg-sky-600" : ""}
            >
              {valve.status ? "ON" : "OFF"}
            </Badge>

          </div>
        </div>
        <div className="flex items-center text-sm text-muted-foreground">
          <MapPinIcon className="h-3 w-3 mr-1" />
          {valve.location}
        </div>

      </CardHeader>
      <CardContent>
        <div className="flex flex-col items-center justify-center py-4 gap-2">
          <div
            className={`relative w-24 h-24 rounded-full flex items-center justify-center ${valve.status ? "bg-sky-100" : "bg-gray-100"}`}
          >
            <DropletIcon className={`h-12 w-12 ${valve.status ? "text-sky-500" : "text-gray-400"}`} />
            {valve.status && <div className="absolute inset-0 rounded-full animate-ping bg-sky-400 opacity-20"></div>}

          </div>

          {isPending && (
            <div className="flex flex-col items-center gap-1 bg-amber-50 border border-amber-200 rounded-md px-3 py-2 text-center max-w-[220px]">
              <div className="flex items-center gap-2 text-amber-700">
                <span className="relative flex h-2 w-2 shrink-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-amber-500"></span>
                </span>
                <Clock className="h-4 w-4" />
                <span className="text-xs font-medium">
                  Comando "{valve.pendingValveStatus === "open" ? "Abrir" : "Cerrar"}" en cola
                </span>
              </div>
              <span className="text-[11px] text-amber-600">
                Se aplicará en el próximo reporte del medidor (hasta 12h). Enviado {formatRelative(valve.commandSentAt)}.
              </span>
            </div>
          )}

          {isFailed && (
            <div className="flex flex-col items-center gap-1 bg-red-50 border border-red-200 rounded-md px-3 py-2 text-center max-w-[220px]">
              <div className="flex items-center gap-2 text-red-700">
                <AlertTriangle className="h-4 w-4" />
                <span className="text-xs font-medium">El comando no llegó</span>
              </div>
              <span className="text-[11px] text-red-600">
                El medidor reportó sin cambios en su último aviso.
              </span>
              <Button size="sm" variant="destructive" className="mt-1 h-7 text-xs" onClick={onToggle}>
                Reintentar
              </Button>
            </div>
          )}

          {isConfirmed && (
            <div className="flex items-center gap-1 text-emerald-600 text-[11px]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Comando confirmado {formatRelative(valve.commandResolvedAt)}</span>
            </div>
          )}

          <div className="flex flex-col items-center gap-1">
            <span className="text-3xl font-medium">{valve.waterCount} <span className="text-sm">m³</span></span>
            <span className="text-xs text-muted-foreground">Consumo total</span>
          </div>

        </div>
      </CardContent>
      <CardFooter className="flex  flex-col items-start pt-0 gap-5">
        <div className="flex justify-between items-center w-full">
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onEdit} className="flex items-center gap-1">
              <EditIcon className="h-3 w-3" />
              <span>Editar</span>
            </Button>

          </div>
          <div className="flex items-center gap-2">

            <Switch
              disabled={isPending}
              checked={valve.status}
              onCheckedChange={onToggle}
              className={cn("data-[state=checked]:bg-sky-500", isPending && "opacity-70 pointer-events-none")}
            />

          </div>
        </div>
        <div className="flex justify-start items-center text-xs text-neutral-400 ">
          <Clock className="h-3 w-3 mr-1" />
          Ult. actualización: {valve.lastUpdate ? new Date(valve.lastUpdate).toLocaleString() : "Nunca"}
        </div>
      </CardFooter>

    </Card>
  )
}
