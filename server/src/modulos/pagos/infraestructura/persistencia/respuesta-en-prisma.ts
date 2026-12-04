import type { Prisma } from '../../../../generated/prisma/client';
import type { RespuestaDeLaPasarela } from '../../aplicacion/pasarela-de-pagos.port';
import type { CobroResuelto } from '../../aplicacion/cuentas-de-pago.port';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import type {
  ResultadoDelCobro,
  SituacionDelPago,
} from '../../dominio/apertura-del-cobro';
import type { ObjetivoDelPago } from '../../dominio/plan-de-pago';
import type { Monto } from '../../../../compartido/dominio/monto.value-object';
import { CAMPOS, type Fila, aSituacion } from './reserva-para-pagar';

type Transaccion = Prisma.TransactionClient;

// Lo que la pasarela dice a quien paga se guarda acotado: es texto de un tercero.
const LARGO_DEL_MENSAJE = 300;

/** Bloquea la reserva de un intento y lee los dos. */
export async function bloquearPorIntento(tx: Transaccion, intentoId: number) {
  await tx.$queryRaw`
    SELECT r.id FROM reserva r JOIN intento_de_pago i ON i.reserva_id = r.id
    WHERE i.id = ${intentoId} FOR UPDATE OF r`;
  const intento = await tx.intentoDePago.findUniqueOrThrow({
    where: { id: intentoId },
    select: {
      objetivo: true,
      medio: true,
      monto: true,
      estado: true,
      mensaje: true,
      reservaId: true,
    },
  });
  const fila = await tx.reserva.findUniqueOrThrow({
    where: { id: intento.reservaId },
    select: CAMPOS,
  });
  return { intento, fila };
}

export const acotar = (mensaje: string) => mensaje.slice(0, LARGO_DEL_MENSAJE);

/** Guarda la respuesta del cobro, sus pagos y el estado nuevo de la reserva. */
export async function guardarRespuesta(
  tx: Transaccion,
  datos: {
    intentoId: number;
    medio: Prisma.IntentoDePagoGetPayload<{ select: { medio: true } }>['medio'];
    fila: Fila;
    respuesta: RespuestaDeLaPasarela & { ahora: Date };
    resultado: ResultadoDelCobro;
  },
): Promise<void> {
  const { intentoId, medio, fila, respuesta, resultado } = datos;
  await tx.intentoDePago.update({
    where: { id: intentoId, estado: 'EN_CURSO' },
    data: respuesta.aprobado
      ? {
          estado: 'APROBADO',
          codigoDeCargo: respuesta.codigoDeCargo,
          resueltoEn: respuesta.ahora,
        }
      : {
          estado: 'RECHAZADO',
          mensaje: acotar(respuesta.mensaje),
          resueltoEn: respuesta.ahora,
        },
  });
  if (resultado.pagos.length)
    await tx.pago.createMany({
      data: resultado.pagos.map(({ concepto, monto }) => ({
        reservaId: fila.id,
        concepto,
        monto: monto.enSoles(),
        metodo: medio,
        intentoDePagoId: intentoId,
        registradoPorId: fila.titularId,
        registradoEn: respuesta.ahora,
      })),
    });
  await tx.reserva.update({
    where: { id: fila.id },
    data: {
      estado: resultado.estado,
      ...(resultado.estado === 'CONFIRMADA' && { venceEn: null }),
      ...(resultado.estado === 'EXPIRADA' && { expiradaEn: respuesta.ahora }),
    },
  });
}

export type DecidirResultado = (
  situacion: SituacionDelPago,
  cobro: { objetivo: ObjetivoDelPago; monto: Monto },
) => ResultadoDelCobro;

/** Con la reserva bloqueada, guarda la respuesta de un cobro en curso; si ya se resolvió, la lee. */
export async function resolverEn(
  tx: Transaccion,
  intentoId: number,
  respuesta: RespuestaDeLaPasarela & { ahora: Date },
  decidir: DecidirResultado,
): Promise<CobroResuelto> {
  const { intento, fila } = await bloquearPorIntento(tx, intentoId);
  const base = { codigo: fila.codigo, titularId: fila.titularId };
  if (intento.estado !== 'EN_CURSO')
    return {
      ...base,
      estado: fila.estado as CobroResuelto['estado'],
      aprobado: intento.estado === 'APROBADO',
      mensaje: intento.mensaje,
    };
  const cobro = { objetivo: intento.objetivo, monto: aMonto(intento.monto) };
  const resultado = decidir(aSituacion(fila), cobro);
  await guardarRespuesta(tx, {
    intentoId,
    medio: intento.medio,
    fila,
    respuesta,
    resultado,
  });
  return {
    ...base,
    estado: resultado.estado,
    aprobado: respuesta.aprobado,
    mensaje: respuesta.aprobado ? null : acotar(respuesta.mensaje),
  };
}
