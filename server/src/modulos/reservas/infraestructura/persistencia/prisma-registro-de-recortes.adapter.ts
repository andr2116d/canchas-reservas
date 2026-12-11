import { Inject, Injectable, Optional } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import {
  COLUMNAS_DEL_AUTOR,
  nombreDelAutor,
} from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { indiceUnicoViolado } from '../../../../compartido/infraestructura/prisma/indice-unico-violado';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  RecorteGuardado,
  RegistroDeRecortes,
} from '../../aplicacion/registro-de-recortes.port';
import type {
  DecisionDeRecorte,
  ReservaParaRecortar,
} from '../../dominio/recorte-de-turnos';
import {
  pagadoAplicableDeLasFilas,
  PAGOS_DEL_TURNO,
  devueltoAlCreditoEnRecortes,
  pagosDisponiblesParaPasarela,
  RECORTES_DE_LA_RESERVA,
} from './pagos-del-turno';
import {
  EmitirComprobantesUseCase,
  intentarEmitirDeDevolucion,
  intentarEmitirDePago,
} from '../../../comprobantes/api-comprobantes';
import { rechazarOperacionRepetida } from './prisma-pagos-de-reservas.adapter';
import { registrarPagoPresencialEn } from './registrar-pago-presencial';

const CAMPOS = {
  id: true,
  codigo: true,
  titularId: true,
  estado: true,
  venceEn: true,
  cancha: { select: { nombre: true } },
  titular: {
    select: {
      id: true,
      identidadValidadaEn: true,
      numeroDocumentoCifrado: true,
      ...COLUMNAS_DEL_AUTOR,
    },
  },
  reglaDeCancelacion: {
    select: {
      rangos: {
        select: { desdeHoras: true, porcentaje: true, ofreceCredito: true },
      },
    },
  },
  pagos: {
    ...PAGOS_DEL_TURNO,
    select: {
      ...PAGOS_DEL_TURNO.select,
      metodo: true,
      intentoDePagoId: true,
      intentoDePago: { select: { devoluciones: { select: { monto: true } } } },
    },
    orderBy: { id: 'asc' },
  },
  recortes: RECORTES_DE_LA_RESERVA,
  turnos: {
    select: { id: true, inicio: true, fin: true, precio: true, adelanto: true },
    orderBy: { inicio: 'asc' },
  },
} satisfies Prisma.ReservaSelect;

type Fila = Prisma.ReservaGetPayload<{ select: typeof CAMPOS }>;

function aReserva(cifrador: Cifrador, fila: Fila): ReservaParaRecortar {
  return {
    codigo: fila.codigo,
    estado: fila.estado,
    venceEn: fila.venceEn,
    titular: {
      id: fila.titular.id,
      identidadValidada: fila.titular.identidadValidadaEn !== null,
      tieneDocumento: fila.titular.numeroDocumentoCifrado !== null,
    },
    cliente: nombreDelAutor(cifrador, fila.titular),
    cancha: fila.cancha.nombre,
    pagado: pagadoAplicableDeLasFilas(fila.pagos, fila.recortes),
    pagos: pagosDisponiblesParaPasarela(fila.pagos, devueltoAlCreditoEnRecortes(fila.recortes)),
    rangos: fila.reglaDeCancelacion.rangos,
    turnos: fila.turnos.map(({ inicio, fin, precio, adelanto }) => ({
      inicio, fin, precio: aMonto(precio), adelanto: aMonto(adelanto),
    })),
  };
}

function datosDelRecorte(
  reservaId: number, personalId: number, recortadaEn: Date, decision: DecisionDeRecorte,
): Prisma.RecorteDeReservaUncheckedCreateInput {
  return {
    reservaId,
    recortadaPorId: personalId,
    recortadaEn,
    finAnterior: decision.finAnterior,
    finNuevo: decision.finNuevo,
    precioAnterior: decision.precioAnterior.enSoles(),
    precioNuevo: decision.precioNuevo.enSoles(),
    adelantoAnterior: decision.adelantoAnterior.enSoles(),
    adelantoNuevo: decision.adelantoNuevo.enSoles(),
    pagadoAntes: decision.pagadoAntes.enSoles(),
    retenido: decision.retenido.enSoles(),
    devolucionEnDinero: decision.devolucionEnDinero.enSoles(),
    devolucionEnCredito: decision.devolucionEnCredito.enSoles(),
    devolucionPorLaPasarela: decision.devolucionPorLaPasarela.enSoles(),
    devolucionAlCredito: decision.devolucionAlCredito.enSoles(),
    turnos: {
      create: decision.turnosQuitados.map((t) => ({
        inicio: t.inicio,
        fin: t.fin,
        precio: t.precio.enSoles(),
        adelanto: t.adelanto.enSoles(),
        minutosDeAnticipacion: t.minutosDeAnticipacion,
        desdeHoras: t.desdeHoras,
        porcentaje: t.porcentaje,
        anticipo: t.anticipo.enSoles(),
        devuelto: t.devuelto.enSoles(),
        retenido: t.retenido.enSoles(),
      })),
    },
  };
}

/** Recorta los últimos turnos de una reserva en una transacción atómica sobre PostgreSQL. */
@Injectable()
export class PrismaRegistroDeRecortesAdapter implements RegistroDeRecortes {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
    @Optional() private readonly comprobantes?: EmitirComprobantesUseCase,
  ) {}

  async buscar(codigo: string): Promise<ReservaParaRecortar | undefined> {
    const fila = await this.prisma.reserva.findUnique({ where: { codigo }, select: CAMPOS });
    return fila ? aReserva(this.cifrador, fila) : undefined;
  }

  async recortar(
    codigo: string,
    personalId: number,
    recortadaEn: Date,
    decidir: (reserva: ReservaParaRecortar) => DecisionDeRecorte,
  ): Promise<RecorteGuardado> {
    let operacionDeCobro: string | null = null;
    let operacionDeDevolucion: string | null = null;
    try {
      const { guardado, pagoId, devolucionId } = await this.prisma.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} FOR UPDATE`;
          const fila = await tx.reserva.findUnique({ where: { codigo }, select: CAMPOS });
          if (!fila) throw new ReservaNoEncontradaError();
          const decision = decidir(aReserva(this.cifrador, fila));
          operacionDeCobro = decision.cobro?.numeroOperacion ?? null;
          operacionDeDevolucion = decision.entregaEnElActo?.numeroOperacion ?? null;
          return this.persistir(tx, { fila, personalId, recortadaEn, decision });
        },
      );
      await intentarEmitirDePago(this.comprobantes, pagoId);
      await intentarEmitirDeDevolucion(this.comprobantes, { recorteId: devolucionId });
      return guardado;
    } catch (error) {
      if (operacionDeDevolucion && indiceUnicoViolado(error) === 'devolucion_de_recorte_numero_operacion_key') {
        const mensaje = 'Ese número de operación ya se usó en otra devolución.';
        throw new ConflictoError(mensaje, { numeroOperacion: mensaje });
      }
      return rechazarOperacionRepetida(this.prisma, error, operacionDeCobro);
    }
  }

  private async persistir(
    tx: Prisma.TransactionClient,
    { fila, personalId, recortadaEn, decision }: {
      fila: Fila;
      personalId: number;
      recortadaEn: Date;
      decision: DecisionDeRecorte;
    },
  ): Promise<{ guardado: RecorteGuardado; pagoId?: number; devolucionId?: number }> {
    await tx.reserva.update({
      where: { id: fila.id, estado: fila.estado },
      data: {
        fin: decision.finNuevo,
        precio: decision.precioNuevo.enSoles(),
        adelanto: decision.adelantoNuevo.enSoles(),
      },
    });
    await tx.turnoDeReserva.deleteMany({
      where: {
        reservaId: fila.id,
        inicio: { in: decision.turnosQuitados.map((t) => t.inicio) },
      },
    });
    const recorte = await tx.recorteDeReserva.create({
      data: datosDelRecorte(fila.id, personalId, recortadaEn, decision),
      select: { id: true },
    });
    const contexto = {
      reservaId: fila.id,
      titularId: fila.titularId,
      titularTieneDocumento: fila.titular.numeroDocumentoCifrado !== null,
      recorteId: recorte.id,
      personalId,
      recortadaEn,
      decision,
    };
    const { pagoId, devolucionId } = await this.registrarCobroYEntrega(tx, contexto);
    await this.registrarCreditoYPasarela(tx, contexto);
    return {
      guardado: { recorteId: recorte.id, titularId: fila.titularId, decision },
      pagoId,
      devolucionId,
    };
  }

  private async registrarCobroYEntrega(
    tx: Prisma.TransactionClient,
    c: ContextoDeMovimientos,
  ): Promise<{ pagoId?: number; devolucionId?: number }> {
    const { decision } = c;
    let pagoId: number | undefined;
    let devolucionId: number | undefined;
    if (decision.cobro) {
      const creado = await registrarPagoPresencialEn(tx, this.cifrador, {
        reservaId: c.reservaId,
        titularTieneDocumento: c.titularTieneDocumento,
        concepto: 'SALDO',
        cobro: decision.cobro,
        registradoPorId: c.personalId,
        registradoEn: c.recortadaEn,
      });
      pagoId = creado.pagoId;
    }
    if (decision.entregaEnElActo) {
      const creada = await tx.devolucionDeRecorte.create({
        data: {
          recorteId: c.recorteId,
          monto: decision.entregaEnElActo.monto.enSoles(),
          redondeo: decision.entregaEnElActo.redondeo.enSoles(),
          metodo: decision.entregaEnElActo.metodo,
          numeroOperacion: decision.entregaEnElActo.numeroOperacion,
          entregadaPorId: c.personalId,
          entregadaEn: c.recortadaEn,
        },
        select: { id: true },
      });
      devolucionId = creada.id;
    }
    return { pagoId, devolucionId };
  }

  private async registrarCreditoYPasarela(
    tx: Prisma.TransactionClient,
    { titularId, recorteId, personalId, recortadaEn, decision }: ContextoDeMovimientos,
  ) {
    if (decision.devolucionEnCredito.centimos > 0) {
      await tx.creditoDeRecorte.create({
        data: {
          recorteId,
          titularId,
          monto: decision.devolucionEnCredito.enSoles(),
          habilitadoPorId: personalId,
          habilitadoEn: recortadaEn,
        },
      });
    }
    if (decision.devolucionesPorLaPasarela.length > 0) {
      await tx.devolucionEnLinea.createMany({
        data: decision.devolucionesPorLaPasarela.map(({ intentoId, monto }) => ({
          intentoDePagoId: intentoId,
          motivo: 'RECORTE' as const,
          recorteId,
          monto: monto.enSoles(),
        })),
      });
    }
  }
}

interface ContextoDeMovimientos {
  reservaId: number;
  titularId: number;
  titularTieneDocumento: boolean;
  recorteId: number;
  personalId: number;
  recortadaEn: Date;
  decision: DecisionDeRecorte;
}
