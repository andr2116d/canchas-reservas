import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import type { Prisma } from '../../../../generated/prisma/client';
import {
  PAGOS_DEL_TURNO,
  pagadoDeLasFilas,
} from '../../../reservas/api-reservas';
import type { SituacionDelPago } from '../../dominio/apertura-del-cobro';

/** Lo que se lee de una reserva para pagarla. */
export const CAMPOS = {
  id: true,
  codigo: true,
  titularId: true,
  solicitudInvitada: { select: { id: true } },
  estado: true,
  canal: true,
  precio: true,
  adelanto: true,
  venceEn: true,
  pagos: PAGOS_DEL_TURNO,
  intentosDePago: { where: { estado: 'APROBADO' }, select: { id: true } },
} satisfies Prisma.ReservaSelect;

export type Fila = Prisma.ReservaGetPayload<{ select: typeof CAMPOS }>;

/** La reserva leída, con el crédito del titular; al resolver un cobro el crédito ya no cuenta. */
export function aSituacion(
  fila: Fila,
  credito = Monto.desdeCentimos(0),
): SituacionDelPago {
  return {
    estado: fila.estado,
    ...(fila.solicitudInvitada && { invitada: true }),
    canal: fila.canal,
    precio: aMonto(fila.precio),
    adelanto: aMonto(fila.adelanto),
    venceEn: fila.venceEn,
    pagado: pagadoDeLasFilas(fila.pagos),
    cobrosAprobados: fila.intentosDePago.length,
    creditoDisponible: credito,
  };
}
