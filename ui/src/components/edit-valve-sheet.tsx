"use client"

import { useEffect, useState } from "react"
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetFooter } from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { Input } from "@/components/ui/input"
import axios from "axios"
import { LockIcon, LockOpen, Trash, Clock, CheckCircle2, XCircle } from "lucide-react"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "./ui/alert-dialog"
import { ScrollArea } from "./ui/scroll-area"
import { IValveCommand } from "@/interfaces"
import { API_BASE } from "@/lib/api"

interface Valve {
  name: string
  status: boolean
  location: string
  devEui: string
  applicationId: string
  isLoading?: boolean
  pendingValveStatus?: "open" | "closed" | null
  commandResult?: "pending" | "confirmed" | "failed" | null
}

interface EditValveSheetProps {
  valve: Valve | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onSave: (id: string, name: string, location: string, status: boolean) => void
  onDelete: (id: string) => void
  onToggle: (id: string, status: boolean) => void
}

export function EditValveSheet({ valve, open, onOpenChange, onSave, onDelete, onToggle }: EditValveSheetProps) {
  const [name, setName] = useState(valve?.name || "")
  const [location, setLocation] = useState(valve?.location || "")
  const [commands, setCommands] = useState<IValveCommand[]>([])
  const [loadingCommands, setLoadingCommands] = useState(false)

  // Update state when valve changes
  useEffect(() => {
    if (valve) {
      setName(valve.name)
      setLocation(valve.location)
    }
  }, [valve])

  // Cargar historial de comandos al abrir el panel de una válvula
  useEffect(() => {
    if (open && valve) {
      setLoadingCommands(true)
      axios
        .get(`${API_BASE}/devices/${valve.devEui}/commands`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("jwt")}` },
        })
        .then((res) => setCommands(res.data.commands ?? []))
        .catch(() => setCommands([]))
        .finally(() => setLoadingCommands(false))
    }
  }, [open, valve?.devEui])

  const handleSave = async () => {
    if (valve) {
      const response = await axios.patch(`${API_BASE}/devices`, {
        name: name,
        location: location,
        valveStatus: valve.status ? "open" : "closed",
        devEui: valve.devEui,
      }, {
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("jwt")}`,
        },
      })

      if (response.status === 200) {
        onSave(valve.devEui, name, location, valve.status)
        onOpenChange(false)
      }


    }
  }

  const handleDelete = async () => {
    if (valve) {
      const response = await axios.delete(`${API_BASE}/devices`, {
        data: {
          devEui: valve.devEui,
        },
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${localStorage.getItem("jwt")}`,
        },
      }
    )

      if (response.status === 200) {
        onOpenChange(false)
        onDelete(valve.devEui)
      }
    }
  }


  return (
    <Sheet open={open} onOpenChange={onOpenChange}  >
      <SheetContent className="px-7 ">
        <ScrollArea className="h-full w-full ">
          <SheetHeader>
            <SheetTitle className="">Editar Válvula</SheetTitle>
          </SheetHeader>
          <div className="grid gap-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Nombre</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="location">Ubicación</Label>
              <Input id="location" value={location} onChange={(e) => setLocation(e.target.value)}  />
            </div>
            <div className="space-y-2">
              <Label htmlFor="devEui">Device EUI</Label>
              <Input id="devEui" value={valve?.devEui || ""} disabled className="bg-muted" />
              <p className="text-xs text-muted-foreground">Identificador único del dispositivo</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="applicationId">ID de Aplicación</Label>
              <Input id="applicationId" value={valve?.applicationId || ""} disabled className="bg-muted" />
              <p className="text-xs text-muted-foreground">
                Identificador de la aplicación que gestiona este dispositivo
              </p>
            </div>

            {valve?.commandResult === "pending" && (
              <div className="flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-700">
                <Clock className="h-4 w-4 shrink-0" />
                <p className="text-xs">
                  Comando "{valve.pendingValveStatus === "open" ? "Abrir" : "Cerrar"}" en cola. El medidor solo reporta
                  cada 12h, así que puede tardar hasta ese tiempo en aplicarse.
                </p>
              </div>
            )}

            {/* cambiar estado de la valvula manualmente */}
            <div className="space-y-2">
              <Label htmlFor="status">Comandos</Label>
              <div className="flex items-center gap-2">
                <Button
                variant={'outline'}
                  onClick={() => {
                    if (valve) {
                      onToggle(valve.devEui, false)
                    }
                  }}
                  disabled={valve?.commandResult === "pending"}
                >
                  <LockOpen className="h-4 w-4" />
                  Abrir
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    if (valve) {
                      onToggle(valve.devEui, true)
                    }
                  }}
                  disabled={valve?.commandResult === "pending"}
                >
                  <LockIcon className="h-4 w-4" />
                  Cerrar
                </Button>
              </div>
              <p className="text-xs text-muted-foreground">
                Envía un comando para abrir o cerrar la válvula. Al ser un dispositivo LoRaWAN Clase A, el comando
                queda en cola y se entrega hasta el próximo reporte del medidor (cada 12h aprox.), no de forma instantánea.
              </p>
            </div>

            <div className="space-y-2">
              <Label>Historial de Comandos</Label>
              {loadingCommands && <p className="text-xs text-muted-foreground">Cargando...</p>}
              {!loadingCommands && commands.length === 0 && (
                <p className="text-xs text-muted-foreground">Aún no se han enviado comandos a esta válvula.</p>
              )}
              <div className="flex flex-col gap-2">
                {commands.map((cmd) => (
                  <div key={cmd.id} className="flex items-center justify-between text-xs border rounded-md px-2 py-1.5">
                    <div className="flex items-center gap-2">
                      {cmd.result === "pending" && <Clock className="h-3.5 w-3.5 text-amber-500 shrink-0" />}
                      {cmd.result === "confirmed" && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500 shrink-0" />}
                      {cmd.result === "failed" && <XCircle className="h-3.5 w-3.5 text-red-500 shrink-0" />}
                      <span>{cmd.requestedStatus === "open" ? "Abrir" : "Cerrar"}</span>
                    </div>
                    <div className="text-right text-muted-foreground">
                      <div>Enviado: {new Date(cmd.sentAt).toLocaleString()}</div>
                      {cmd.resolvedAt && (
                        <div>
                          {cmd.result === "confirmed" ? "Confirmado" : "Falló"}: {new Date(cmd.resolvedAt).toLocaleString()}
                        </div>
                      )}
                      {!cmd.resolvedAt && cmd.result === "pending" && <div>Esperando próximo reporte...</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>


          </div>
          <SheetFooter className="pt-4">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="outline" >
                  <Trash className="h-4 w-4 mr-2" />
                  Eliminar Válvula
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>¿Estas seguro que deseas eliminar?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta acción no se puede deshacer. Todos los datos asociados a esta válvula serán eliminados.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDelete}>Continuar</AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button onClick={handleSave}>Guardar Cambios</Button>

          </SheetFooter>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  )
}
