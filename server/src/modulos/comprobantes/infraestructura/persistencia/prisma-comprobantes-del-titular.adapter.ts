import { reservasVisibles } from '../../../../compartido/infraestructura/prisma/reservas-visibles';
import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { NoEncontradoError } from '../../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type {
  ComprobanteDeLaReserva,
  ComprobanteParaImprimir,
  ComprobantesDelTitular,
} from '../../aplicacion/comprobantes-del-titular.port';
import type { MotivoDeLaNota } from '../../dominio/comprobante';
import {
  adquirenteDeLaFila,
  COLUMNAS_DEL_ADQUIRENTE,
  CONTEXTO,
} from './comprobante-cifrado';

const DE_LA_LISTA = {
  id: true,
  tipo: true,
  serie: true,
  numero: true,
  total: true,
  emitidoEn: true,
  estado: true,
} as const;

/** Los comprobantes de las reservas del titular, leídos sin cambiar nada. */
@Injectable()
export class PrismaComprobantesDelTitularAdapter implements ComprobantesDelTitular {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  private async reservaDelTitular(
    titularId: number,
    codigo: string,
  ): Promise<number> {
    const reserva = await this.prisma.reserva.findFirst({
      where: { codigo, ...(await reservasVisibles(this.prisma, titularId)) },
      select: { id: true },
    });
    if (!reserva) throw new ReservaNoEncontradaError();
    return reserva.id;
  }

  private async reservaPorCodigo(codigo: string): Promise<number> {
    const reserva = await this.prisma.reserva.findUnique({
      where: { codigo },
      select: { id: true },
    });
    if (!reserva) throw new ReservaNoEncontradaError();
    return reserva.id;
  }

  private async listarDe(reservaId: number): Promise<ComprobanteDeLaReserva[]> {
    const filas = await this.prisma.comprobante.findMany({
      where: { reservaId },
      select: DE_LA_LISTA,
      orderBy: { id: 'asc' },
    });
    return filas.map((fila) => ({ ...fila, total: aMonto(fila.total) }));
  }

  async deLaReserva(
    titularId: number,
    codigo: string,
  ): Promise<ComprobanteDeLaReserva[]> {
    return this.listarDe(await this.reservaDelTitular(titularId, codigo));
  }

  async deLaReservaPorCodigo(
    codigo: string,
  ): Promise<ComprobanteDeLaReserva[]> {
    return this.listarDe(await this.reservaPorCodigo(codigo));
  }

  private async leerParaImprimir(
    reservaId: number,
    id: number,
  ): Promise<ComprobanteParaImprimir> {
    const fila = await this.prisma.comprobante.findFirst({
      where: { id, reservaId },
      select: {
        ...DE_LA_LISTA,
        ...COLUMNAS_DEL_ADQUIRENTE,
        fechaDeEmision: true,
        datosDelLocalId: true,
        descripcion: true,
        valorDeVenta: true,
        igv: true,
        valorResumen: true,
        xmlCifrado: true,
        motivoDeLaNota: true,
        referencia: { select: { tipo: true, serie: true, numero: true } },
      },
    });
    if (!fila) throw new NoEncontradoError('Este comprobante no existe.');
    return {
      ...fila,
      total: aMonto(fila.total),
      valorDeVenta: aMonto(fila.valorDeVenta),
      igv: aMonto(fila.igv),
      fechaDeEmision: fila.fechaDeEmision.toISOString().slice(0, 10),
      adquirente: adquirenteDeLaFila(this.cifrador, fila),
      xml: this.cifrador.descifrar(fila.xmlCifrado, CONTEXTO.xml),
      modifica: fila.referencia
        ? { ...fila.referencia, motivo: fila.motivoDeLaNota as MotivoDeLaNota }
        : null,
    };
  }

  async paraImprimir(
    titularId: number,
    codigo: string,
    id: number,
  ): Promise<ComprobanteParaImprimir> {
    return this.leerParaImprimir(
      await this.reservaDelTitular(titularId, codigo),
      id,
    );
  }

  async paraImprimirPorCodigo(
    codigo: string,
    id: number,
  ): Promise<ComprobanteParaImprimir> {
    return this.leerParaImprimir(await this.reservaPorCodigo(codigo), id);
  }
}
