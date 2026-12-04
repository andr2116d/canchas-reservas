import { Injectable } from '@nestjs/common';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  OrdenesConQr,
  QrEnCurso,
} from '../../aplicacion/ordenes-con-qr.port';
import type { OrdenCreada } from '../../aplicacion/pasarela-de-pagos.port';

const EN_CURSO = {
  estado: 'EN_CURSO',
  medio: 'BILLETERA',
} as const satisfies Prisma.IntentoDePagoWhereInput;

const CAMPOS = {
  id: true,
  codigoDeOrden: true,
  qr: true,
  monto: true,
  creadoEn: true,
  reserva: { select: { codigo: true, titularId: true, venceEn: true } },
} satisfies Prisma.IntentoDePagoSelect;

type Fila = Prisma.IntentoDePagoGetPayload<{ select: typeof CAMPOS }>;

/** Los cobros con QR en curso, leídos de `intento_de_pago`. */
@Injectable()
export class PrismaOrdenesConQrAdapter implements OrdenesConQr {
  constructor(private readonly prisma: PrismaService) {}

  async guardar(intentoId: number, orden: OrdenCreada): Promise<void> {
    // Solo el cobro con QR que sigue en curso y aún no tiene orden: no se pisa una ya guardada.
    await this.prisma.intentoDePago.updateMany({
      where: { id: intentoId, ...EN_CURSO, codigoDeOrden: null },
      data: { codigoDeOrden: orden.codigoDeOrden, qr: orden.qr },
    });
  }

  async deLaReserva(
    titularId: number,
    codigo: string,
  ): Promise<QrEnCurso | undefined> {
    const reserva = await this.prisma.reserva.findFirst({
      where: { codigo, titularId },
      select: { id: true },
    });
    if (!reserva) throw new ReservaNoEncontradaError();
    const fila = await this.prisma.intentoDePago.findFirst({
      where: { reservaId: reserva.id, ...EN_CURSO },
      select: CAMPOS,
    });
    return fila ? aQr(fila) : undefined;
  }

  async deLaOrden(codigoDeOrden: string): Promise<QrEnCurso | undefined> {
    const fila = await this.prisma.intentoDePago.findFirst({
      where: { codigoDeOrden, ...EN_CURSO },
      select: CAMPOS,
    });
    return fila ? aQr(fila) : undefined;
  }

  async enCurso(): Promise<QrEnCurso[]> {
    const filas = await this.prisma.intentoDePago.findMany({
      where: EN_CURSO,
      select: CAMPOS,
      orderBy: { id: 'asc' },
    });
    return filas.map(aQr);
  }
}

function aQr(fila: Fila): QrEnCurso {
  return {
    intentoId: fila.id,
    codigoDeReserva: fila.reserva.codigo,
    titularId: fila.reserva.titularId,
    codigoDeOrden: fila.codigoDeOrden,
    qr: fila.qr,
    monto: aMonto(fila.monto),
    creadoEn: fila.creadoEn,
    venceEn: fila.reserva.venceEn,
  };
}
