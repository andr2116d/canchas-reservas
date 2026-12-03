import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import { Monto } from '../../../../compartido/dominio/monto.value-object';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import { creditoDisponible } from '../../../../compartido/infraestructura/prisma/credito-disponible';
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  AperturaGuardada,
  CobroResuelto,
  CuentasDePago,
  ReservaParaPagar,
} from '../../aplicacion/cuentas-de-pago.port';
import type { RespuestaDeLaPasarela } from '../../aplicacion/pasarela-de-pagos.port';
import type {
  AperturaDelCobro,
  ResultadoDelCobro,
  SituacionDelPago,
} from '../../dominio/apertura-del-cobro';
import type { ObjetivoDelPago } from '../../dominio/plan-de-pago';
import { CAMPOS, aSituacion } from './reserva-para-pagar';
import {
  acotar,
  bloquearPorIntento,
  guardarRespuesta,
} from './respuesta-en-prisma';
import {
  guardarAceptacion,
  guardarCobroEnCurso,
  guardarCredito,
  pagadorDe,
} from './apertura-en-prisma';

type Transaccion = Prisma.TransactionClient;

/** Cada operación bloquea la reserva: dos pedidos a la vez no cobran dos veces. */
@Injectable()
export class PrismaCuentasDePagoAdapter implements CuentasDePago {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async paraPagar(
    titularId: number,
    codigo: string,
  ): Promise<ReservaParaPagar | undefined> {
    const fila = await this.prisma.reserva.findFirst({
      where: { codigo, titularId },
      select: {
        ...CAMPOS,
        titular: { select: { versionLegalAceptada: true } },
        reglaDeCancelacion: {
          select: {
            rangos: {
              select: {
                desdeHoras: true,
                porcentaje: true,
                ofreceCredito: true,
              },
              orderBy: { desdeHoras: 'desc' },
            },
          },
        },
      },
    });
    if (!fila) return undefined;
    const credito = await creditoDisponible(this.prisma, titularId);
    return {
      ...aSituacion(fila, credito),
      codigo: fila.codigo,
      versionDeLaCuenta: fila.titular.versionLegalAceptada,
      regla: fila.reglaDeCancelacion.rangos,
    };
  }

  async abrir(
    pedido: { titularId: number; codigo: string; ahora: Date; version: string },
    decidir: (situacion: SituacionDelPago) => AperturaDelCobro,
  ): Promise<AperturaGuardada> {
    try {
      return await this.prisma.$transaction((tx) =>
        this.abrirEn(tx, pedido, decidir),
      );
    } catch (error) {
      if (
        indiceUnicoViolado(error) === 'intento_de_pago_reserva_id_en_curso_key'
      )
        throw new ConflictoError(
          'Ya hay un pago en curso de esta reserva. Espera su resultado.',
          {},
        );
      throw error;
    }
  }

  private async abrirEn(
    tx: Transaccion,
    pedido: { titularId: number; codigo: string; ahora: Date; version: string },
    decidir: (situacion: SituacionDelPago) => AperturaDelCobro,
  ): Promise<AperturaGuardada> {
    const { titularId, codigo, ahora } = pedido;
    const [bloqueada] = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM reserva WHERE codigo = ${codigo} AND titular_id = ${titularId} FOR UPDATE`;
    if (!bloqueada) throw new ReservaNoEncontradaError();
    // Dos reservas del mismo titular pagándose a la vez no usan dos veces el mismo crédito.
    await tx.$queryRaw`SELECT id FROM usuario WHERE id = ${titularId} FOR UPDATE`;
    const fila = await tx.reserva.findUniqueOrThrow({
      where: { id: bloqueada.id },
      select: CAMPOS,
    });
    const credito = await creditoDisponible(tx, titularId);
    const apertura = decidir(aSituacion(fila, credito));
    await guardarAceptacion(tx, {
      reservaId: fila.id,
      titularId,
      ahora,
      version: pedido.version,
    });
    await guardarCredito(
      tx,
      { reservaId: fila.id, titularId, ahora },
      apertura.credito,
    );
    const pagador = await pagadorDe(tx, this.cifrador, titularId);
    const intentoId = await guardarCobroEnCurso(
      tx,
      { reservaId: fila.id, ahora },
      apertura,
    );
    return { apertura, titularId, intentoId, pagador };
  }

  resolver(
    intentoId: number,
    respuesta: RespuestaDeLaPasarela & { ahora: Date },
    decidir: (
      situacion: SituacionDelPago,
      cobro: { objetivo: ObjetivoDelPago; monto: Monto },
    ) => ResultadoDelCobro,
  ): Promise<CobroResuelto> {
    return this.prisma.$transaction(async (tx) => {
      const { intento, fila } = await bloquearPorIntento(tx, intentoId);
      if (intento.estado !== 'EN_CURSO')
        return {
          codigo: fila.codigo,
          titularId: fila.titularId,
          estado: fila.estado as CobroResuelto['estado'],
          aprobado: intento.estado === 'APROBADO',
          mensaje: intento.mensaje,
        };
      const cobro = {
        objetivo: intento.objetivo,
        monto: aMonto(intento.monto),
      };
      const resultado = decidir(aSituacion(fila), cobro);
      await guardarRespuesta(tx, {
        intentoId,
        medio: intento.medio,
        fila,
        respuesta,
        resultado,
      });
      return {
        codigo: fila.codigo,
        titularId: fila.titularId,
        estado: resultado.estado,
        aprobado: respuesta.aprobado,
        mensaje: respuesta.aprobado ? null : acotar(respuesta.mensaje),
      };
    });
  }

  async cobrosSinRespuesta(antesDe: Date): Promise<number[]> {
    const filas = await this.prisma.intentoDePago.findMany({
      where: { estado: 'EN_CURSO', creadoEn: { lt: antesDe } },
      select: { id: true },
      orderBy: { id: 'asc' },
    });
    return filas.map(({ id }) => id);
  }
}
