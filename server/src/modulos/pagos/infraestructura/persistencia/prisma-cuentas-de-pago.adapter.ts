import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import { creditoDisponible } from '../../../../compartido/infraestructura/prisma/credito-disponible';
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  AperturaGuardada,
  CobroPorAutenticar,
  CobroResuelto,
  CuentasDePago,
  PedidoSobreLaReserva,
  ReservaParaPagar,
} from '../../aplicacion/cuentas-de-pago.port';
import type {
  CobroSinRespuesta,
  RespuestaDeLaPasarela,
} from '../../aplicacion/pasarela-de-pagos.port';
import type {
  AperturaDelCobro,
  SituacionDelPago,
} from '../../dominio/apertura-del-cobro';
import { CAMPOS, aSituacion } from './reserva-para-pagar';
import { type DecidirResultado, resolverEn } from './respuesta-en-prisma';
import {
  bloquearReservaDelTitular,
  cobroQueEsperaAlBanco,
  tomarCobroPorAutenticar,
} from './autenticacion-en-prisma';
import {
  datosFiscalesCifrados,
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
        titular: {
          select: { versionLegalAceptada: true, correoCifrado: true },
        },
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
      correo: fila.titular.correoCifrado
        ? this.cifrador.descifrar(fila.titular.correoCifrado)
        : '',
      regla: fila.reglaDeCancelacion.rangos,
    };
  }

  async abrir(
    pedido: { titularId: number; codigo: string; ahora: Date; version: string },
    decidir: (
      situacion: SituacionDelPago,
      correoDeLaCuenta: string,
    ) => AperturaDelCobro,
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
    decidir: (
      situacion: SituacionDelPago,
      correoDeLaCuenta: string,
    ) => AperturaDelCobro,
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
    const pagador = await pagadorDe(tx, this.cifrador, titularId);
    const apertura = decidir(aSituacion(fila, credito), pagador.correo);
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
    const intentoId = await guardarCobroEnCurso(
      tx,
      { reservaId: fila.id, ahora },
      apertura,
      datosFiscalesCifrados(this.cifrador, apertura),
    );
    return { apertura, titularId, intentoId, pagador };
  }

  resolver(
    intentoId: number,
    respuesta: RespuestaDeLaPasarela & { ahora: Date },
    decidir: DecidirResultado,
  ): Promise<CobroResuelto> {
    return this.prisma.$transaction((tx) =>
      resolverEn(tx, intentoId, respuesta, decidir),
    );
  }

  async esperarAutenticacion(intentoId: number, ahora: Date): Promise<void> {
    await this.prisma.intentoDePago.updateMany({
      where: {
        id: intentoId,
        estado: 'EN_CURSO',
        medio: 'TARJETA',
        autenticacionPedidaEn: null,
      },
      data: { autenticacionPedidaEn: ahora },
    });
  }

  tomarAutenticacion(
    pedido: PedidoSobreLaReserva & { vigenteDesde: Date },
  ): Promise<CobroPorAutenticar> {
    return this.prisma.$transaction((tx) =>
      tomarCobroPorAutenticar(tx, this.cifrador, pedido),
    );
  }

  dejarAutenticacion(
    pedido: PedidoSobreLaReserva,
    mensaje: string,
    decidir: DecidirResultado,
  ): Promise<CobroResuelto> {
    return this.prisma.$transaction(async (tx) => {
      const reservaId = await bloquearReservaDelTitular(tx, pedido);
      const intentoId = await cobroQueEsperaAlBanco(tx, reservaId);
      const respuesta = {
        aprobado: false as const,
        mensaje,
        ahora: pedido.ahora,
      };
      return resolverEn(tx, intentoId, respuesta, decidir);
    });
  }

  async cobrosSinRespuesta(antesDe: Date): Promise<CobroSinRespuesta[]> {
    const filas = await this.prisma.intentoDePago.findMany({
      // Un QR espera a que lo escaneen: lo revisa su propia verificación, no esta consulta.
      where: {
        estado: 'EN_CURSO',
        creadoEn: { lt: antesDe },
        medio: { not: 'BILLETERA' },
      },
      select: {
        id: true,
        creadoEn: true,
        monto: true,
        reserva: { select: { codigo: true } },
      },
      orderBy: { id: 'asc' },
    });
    return filas.map(({ id, creadoEn, monto, reserva }) => ({
      intentoId: id,
      codigoDeReserva: reserva.codigo,
      monto: aMonto(monto),
      desde: creadoEn,
    }));
  }
}
