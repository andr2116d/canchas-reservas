import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import { aCentimosExactos, adelantoDeUnTotal, enTextoDeSoles } from "@/compartido/dinero/redondeo";
import type { TurnoElegido } from "@/compartido/sesion/turno-elegido";
import type { CanchaDelMapa, EstadoDelTurno, MapaDelDia, TipoDelMapa, TurnoDelMapa } from "../servicios/disponibilidad";
import type { CanchaALaHora, HoraDelTipo } from "./turnos-por-hora";

/** Un bloque de uno o varios turnos seguidos desde una hora, con su disponibilidad y monto total. */
export interface BloqueDeHoras extends HoraDelTipo {
  turnos: number;
  /** Falso si desde esta hora no caben los turnos pedidos hasta el cierre o hay un hueco. */
  caben: boolean;
}

/** Una cancha evaluada para todo el bloque; si se cae en una hora posterior, indica desde cuál. */
export interface CanchaEnBloque extends CanchaALaHora {
  bloqueadaDesde?: string;
}

/** Resumen de un bloque libre en una cancha concreta, para la ventana de acceso en vivo. */
export interface BloqueLibreDeCancha {
  tipo: TipoDeCancha;
  cancha: CanchaDelMapa;
  desde: string;
  hasta: string;
  turnos: number;
  precio: string;
  adelanto: string | null;
}

const turnosDe = (tipo: TipoDelMapa) => (tipo.estado === "CON_TURNOS" ? tipo.turnos : []);
const yaEmpezo = (turno: TurnoDelMapa, ahora: string) => new Date(turno.inicio) <= new Date(ahora);

function estadoEn(turno: TurnoDelMapa, canchaId: number): EstadoDelTurno {
  return turno.canchas.find((c) => c.canchaId === canchaId)?.estado ?? "OCUPADO";
}

/** Los turnos contiguos sin huecos desde `inicio`, hasta `cantidad`; vacío si no alcanzan. */
function tramoContiguo(turnos: TurnoDelMapa[], inicio: number, cantidad: number): TurnoDelMapa[] {
  if (inicio < 0 || cantidad < 1 || inicio + cantidad > turnos.length) return [];
  const tramo = turnos.slice(inicio, inicio + cantidad);
  for (let i = 1; i < tramo.length; i++) {
    if (tramo[i].desde !== tramo[i - 1].hasta) return [];
  }
  return tramo;
}

function franjaDelTramo(tramo: TurnoDelMapa[]): TurnoDelMapa["franja"] {
  if (tramo.every((t) => t.franja === "DIA")) return "DIA";
  if (tramo.every((t) => t.franja === "NOCHE")) return "NOCHE";
  return "MIXTA";
}

function montosDelTramo(tramo: TurnoDelMapa[], porcentajeDeAdelanto: number | null) {
  if (tramo.length === 1) return { precio: tramo[0].precio, adelanto: tramo[0].adelanto };
  const totalCentimos = tramo.reduce((suma, t) => suma + aCentimosExactos(t.precio), 0);
  const precio = enTextoDeSoles(totalCentimos);
  const adelanto = porcentajeDeAdelanto !== null ? adelantoDeUnTotal(precio, porcentajeDeAdelanto) : null;
  return { precio, adelanto };
}

function evaluarCanchaEnTramo(tramo: TurnoDelMapa[], cancha: CanchaDelMapa): CanchaEnBloque {
  for (let i = 0; i < tramo.length; i++) {
    const estado = estadoEn(tramo[i], cancha.id);
    if (estado !== "DISPONIBLE") {
      return i === 0 ? { cancha, estado } : { cancha, estado, bloqueadaDesde: tramo[i].desde };
    }
  }
  return { cancha, estado: "DISPONIBLE" };
}

/** Bloques de `cantidad` turnos seguidos por jugar; las horas finales sin espacio quedan marcadas. */
export function bloquesPorJugar(
  tipo: TipoDelMapa,
  ahora: string,
  porcentajeDeAdelanto: number | null,
  cantidad = 1,
): BloqueDeHoras[] {
  const todos = turnosDe(tipo);
  return todos.flatMap((primero, indice): BloqueDeHoras[] => {
    if (yaEmpezo(primero, ahora)) return [];
    const tramo = tramoContiguo(todos, indice, cantidad);
    if (tramo.length === 0) {
      const estados = tipo.canchas.map(() => "OCUPADO" as EstadoDelTurno);
      return [{ ...primero, turnos: cantidad, caben: false, estados, libres: 0, total: tipo.canchas.length }];
    }
    const estados = tipo.canchas.map((cancha) => evaluarCanchaEnTramo(tramo, cancha).estado);
    const { precio, adelanto } = montosDelTramo(tramo, porcentajeDeAdelanto);
    return [{
      ...primero,
      hasta: tramo[tramo.length - 1].hasta,
      corto: tramo.some((t) => t.corto),
      franja: franjaDelTramo(tramo),
      precio,
      adelanto,
      turnos: cantidad,
      caben: true,
      estados,
      libres: estados.filter((e) => e === "DISPONIBLE").length,
      total: tipo.canchas.length,
    }];
  });
}

/** Cada cancha del tipo evaluada en el bloque que empieza en `desde` con `cantidad` turnos seguidos. */
export function canchasParaElBloque(tipo: TipoDelMapa, desde: string, cantidad = 1): CanchaEnBloque[] {
  const todos = turnosDe(tipo);
  const inicio = todos.findIndex((t) => t.desde === desde);
  const tramo = tramoContiguo(todos, inicio, cantidad);
  if (tramo.length === 0) return [];
  return tipo.canchas.map((cancha) => evaluarCanchaEnTramo(tramo, cancha));
}

/** Primera cancha libre durante todo el bloque. */
export function sugerirCanchaParaBloque(tipo: TipoDelMapa, desde: string, cantidad = 1): CanchaDelMapa | undefined {
  return canchasParaElBloque(tipo, desde, cantidad).find(({ estado }) => estado === "DISPONIBLE")?.cancha;
}

/** Cuántos turnos contiguos caben desde `desde` hasta el cierre, acotado al tope del local. */
export function maximoDeTurnosDesde(tipo: TipoDelMapa, desde: string, tope: number): number {
  const todos = turnosDe(tipo);
  const inicio = todos.findIndex((t) => t.desde === desde);
  if (inicio < 0 || tope < 1) return 0;
  let cantidad = 1;
  while (cantidad < tope && todos[inicio + cantidad]?.desde === todos[inicio + cantidad - 1].hasta) {
    cantidad++;
  }
  return cantidad;
}

/** Cuántos turnos contiguos y libres tiene una cancha específica desde `desde`, sin tope web (máx. 24). */
export function maximoLibreDeLaCancha(tipo: TipoDelMapa, desde: string, canchaId: number, limite = 24): number {
  const todos = turnosDe(tipo);
  const inicio = todos.findIndex((t) => t.desde === desde);
  if (inicio < 0 || estadoEn(todos[inicio], canchaId) !== "DISPONIBLE") return 0;
  let cantidad = 1;
  while (
    cantidad < limite &&
    todos[inicio + cantidad]?.desde === todos[inicio + cantidad - 1].hasta &&
    estadoEn(todos[inicio + cantidad], canchaId) === "DISPONIBLE"
  ) {
    cantidad++;
  }
  return cantidad;
}

/** Horas de inicio y montos de un bloque libre para una cancha específica del mapa. */
export function bloqueLibreDeLaCancha(
  tipo: TipoDelMapa,
  pedido: { desde: string; canchaId: number; cantidad: number; porcentajeDeAdelanto: number | null },
) {
  const { desde, canchaId, cantidad, porcentajeDeAdelanto } = pedido;
  const todos = turnosDe(tipo);
  const inicio = todos.findIndex((t) => t.desde === desde);
  const tramo = tramoContiguo(todos, inicio, cantidad);
  const cancha = tipo.canchas.find((c) => c.id === canchaId);
  if (!cancha || tramo.length === 0) return undefined;
  if (evaluarCanchaEnTramo(tramo, cancha).estado !== "DISPONIBLE") return undefined;
  const { precio, adelanto } = montosDelTramo(tramo, porcentajeDeAdelanto);
  return {
    cancha,
    horas: tramo.map((t) => t.desde),
    turno: { desde: tramo[0].desde, hasta: tramo[tramo.length - 1].hasta, precio, adelanto, turnos: cantidad },
  };
}

/** Verifica en vivo si el bloque elegido sigue libre en esa cancha y devuelve sus montos totales. */
export function bloqueDeLaCancha(mapa: MapaDelDia, elegido: TurnoElegido): BloqueLibreDeCancha | undefined {
  const cantidad = elegido.turnos ?? 1;
  for (const tipo of mapa.tipos) {
    const cancha = tipo.canchas.find((c) => c.id === elegido.canchaId);
    if (!cancha || tipo.estado !== "CON_TURNOS") continue;
    const inicio = tipo.turnos.findIndex((t) => t.desde === elegido.desde);
    const tramo = tramoContiguo(tipo.turnos, inicio, cantidad);
    if (tramo.length === 0 || tramo.some((t) => yaEmpezo(t, mapa.ahora))) return undefined;
    if (evaluarCanchaEnTramo(tramo, cancha).estado !== "DISPONIBLE") return undefined;
    const { precio, adelanto } = montosDelTramo(tramo, mapa.adelanto);
    return {
      tipo: tipo.tipo,
      cancha,
      desde: tramo[0].desde,
      hasta: tramo[tramo.length - 1].hasta,
      turnos: cantidad,
      precio,
      adelanto,
    };
  }
  return undefined;
}
