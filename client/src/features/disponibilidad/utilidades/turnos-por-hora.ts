import type { CanchaDelMapa, EstadoDelTurno, TipoDelMapa, TurnoDelMapa } from "../servicios/disponibilidad";

/** Un turno del día con cuántas de sus canchas quedan libres y el estado de cada una. */
export interface HoraDelTipo extends Omit<TurnoDelMapa, "canchas"> {
  libres: number;
  total: number;
  /** El estado de cada cancha del tipo, en el mismo orden que sus canchas. */
  estados: EstadoDelTurno[];
}

export interface CanchaALaHora {
  cancha: CanchaDelMapa;
  estado: EstadoDelTurno;
}

const turnosDe = (tipo: TipoDelMapa) => (tipo.estado === "CON_TURNOS" ? tipo.turnos : []);
const yaEmpezo = (turno: TurnoDelMapa, ahora: string) => new Date(turno.inicio) <= new Date(ahora);

// Una cancha que el turno no menciona se trata como ocupada: nunca se ofrece algo que el server no dio.
function estadoEn(turno: TurnoDelMapa, canchaId: number): EstadoDelTurno {
  return turno.canchas.find((c) => c.canchaId === canchaId)?.estado ?? "OCUPADO";
}

/** Los turnos del tipo que todavía no empiezan, según la hora del server. */
export function horasPorJugar(tipo: TipoDelMapa, ahora: string): HoraDelTipo[] {
  return turnosDe(tipo)
    .filter((turno) => !yaEmpezo(turno, ahora))
    .map(({ canchas, ...turno }) => {
      const estados = tipo.canchas.map((cancha) => estadoEn({ ...turno, canchas }, cancha.id));
      return { ...turno, estados, libres: estados.filter((e) => e === "DISPONIBLE").length, total: tipo.canchas.length };
    });
}

/** Cuántos turnos del tipo ya empezaron. */
export function turnosEmpezados(tipo: TipoDelMapa, ahora: string): number {
  return turnosDe(tipo).filter((turno) => yaEmpezo(turno, ahora)).length;
}

/** Cada cancha del tipo con su estado en el turno que empieza a esa hora. */
export function canchasALaHora(tipo: TipoDelMapa, desde: string): CanchaALaHora[] {
  const turno = turnosDe(tipo).find((t) => t.desde === desde);
  if (!turno) return [];
  return tipo.canchas.map((cancha) => ({ cancha, estado: estadoEn(turno, cancha.id) }));
}

/** La primera cancha libre a esa hora que cumpla lo pedido. */
export function sugerirCancha(tipo: TipoDelMapa, desde: string, cumple: (cancha: CanchaDelMapa) => boolean = () => true) {
  return canchasALaHora(tipo, desde).find(({ cancha, estado }) => estado === "DISPONIBLE" && cumple(cancha))?.cancha;
}

/** Cuántos turnos libres tiene el tipo en todo el día, sumando sus canchas. */
export function libresDelTipo(tipo: TipoDelMapa): number {
  return turnosDe(tipo).flatMap((t) => t.canchas).filter((c) => c.estado === "DISPONIBLE").length;
}
