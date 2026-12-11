import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';

const MINUTO = 60_000;

/** Un turno de la reserva con su precio, para medir cuánto quedó sin jugar. */
export interface TurnoParaInterrumpir {
  inicio: Date;
  fin: Date;
  precio: Monto;
}

export interface Interrupcion {
  turnos: TurnoParaInterrumpir[];
  /** Momento en que la falla del local cortó el partido. */
  corte: Date;
  /** Lo pagado por el turno: lo devuelto nunca lo supera. */
  pagado: Monto;
}

/** Fracción en céntimos, sin redondear, del precio de un turno que queda después del corte. */
function centimosNoJugados(
  { inicio, fin, precio }: TurnoParaInterrumpir,
  corte: Date,
) {
  if (corte <= inicio) return precio.centimos;
  if (corte >= fin) return 0;
  const total = fin.getTime() - inicio.getTime();
  return (precio.centimos * (fin.getTime() - corte.getTime())) / total;
}

function exigirCorteDentro(turnos: TurnoParaInterrumpir[], corte: Date) {
  const inicio = turnos[0].inicio;
  const fin = turnos[turnos.length - 1].fin;
  if (corte <= inicio || corte >= fin)
    throw new ValorInvalidoError(
      'La hora del corte debe caer entre el inicio y el fin de la reserva.',
    );
}

/**
 * Lo que se devuelve cuando una falla del local corta un partido ya empezado (marco legal 9.3):
 * la parte no jugada de cada turno, en proporción a su precio, redondeada a 10 céntimos hacia
 * arriba y sin pasar de lo pagado.
 */
export function devolucionPorInterrupcion({
  turnos,
  corte,
  pagado,
}: Interrupcion) {
  exigirCorteDentro(turnos, corte);
  const exacto = turnos.reduce(
    (suma, t) => suma + centimosNoJugados(t, corte),
    0,
  );
  const devolver = Monto.desdeCentimos(Math.ceil(exacto)).haciaArriba();
  const fin = turnos[turnos.length - 1].fin;
  return {
    devolver: devolver.centimos > pagado.centimos ? pagado : devolver,
    minutosNoJugados: Math.round((fin.getTime() - corte.getTime()) / MINUTO),
  };
}
