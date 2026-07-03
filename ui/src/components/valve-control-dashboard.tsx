import { useEffect, useMemo, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { SearchIcon } from "lucide-react"
import ValveControlCard from "./valve-control-card"
import { EditValveSheet } from "./edit-valve-sheet"
import { useWebSocket } from "@/hooks/use-websocket"
import { IValve } from "@/interfaces"
import {useValveStore} from '@/store/valves.store'
import { WS_BASE } from "@/lib/api"

export default function ValveControlDashboard() {
  const {
    fetchValves,
    valves,
    patchValve,
    setValves

  } = useValveStore(state => state)
  const [editSheetOpen, setEditSheetOpen] = useState(false)
  const [currentValve, setCurrentValve] = useState<IValve | null>(null)
  const [search, setSearch] = useState("")
  const { sendMessage } = useWebSocket(`${WS_BASE}/`, (data) => {
    // Ack: el comando quedó encolado en el LNS (aún no llegó al dispositivo)
    if (data.commandQueued) {
      patchValve(data.devEui, {
        pendingValveStatus: data.pendingValveStatus,
        commandSentAt: data.commandSentAt,
        commandResult: "pending",
        commandResolvedAt: null,
        isLoading: true,
      })
      return
    }
    // Telemetría real del dispositivo (reporte periódico cada ~12h)
    if (data.controlCode === 129 || data.controlCode === 132) {
      patchValve(data.devEui, {
        status: data.valveStatus === "open",
        lastUpdate: data.lastUpdate,
        pendingValveStatus: data.pendingValveStatus ?? null,
        commandResult: data.commandResult ?? null,
        commandResolvedAt: data.commandResolvedAt ?? null,
        isLoading: data.commandResult === "pending",
      })
    }
  });


  useEffect(() => {
   (async () => {
      await fetchValves()
    }
   )()
  }, [])

  const filteredValves = useMemo(() => {
    const query = search.trim().toLowerCase()
    if (!query) return valves
    return valves.filter((valve) =>
      [valve.name, valve.location, valve.devEui]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(query))
    )
  }, [valves, search])

  const toggleValve = (id: string, valveStatus: boolean) => {
    const requested = valveStatus ? "closed" : "open";
    const message = { devEui: id, valveStatus: requested };

    try {
      const sent = sendMessage(message);
      if (sent) {
        // Optimista: mientras llega el ack del servidor, refleja que el
        // comando se está encolando (no que ya se aplicó).
        patchValve(id, {
          pendingValveStatus: requested,
          commandResult: "pending",
          commandSentAt: Date.now(),
          commandResolvedAt: null,
          isLoading: true,
          startedAt: new Date(),
        })
      }
    } catch (error) {
      console.error("Error al enviar mensaje WebSocket:", error);
    }
  };

  const handleEdit = (valve: IValve) => {
    setCurrentValve(valve)
    setEditSheetOpen(true)
  }

  const handleSaveEdit = (id: string, name: string, location: string, status: boolean) => {
    setValves(valves.map((valve) => (valve.devEui === id ? { ...valve, name, location, status } : valve)))
  }

  const handleDelete = (id: string) => {
    setValves(valves.filter((valve) => valve.devEui !== id))
  }

  return (
    <div className="max-w-7xl mx-auto">
      <Card className="mb-4">
        <CardHeader>
          <CardTitle>Estado del Sistema</CardTitle>
          <CardDescription>Resumen del sistema de control de agua</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-2">
            <div className="flex justify-between items-center">
              <span>Válvulas Activas:</span>
              <span className="font-medium">
                {valves.filter((v) => v.status).length} / {valves.length}
              </span>
            </div>
            <div className="flex justify-between items-center">
              <span>Estado del Sistema:</span>
              <span className="font-medium text-green-600">En línea</span>
            </div>
          </div>
        </CardContent>
      </Card>
      <div className="relative mb-4 max-w-sm">
        <SearchIcon className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar por nombre, ubicación o devEui..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8"
        />
      </div>
      <Tabs defaultValue="all" className="mb-8">
        <TabsList>
          <TabsTrigger  value="all">Todas las Válvulas</TabsTrigger>
          <TabsTrigger value="active">Abiertas</TabsTrigger>
          <TabsTrigger value="inactive">Cerradas</TabsTrigger>
        </TabsList>
        <TabsContent value="all">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredValves.map((valve) => (
              <ValveControlCard
                key={valve.devEui}
                valve={valve}
                onToggle={() => toggleValve(valve.devEui, valve.status)}
                onEdit={() => handleEdit(valve)}
              />
            ))}
          </div>
          {filteredValves.length === 0 && (
            <p className="text-sm text-muted-foreground py-8 text-center">No se encontraron válvulas.</p>
          )}
        </TabsContent>
        <TabsContent value="active">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredValves
              .filter((valve) => valve.status)
              .map((valve) => (
                <ValveControlCard
                  key={valve.devEui}
                  valve={valve}
                  onToggle={() => toggleValve(valve.devEui, valve.status)}
                  onEdit={() => handleEdit(valve)}
                />
              ))}
          </div>
        </TabsContent>
        <TabsContent value="inactive">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredValves
              .filter((valve) => !valve.status)
              .map((valve) => (
                <ValveControlCard
                  key={valve.devEui}
                  valve={valve}
                  onToggle={() => toggleValve(valve.devEui, valve.status)}
                  onEdit={() => handleEdit(valve)}
                />
              ))}
          </div>
        </TabsContent>
      </Tabs>



      {/* Edit Sheet */}
      <EditValveSheet
        valve={currentValve}
        open={editSheetOpen}
        onOpenChange={setEditSheetOpen}
        onSave={handleSaveEdit}
        onDelete={handleDelete}
        onToggle={toggleValve}
      />
    </div>
  )
}
