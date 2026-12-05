import type { EstadoDelTurno, MapaDelDia, TurnoDelMapa } from "@/features/disponibilidad/servicios/disponibilidad";

function turno(desde: string, hasta: string, estados: [EstadoDelTurno, EstadoDelTurno], noche: boolean): TurnoDelMapa {
  return {
    desde,
    hasta,
    corto: false,
    franja: noche ? "NOCHE" : "DIA",
    precio: noche ? "80.00" : "60.00",
    adelanto: noche ? "40.00" : "30.00",
    // Lima es UTC−5: las 20:00 del 25 son la 01:00 del 26 en UTC.
    inicio: new Date(Date.UTC(2026, 10, 25, Number(desde.slice(0, 2)) + 5)).toISOString(),
    canchas: [
      { canchaId: 1, estado: estados[0] },
      { canchaId: 2, estado: estados[1] },
    ],
  };
}

/**
 * Un día abierto de 16:00 a 21:00 con dos canchas de fútbol 5 (la 2 sin luz) y una de
 * fútbol 7 sin tarifa. La noche empieza a las 18:00 y el adelanto es 50 %.
 */
export function mapaDePrueba(cambios: Partial<MapaDelDia> = {}): MapaDelDia {
  return {
    fecha: "2026-11-25",
    hoy: "2026-11-24",
    ultimaFecha: "2026-12-24",
    ahora: "2026-11-24T20:20:00.000Z",
    adelanto: 50,
    local: "ABIERTO",
    proximoCambio: null,
    tipos: [
      {
        tipo: "FUTBOL_5",
        estado: "CON_TURNOS",
        duracionDelTurnoHoras: 1,
        inicioDeLaNoche: "18:00",
        canchas: [
          { id: 1, nombre: "Cancha 1", tieneIluminacion: true },
          { id: 2, nombre: "Cancha 2", tieneIluminacion: false },
        ],
        turnos: [
          turno("16:00", "17:00", ["YA_EMPEZO", "OCUPADO"], false),
          turno("17:00", "18:00", ["DISPONIBLE", "PENDIENTE"], false),
          turno("18:00", "19:00", ["DISPONIBLE", "SIN_LUZ"], true),
          turno("19:00", "20:00", ["MANTENIMIENTO", "SIN_LUZ"], true),
          turno("20:00", "21:00", ["OCUPADO", "SIN_LUZ"], true),
        ],
      },
      { tipo: "FUTBOL_7", estado: "SIN_TARIFA", canchas: [{ id: 3, nombre: "Cancha 3", tieneIluminacion: true }] },
    ],
    ...cambios,
  };
}

function turnoLargo({ desde, hasta, franja, precio, corto = false }: Pick<TurnoDelMapa, "desde" | "hasta" | "franja" | "precio"> & { corto?: boolean }): TurnoDelMapa {
  return {
    desde,
    hasta,
    corto,
    franja,
    precio,
    adelanto: (Number(precio) / 2).toFixed(2),
    inicio: new Date(Date.UTC(2026, 10, 25, Number(desde.slice(0, 2)) + 5)).toISOString(),
    canchas: [
      { canchaId: 1, estado: "DISPONIBLE" },
      { canchaId: 2, estado: "OCUPADO" },
    ],
  };
}

/**
 * Turnos de 2 horas desde las 15:00 hasta el cierre a las 22:00, con la noche desde las 18:00:
 * el de 17:00 cruza a la noche y el de 21:00 es el turno corto del final, cobrados en proporción.
 */
export function mapaDeTurnosLargos(): MapaDelDia {
  const mapa = mapaDePrueba();
  return {
    ...mapa,
    tipos: [
      {
        tipo: "FUTBOL_5",
        estado: "CON_TURNOS",
        duracionDelTurnoHoras: 2,
        inicioDeLaNoche: "18:00",
        canchas: mapa.tipos[0].canchas,
        turnos: [
          turnoLargo({ desde: "15:00", hasta: "17:00", franja: "DIA", precio: "60.00" }),
          turnoLargo({ desde: "17:00", hasta: "19:00", franja: "MIXTA", precio: "70.00" }),
          turnoLargo({ desde: "19:00", hasta: "21:00", franja: "NOCHE", precio: "80.00" }),
          turnoLargo({ desde: "21:00", hasta: "22:00", franja: "NOCHE", precio: "40.00", corto: true }),
        ],
      },
    ],
  };
}
