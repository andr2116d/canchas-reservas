import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import {
  clienteDescifrado,
  COLUMNAS_DEL_CLIENTE,
} from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import type {
  AgendaDelLocal,
  CanchaDeLaAgenda,
  ReservaDeLaAgenda,
} from '../../aplicacion/agenda-del-local.port';
import { inicioDelUltimoTurno, ULTIMO_TURNO } from './ultimo-turno';

const CANCHA = { id: true, nombre: true, tipo: true } as const;

// Solo lo que recepción necesita para atender: nunca el documento ni el correo.
const FILA = {
  id: true,
  codigo: true,
  estado: true,
  inicio: true,
  fin: true,
  turnos: ULTIMO_TURNO,
  devolucionDeMaterial: {
    select: { total: true, estadoDelCargo: true, decisionDelCargo: true },
  },
  venceEn: true,
  checkInEn: true,
  precio: true,
  adelanto: true,
  ventanaDeLlegada: { select: { minutosAntes: true, minutosDespues: true } },
  ausencias: {
    where: { corregidaEn: { not: null } },
    select: { id: true },
    take: 1,
  },
  cancha: { select: CANCHA },
  titular: { select: COLUMNAS_DEL_CLIENTE },
} as const satisfies Prisma.ReservaSelect;

type FilaDeLaAgenda = Prisma.ReservaGetPayload<{ select: typeof FILA }>;

/** Lee las reservas de un día con el nombre y el celular del titular descifrados. */
@Injectable()
export class PrismaAgendaDelLocalAdapter implements AgendaDelLocal {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  canchas(): Promise<CanchaDeLaAgenda[]> {
    return this.prisma.cancha.findMany({
      select: CANCHA,
      orderBy: { id: 'asc' },
    });
  }

  async reservasDelDia(desde: Date, hasta: Date): Promise<ReservaDeLaAgenda[]> {
    const filas = await this.prisma.reserva.findMany({
      where: { inicio: { gte: desde, lt: hasta } },
      select: FILA,
      orderBy: [{ inicio: 'asc' }, { canchaId: 'asc' }],
    });
    return filas.map((fila) => this.aReserva(fila));
  }

  private aReserva({
    titular,
    precio,
    adelanto,
    ausencias,
    devolucionDeMaterial,
    turnos,
    ...fila
  }: FilaDeLaAgenda) {
    return {
      ...fila,
      inicioDelUltimoTurno: inicioDelUltimoTurno(turnos, fila.inicio),
      ausenciaCorregida: ausencias.length > 0,
      cargoRechazado:
        devolucionDeMaterial?.estadoDelCargo === 'PENDIENTE' &&
        devolucionDeMaterial.decisionDelCargo === 'RECHAZADO'
          ? devolucionDeMaterial.total.toFixed(2)
          : null,
      precio: aMonto(precio),
      adelanto: aMonto(adelanto),
      cliente: clienteDescifrado(this.cifrador, titular),
    };
  }
}
