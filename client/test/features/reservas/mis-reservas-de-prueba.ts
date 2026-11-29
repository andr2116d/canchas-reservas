import type { MisReservas, ReservaEnMiLista } from "@/features/reservas/servicios/reservas";

export function unaReservaEnMiLista(cambios: Partial<ReservaEnMiLista> = {}): ReservaEnMiLista {
  return {
    codigo: "7K3Q9X",
    estado: "CONFIRMADA",
    cancha: { nombre: "Cancha 1", tipo: "FUTBOL_5", tieneIluminacion: true },
    fecha: "2026-11-29",
    desde: "19:00",
    hasta: "20:00",
    precio: "80.00",
    saldo: "40.00",
    ...cambios,
  };
}

/** Una próxima y una del historial, en la primera página. */
export function misReservasDePrueba(cambios: Partial<MisReservas> = {}): MisReservas {
  return {
    proximas: [unaReservaEnMiLista()],
    historial: { reservas: [unaReservaEnMiLista({ codigo: "4MZP8R", estado: "FINALIZADA", fecha: "2026-11-20", saldo: "0.00" })], total: 1, pagina: 1, porPagina: 10 },
    ahora: "2026-11-28T15:00:00.000Z",
    proximoCambio: "2026-11-30T01:00:00.000Z",
    ...cambios,
  };
}
