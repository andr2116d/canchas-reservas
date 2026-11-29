import { NOMBRE_DEL_TIPO, type TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";

/** Lo que el local tiene guardado de lo que una reserva necesita. */
export interface EstadoDelLocal {
  hayHorario: boolean;
  hayAdelanto: boolean;
  hayRegla: boolean;
  /** Tipos de las canchas operativas. */
  tiposOperativos: TipoDeCancha[];
  /** Tipos con una tarifa guardada. */
  tiposConTarifa: TipoDeCancha[];
}

/** Algo que impide reservar y dónde se define. */
export interface Faltante {
  texto: string;
  donde: string;
  ruta: string;
}

const REGLAS = "/administracion/reglas-de-reserva";
const SIN_CANCHAS: Faltante = { texto: "No hay canchas operativas.", donde: "Canchas", ruta: "/administracion/canchas" };

/** Los tipos que tienen canchas operativas pero no tarifa: sus canchas no ofrecen turnos. */
function tiposSinTarifa({ tiposOperativos, tiposConTarifa }: EstadoDelLocal): Faltante[] {
  return [...new Set(tiposOperativos)]
    .filter((tipo) => !tiposConTarifa.includes(tipo))
    .map((tipo) => ({ texto: `${NOMBRE_DEL_TIPO[tipo]} no tiene tarifa: sus canchas no ofrecen turnos.`, donde: "Reglas de reserva › Tarifas", ruta: REGLAS }));
}

/**
 * Lo que falta para que se pueda reservar, en el orden en que se configura: canchas, horario,
 * tarifas, adelanto y regla de cancelación. El server rechaza toda reserva hasta tenerlos.
 */
export function loQueFaltaParaReservar(estado: EstadoDelLocal): Faltante[] {
  const sinCanchas = estado.tiposOperativos.length === 0;
  return [
    ...(sinCanchas ? [SIN_CANCHAS] : []),
    ...(estado.hayHorario ? [] : [{ texto: "Falta el horario de atención.", donde: "Reglas de reserva › Horario", ruta: REGLAS }]),
    ...(sinCanchas ? [] : tiposSinTarifa(estado)),
    ...(estado.hayAdelanto ? [] : [{ texto: "Falta el adelanto mínimo.", donde: "Reglas de reserva › Tarifas", ruta: REGLAS }]),
    ...(estado.hayRegla ? [] : [{ texto: "Falta la regla de cancelación.", donde: "Reglas de reserva › Cancelación", ruta: REGLAS }]),
  ];
}
