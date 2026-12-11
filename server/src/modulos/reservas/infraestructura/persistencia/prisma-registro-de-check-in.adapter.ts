import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  RegistroDeCheckIn,
  ReservaParaCheckIn,
} from '../../aplicacion/check-in-de-reserva.use-case';
import {
  pagadoAplicableDeLasFilas,
  PAGOS_DEL_TURNO,
  RECORTES_DE_LA_RESERVA,
} from './pagos-del-turno';
import {
  EmitirComprobantesUseCase,
  intentarEmitirDePago,
} from '../../../comprobantes/api-comprobantes';
import { rechazarOperacionRepetida } from './prisma-pagos-de-reservas.adapter';
import { registrarPagoPresencialEn } from './registrar-pago-presencial';
import { inicioDelUltimoTurno, ULTIMO_TURNO } from './ultimo-turno';

const CAMPOS = {
  id: true,
  codigo: true,
  estado: true,
  inicio: true,
  fin: true,
  turnos: ULTIMO_TURNO,
  venceEn: true,
  precio: true,
  checkInEn: true,
  titular: {
    select: {
      id: true,
      identidadValidadaEn: true,
      numeroDocumentoCifrado: true,
    },
  },
  ventanaDeLlegada: { select: { minutosAntes: true, minutosDespues: true } },
  pagos: PAGOS_DEL_TURNO,
  recortes: RECORTES_DE_LA_RESERVA,
  ausencias: {
    where: { corregidaEn: { not: null } },
    select: { id: true },
    take: 1,
  },
} satisfies Prisma.ReservaSelect;

type Fila = Prisma.ReservaGetPayload<{ select: typeof CAMPOS }>;

function aReserva({
  precio,
  pagos,
  recortes,
  ventanaDeLlegada,
  ausencias,
  titular,
  turnos,
  ...resto
}: Fila): ReservaParaCheckIn {
  return {
    ...resto,
    inicioDelUltimoTurno: inicioDelUltimoTurno(turnos, resto.inicio),
    titular: {
      id: titular.id,
      identidadValidada: titular.identidadValidadaEn !== null,
      tieneDocumento: titular.numeroDocumentoCifrado !== null,
    },
    precio: aMonto(precio),
    pagado: pagadoAplicableDeLasFilas(pagos, recortes),
    ventana: ventanaDeLlegada,
    ausenciaCorregida: ausencias.length > 0,
  };
}

@Injectable()
export class PrismaRegistroDeCheckInAdapter implements RegistroDeCheckIn {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
    @Optional() private readonly comprobantes?: EmitirComprobantesUseCase,
  ) {}

  async buscar(codigo: string) {
    const fila = await this.prisma.reserva.findUnique({
      where: { codigo },
      select: CAMPOS,
    });
    return fila ? aReserva(fila) : undefined;
  }

  async registrar(
    codigo: string,
    recepcionistaId: number,
    checkInEn: Date,
    decidirCobro: Parameters<RegistroDeCheckIn['registrar']>[3],
  ) {
    let numeroOperacion: string | null = null;
    let pagoId: number | null = null;
    try {
      const resultado = await this.prisma.$transaction(async (tx) => {
        // Una solicitud espera a la otra antes de volver a leer el estado y el saldo.
        await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} FOR UPDATE`;
        const fila = await tx.reserva.findUnique({
          where: { codigo },
          select: CAMPOS,
        });
        if (!fila) throw new ReservaNoEncontradaError();
        const cobro = decidirCobro(aReserva(fila));
        if (cobro && 'tipo' in cobro) return cobro;
        await tx.reserva.update({
          where: { id: fila.id, estado: 'CONFIRMADA' },
          data: {
            estado: 'EN_JUEGO',
            checkInEn,
            checkInPorId: recepcionistaId,
          },
        });
        if (cobro) {
          numeroOperacion = cobro.numeroOperacion;
          const creado = await registrarPagoPresencialEn(tx, this.cifrador, {
            reservaId: fila.id,
            titularTieneDocumento: fila.titular.numeroDocumentoCifrado !== null,
            concepto: 'SALDO',
            cobro,
            registradoPorId: recepcionistaId,
            registradoEn: checkInEn,
          });
          pagoId = creado.pagoId;
        }
        return { tipo: 'realizado' as const, codigo, checkInEn };
      });
      await intentarEmitirDePago(this.comprobantes, pagoId);
      return resultado;
    } catch (error) {
      return rechazarOperacionRepetida(this.prisma, error, numeroOperacion);
    }
  }
}
