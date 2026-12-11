import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { ConflictoError } from '../../../../compartido/dominio/dominio.error';
import {
  COLUMNAS_DEL_AUTOR,
  nombreDelAutor,
} from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { exclusionViolada } from '../../../../compartido/infraestructura/prisma/exclusion-violada';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  CorreccionDeAusencia,
  RegistroDeAusencias,
  ReservaParaAusencia,
} from '../../aplicacion/ausencia-de-reserva.use-case';
import { ReservaNoEncontradaError } from '../../../../compartido/dominio/reserva-no-encontrada.error';
import {
  devueltoAlCreditoEnRecortes,
  pagadoAplicableDeLasFilas,
  pagosDisponiblesParaPasarela,
  PAGOS_DEL_TURNO,
  RECORTES_DE_LA_RESERVA,
} from './pagos-del-turno';
import { esperarTurnoEnLaCancha } from './candado-de-la-cancha';
import { inicioDelUltimoTurno, ULTIMO_TURNO } from './ultimo-turno';

const CAMPOS = {
  id: true,
  codigo: true,
  titularId: true,
  estado: true,
  inicio: true,
  fin: true,
  adelanto: true,
  turnos: ULTIMO_TURNO,
  venceEn: true,
  ventanaDeLlegada: { select: { minutosAntes: true, minutosDespues: true } },
  cancha: { select: { nombre: true } },
  titular: { select: COLUMNAS_DEL_AUTOR },
  pagos: {
    where: PAGOS_DEL_TURNO.where,
    select: {
      concepto: true,
      monto: true,
      metodo: true,
      intentoDePagoId: true,
      intentoDePago: { select: { devoluciones: { select: { monto: true } } } },
    },
    orderBy: [{ registradoEn: 'asc' }, { id: 'asc' }],
  },
  recortes: RECORTES_DE_LA_RESERVA,
  // La única ausencia sin corregir, si la hay.
  ausencias: {
    where: { corregidaEn: null },
    select: {
      id: true,
      marcadaEn: true,
      devolucionAlCredito: true,
      _count: { select: { devoluciones: true, devolucionesEnLinea: true } },
    },
    take: 1,
  },
} satisfies Prisma.ReservaSelect;

type Fila = Prisma.ReservaGetPayload<{ select: typeof CAMPOS }>;
type Transaccion = Prisma.TransactionClient;

/** Guarda las marcas de ausencia y sus correcciones, una solicitud a la vez por reserva. */
@Injectable()
export class PrismaRegistroDeAusenciasAdapter implements RegistroDeAusencias {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async buscar(codigo: string) {
    const fila = await this.prisma.reserva.findUnique({
      where: { codigo },
      select: CAMPOS,
    });
    return fila ? this.aReserva(fila) : undefined;
  }

  marcar(
    codigo: string,
    marcadaPorId: number,
    marcadaEn: Date,
    decidir: Parameters<RegistroDeAusencias['marcar']>[3],
  ) {
    return this.prisma.$transaction(async (tx) => {
      const fila = await this.bloquear(tx, codigo);
      const decision = decidir(this.aReserva(fila));
      if (decision.tipo !== 'marcar') {
        return { ...decision, titularId: fila.titularId, devuelveEnRecepcion: false };
      }
      await this.guardarAusencia(tx, {
        reservaId: fila.id,
        marcadaPorId,
        marcadaEn,
        plan: decision.plan,
      });
      return {
        tipo: 'marcada' as const,
        codigo,
        marcadaEn,
        titularId: fila.titularId,
        devuelveEnRecepcion: decision.plan.devolucionEnDinero.centimos > 0,
      };
    });
  }

  private async guardarAusencia(
    tx: Transaccion,
    {
      reservaId,
      marcadaPorId,
      marcadaEn,
      plan,
    }: {
      reservaId: number;
      marcadaPorId: number;
      marcadaEn: Date;
      plan: Extract<
        ReturnType<Parameters<RegistroDeAusencias['marcar']>[3]>,
        { tipo: 'marcar' }
      >['plan'];
    },
  ) {
    // El check-in espera el mismo bloqueo: si ganó, la reserva ya no está confirmada.
    await tx.reserva.update({
      where: { id: reservaId, estado: 'CONFIRMADA' },
      data: { estado: 'AUSENTE' },
    });
    const ausencia = await tx.ausenciaDeReserva.create({
      data: {
        reservaId,
        marcadaEn,
        marcadaPorId,
        retenido: plan.retenido.enSoles(),
        devolucionEnDinero: plan.devolucionEnDinero.enSoles(),
        devolucionAlCredito: plan.devolucionAlCredito.enSoles(),
      },
      select: { id: true },
    });
    if (plan.porLaPasarela.length > 0) {
      await tx.devolucionEnLinea.createMany({
        data: plan.porLaPasarela.map(({ intentoId, monto }) => ({
          intentoDePagoId: intentoId,
          motivo: 'AUSENCIA',
          ausenciaId: ausencia.id,
          monto: monto.enSoles(),
        })),
      });
    }
  }

  async corregir(
    codigo: string,
    { corregidaPorId, corregidaEn, motivo }: CorreccionDeAusencia,
    exigir: Parameters<RegistroDeAusencias['corregir']>[2],
  ) {
    try {
      return await this.prisma.$transaction(async (tx) => {
        // Al volver a confirmarse ocupa su turno otra vez: espera a las demás de su cancha.
        const reserva = await tx.reserva.findUnique({
          where: { codigo },
          select: { canchaId: true },
        });
        if (reserva) await esperarTurnoEnLaCancha(tx, reserva.canchaId);
        const fila = await this.bloquear(tx, codigo);
        exigir(this.aReserva(fila));
        const [vigente] = fila.ausencias;
        if (!vigente)
          throw new ConflictoError(
            'La reserva no tiene una ausencia por corregir.',
            {},
          );
        await tx.ausenciaDeReserva.update({
          where: { id: vigente.id },
          data: { corregidaEn, corregidaPorId, motivoDeCorreccion: motivo },
        });
        await tx.reserva.update({
          where: { id: fila.id, estado: 'AUSENTE' },
          data: { estado: 'CONFIRMADA' },
        });
        return { tipo: 'corregida' as const, codigo, corregidaEn };
      });
    } catch (error) {
      // Al confirmarse otra vez vuelve a ocupar el turno: si alguien lo tomó, no se corrige.
      if (exclusionViolada(error, 'reserva_sin_cruces_excl'))
        throw new ConflictoError(
          'El turno ya está ocupado por otra reserva. La ausencia no se corrigió.',
          {},
        );
      throw error;
    }
  }

  /** Una solicitud espera a la otra antes de volver a leer el estado. */
  private async bloquear(tx: Transaccion, codigo: string): Promise<Fila> {
    await tx.$queryRaw`SELECT id FROM reserva WHERE codigo = ${codigo} FOR UPDATE`;
    const fila = await tx.reserva.findUnique({
      where: { codigo },
      select: CAMPOS,
    });
    if (!fila) throw new ReservaNoEncontradaError();
    return fila;
  }

  private aReserva({
    cancha,
    titular,
    adelanto,
    pagos,
    recortes,
    ventanaDeLlegada,
    ausencias,
    turnos,
    ...resto
  }: Fila): ReservaParaAusencia {
    const vigente = ausencias[0];
    const devolucionIniciada = vigente
      ? vigente._count.devoluciones > 0 ||
        vigente._count.devolucionesEnLinea > 0 ||
        vigente.devolucionAlCredito.greaterThan(0)
      : false;
    return {
      ...resto,
      inicioDelUltimoTurno: inicioDelUltimoTurno(turnos, resto.inicio),
      ventana: ventanaDeLlegada,
      cancha: cancha.nombre,
      cliente: nombreDelAutor(this.cifrador, titular),
      adelanto: aMonto(adelanto),
      pagado: pagadoAplicableDeLasFilas(pagos, recortes),
      pagos: pagosDisponiblesParaPasarela(
        pagos,
        devueltoAlCreditoEnRecortes(recortes),
      ),
      ausenteDesde: vigente?.marcadaEn ?? null,
      devolucionIniciada,
    };
  }
}
