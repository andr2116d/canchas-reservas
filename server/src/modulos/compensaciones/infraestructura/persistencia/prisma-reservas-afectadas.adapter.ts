import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { clienteDescifrado } from '../../../../compartido/infraestructura/cifrado/nombre-del-autor';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type {
  ReservaAfectada,
  ReservasAfectadas,
} from '../../aplicacion/reservas-afectadas.port';

// Una emergencia afecta a pocas reservas; el tope solo evita una consulta sin límite.
const TOPE = 200;

interface FilaAfectada {
  codigo: string;
  estado: 'pendiente_de_pago' | 'confirmada';
  inicio: Date;
  fin: Date;
  cancha: string;
  motivo: string;
  bloqueoInicio: Date;
  bloqueoFin: Date;
  nombresCifrado: string;
  apellidosCifrado: string;
  celularCifrado: string | null;
}

/**
 * Reservas que esperan su turno (una pendiente que no venció o una confirmada) y se cruzan, aunque
 * sea en parte, con un bloqueo de emergencia de su cancha mientras dura o hasta que se liberó.
 */
@Injectable()
export class PrismaReservasAfectadasAdapter implements ReservasAfectadas {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async porEmergencia(ahora: Date): Promise<ReservaAfectada[]> {
    const filas = await this.prisma.$queryRaw<FilaAfectada[]>`
      SELECT DISTINCT ON (r.inicio, r.id)
        r.codigo, r.estado::text AS estado, r.inicio, r.fin, c.nombre AS cancha, b.motivo,
        b.inicio AS "bloqueoInicio", COALESCE(b.liberado_en, b.fin) AS "bloqueoFin",
        u.nombres_cifrado AS "nombresCifrado", u.apellidos_cifrado AS "apellidosCifrado",
        u.celular_cifrado AS "celularCifrado"
      FROM reserva r
      JOIN cancha c ON c.id = r.cancha_id
      JOIN usuario u ON u.id = r.titular_id
      JOIN bloqueo_de_cancha b ON b.cancha_id = r.cancha_id AND b.tipo = 'emergencia'
        AND b.inicio < r.fin AND COALESCE(b.liberado_en, b.fin) > r.inicio
      WHERE r.fin > ${ahora}
        AND (r.estado = 'confirmada'
          OR (r.estado = 'pendiente_de_pago' AND (r.vence_en IS NULL OR r.vence_en > ${ahora})))
      ORDER BY r.inicio, r.id, b.inicio
      LIMIT ${TOPE}`;
    return filas.map((fila) => ({
      codigo: fila.codigo,
      estado: fila.estado === 'confirmada' ? 'CONFIRMADA' : 'PENDIENTE_DE_PAGO',
      cliente: clienteDescifrado(this.cifrador, fila),
      cancha: fila.cancha,
      inicio: fila.inicio,
      fin: fila.fin,
      bloqueo: {
        motivo: fila.motivo,
        inicio: fila.bloqueoInicio,
        fin: fila.bloqueoFin,
      },
    }));
  }
}
