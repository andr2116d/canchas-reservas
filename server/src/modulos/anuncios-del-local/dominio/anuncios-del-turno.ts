const MINUTO = 60_000;
// Un anuncio vale solo poco después de su momento: al arrancar el server no se dice lo viejo.
export const VIGENCIA_DEL_ANUNCIO = 10 * MINUTO;
const AVISO_DEL_FINAL = 5 * MINUTO;

export const TIPOS_DE_ANUNCIO = [
  'NUEVA_RESERVA',
  'RESERVA_CONFIRMADA',
  'LLEGADA',
  'INICIO_DEL_TURNO',
  'FIN_CERCANO',
  'FIN_DEL_TURNO',
] as const;
export type TipoDeAnuncio = (typeof TIPOS_DE_ANUNCIO)[number];

/** Lo que importa de una reserva para saber qué se anuncia en el local. */
export interface TurnoParaAnunciar {
  codigo: string;
  estado: string;
  creadoEn: Date;
  inicio: Date;
  fin: Date;
  checkInEn: Date | null;
  finalizadaEn: Date | null;
  /** Cuándo su pago la confirmó; vacío si se creó ya confirmada o aún no se paga. */
  confirmadaEn: Date | null;
}

const OCUPA_EL_TURNO = ['CONFIRMADA', 'EN_JUEGO'];
const SE_JUGO = ['EN_JUEGO', 'FINALIZADA'];
const SIN_TURNO = ['EXPIRADA', 'CANCELADA'];

/** Si el momento ya llegó y pasó hace menos que la vigencia. */
const reciente = (momento: Date | null, ahora: Date) =>
  momento !== null &&
  momento <= ahora &&
  ahora.getTime() - momento.getTime() < VIGENCIA_DEL_ANUNCIO;

/** Un turno que se cierra antes de su hora termina al cerrarse. */
function momentoDelFin({ estado, fin, finalizadaEn }: TurnoParaAnunciar) {
  return estado === 'FINALIZADA' && finalizadaEn && finalizadaEn < fin
    ? finalizadaEn
    : fin;
}

function finCercano(turno: TurnoParaAnunciar, ahora: Date): boolean {
  const falta = turno.fin.getTime() - ahora.getTime();
  return (
    OCUPA_EL_TURNO.includes(turno.estado) &&
    falta > 0 &&
    falta <= AVISO_DEL_FINAL &&
    turno.fin.getTime() - turno.inicio.getTime() > AVISO_DEL_FINAL
  );
}

/**
 * Qué se anuncia en el local de esta reserva ahora: la reserva nueva, su pago confirmado, la
 * llegada, el inicio del turno, cinco minutos antes del final y el final de un turno que se jugó.
 */
export function anunciosQueTocan(
  turno: TurnoParaAnunciar,
  ahora: Date,
): TipoDeAnuncio[] {
  const tocan: Record<TipoDeAnuncio, boolean> = {
    NUEVA_RESERVA:
      !SIN_TURNO.includes(turno.estado) && reciente(turno.creadoEn, ahora),
    RESERVA_CONFIRMADA:
      OCUPA_EL_TURNO.includes(turno.estado) &&
      reciente(turno.confirmadaEn, ahora),
    LLEGADA: reciente(turno.checkInEn, ahora),
    INICIO_DEL_TURNO:
      OCUPA_EL_TURNO.includes(turno.estado) && reciente(turno.inicio, ahora),
    FIN_CERCANO: finCercano(turno, ahora),
    FIN_DEL_TURNO:
      SE_JUGO.includes(turno.estado) && reciente(momentoDelFin(turno), ahora),
  };
  return TIPOS_DE_ANUNCIO.filter((tipo) => tocan[tipo]);
}
