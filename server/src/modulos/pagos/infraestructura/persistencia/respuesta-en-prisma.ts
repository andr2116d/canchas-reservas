import type { Prisma } from '../../../../generated/prisma/client';
import type { RespuestaDeLaPasarela } from '../../aplicacion/pasarela-de-pagos.port';
import type { ResultadoDelCobro } from '../../dominio/apertura-del-cobro';
import { CAMPOS, type Fila } from './reserva-para-pagar';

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
