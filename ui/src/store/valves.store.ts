import { IValve } from '@/interfaces';
import { create } from 'zustand';
import axios from 'axios';
import { API_BASE } from '@/lib/api';


interface ValvesStore {
  valves: IValve[];
  fetchValves: () => Promise<void>;
  patchValve: (devEui: string, patch: Partial<IValve>) => void;
  setValves: (valves: IValve[]) => void;
}

export const useValveStore = create<ValvesStore>((set) => ({
  valves: [],

  fetchValves: async () => {
    try {
      const response = await axios.get(`${API_BASE}/devices`, {
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('jwt')}`,
        },
      });
      const parsedData: IValve[] = response.data.devices?.map((valve: any) => ({
        name: valve.name ?? valve.devEui,
        status: valve.valveStatus === 'open',
        location: valve.location ?? 'Ubicación desconocida',
        devEui: valve.devEui,
        applicationId: valve.applicationId,
        lastUpdate: valve.lastUpdate,
        batteryLevel: valve.batteryLevel,
        waterCount: parseFloat(valve.waterCount) || 0,
        pendingValveStatus: valve.pendingValveStatus ?? null,
        commandSentAt: valve.commandSentAt ?? null,
        commandResult: valve.commandResult ?? null,
        commandResolvedAt: valve.commandResolvedAt ?? null,
        isLoading: valve.commandResult === 'pending',
        startedAt: valve.commandSentAt ? new Date(valve.commandSentAt) : null,
      }));

      set({ valves: parsedData });

    } catch (error) {
      console.error('Error fetching valves:', error);
    }
  },

  // Aplica un parche parcial a una válvula puntual (usado por los mensajes
  // de WebSocket: ack de comando en cola y telemetría entrante).
  patchValve: (devEui, patch) => {
    set((state) => ({
      valves: state.valves.map((valve) =>
        valve.devEui === devEui ? { ...valve, ...patch } : valve
      ),
    }));
  },

  setValves: (valves) => set({ valves }),
}));
