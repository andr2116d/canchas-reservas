import { Injectable } from '@nestjs/common';
import { aMonto } from '../../../../compartido/infraestructura/prisma/monto-de-la-base';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type { Prisma } from '../../../../generated/prisma/client';
import type {
  DevolucionEnLinea,
  DevolucionesEnLinea,
  ResultadoDeLaDevolucion,
  ResultadoDeReintento,
} from '../../aplicacion/devoluciones-en-linea.port';

// Tras estos intentos fallidos, la devolución queda fallida para que la atienda una persona.
const MAXIMO_DE_INTENTOS = 10;
// La pasarela puede tardar: la fila sigue bloqueada mientras responde.
const ESPERA_DE_LA_TRANSACCION = 60_000;

interface Pendiente {
  id: number;
  intentos: number;
  monto: Prisma.Decimal;
  codigo_de_cargo: string;
  codigo_de_reserva: string;
  titular_id: number;
}

/** Devoluciones sobre PostgreSQL: cada una se toma con su fila bloqueada, sin esperar a otra instancia. */
@Injectable()
export class PrismaDevolucionesEnLineaAdapter implements DevolucionesEnLinea {
  constructor(private readonly prisma: PrismaService) {}

  async prepararLasDeVencidas(): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Una instancia a la vez: el disparador del tope rechaza la fila que otra acaba de insertar
      // antes de que ON CONFLICT la descarte.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('devoluciones_de_vencidas'))::text`;
      await tx.$executeRaw`
        INSERT INTO devolucion_en_linea (intento_de_pago_id, motivo, monto)
        SELECT i.id, 'vencimiento', i.monto
        FROM intento_de_pago i
        JOIN reserva r ON r.id = i.reserva_id
        WHERE i.estado = 'aprobado' AND r.estado = 'expirada'
          AND NOT EXISTS (
            SELECT 1 FROM devolucion_en_linea d WHERE d.intento_de_pago_id = i.id
          )
        ON CONFLICT (intento_de_pago_id, motivo)
          WHERE recorte_id IS NULL AND ausencia_id IS NULL DO NOTHING`;
    });
  }

  conLaSiguiente(
    hacer: (devolucion: DevolucionEnLinea) => Promise<ResultadoDeLaDevolucion>,
    ahora: Date,
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        const [fila] = await tx.$queryRaw<Pendiente[]>`
          SELECT d.id, d.intentos, d.monto, i.codigo_de_cargo,
            r.codigo AS codigo_de_reserva, r.titular_id
          FROM devolucion_en_linea d
          JOIN intento_de_pago i ON i.id = d.intento_de_pago_id
          JOIN reserva r ON r.id = i.reserva_id
          WHERE d.estado = 'pendiente'
            AND (d.ultimo_intento_en IS NULL OR d.ultimo_intento_en < ${ahora})
          ORDER BY d.id
          LIMIT 1
          FOR UPDATE OF d SKIP LOCKED`;
        if (!fila) return undefined;
        const devolucion = aDevolucion(fila);
        const resultado = await hacer(devolucion);
        await guardarResultado(tx, fila, resultado, ahora);
        return { devolucion, resultado };
      },
      { timeout: ESPERA_DE_LA_TRANSACCION },
    );
  }

  reintentarFallida(
    id: number,
    administradorId: number,
    hacer: (devolucion: DevolucionEnLinea) => Promise<ResultadoDeLaDevolucion>,
    ahora: Date,
  ): Promise<ResultadoDeReintento> {
    return this.prisma.$transaction(
      async (tx) => {
        const [fila] = await tx.$queryRaw<(Pendiente & { estado: string })[]>`
          SELECT d.id, d.estado::text AS estado, d.intentos, d.monto, i.codigo_de_cargo,
            r.codigo AS codigo_de_reserva, r.titular_id
          FROM devolucion_en_linea d
          JOIN intento_de_pago i ON i.id = d.intento_de_pago_id
          JOIN reserva r ON r.id = i.reserva_id
          WHERE d.id = ${id}
          FOR UPDATE OF d`;
        if (!fila) return { tipo: 'NO_ENCONTRADA' as const };
        if (fila.estado !== 'fallida') return { tipo: 'NO_FALLIDA' as const };
        await tx.devolucionEnLinea.update({
          where: { id },
          data: {
            estado: 'PENDIENTE',
            intentos: 0,
            ultimoIntentoEn: ahora,
            mensaje: null,
            resueltaEn: null,
          },
        });
        await tx.reintentoDeIncidencia.create({
          data: {
            devolucionEnLineaId: id,
            ejecutadoPorId: administradorId,
            ocurridoEn: ahora,
          },
        });
        const devolucion = aDevolucion(fila);
        const resultado = await hacer(devolucion);
        await guardarResultado(tx, { ...fila, intentos: 0 }, resultado, ahora);
        return {
          tipo: 'EJECUTADA' as const,
          devolucion,
          resultado,
          estadoFinal: resultado.devuelta
            ? ('DEVUELTA' as const)
            : ('PENDIENTE' as const),
        };
      },
      { timeout: ESPERA_DE_LA_TRANSACCION },
    );
  }
}

function aDevolucion(fila: Pendiente): DevolucionEnLinea {
  return {
    id: fila.id,
    codigoDeReserva: fila.codigo_de_reserva,
    titularId: fila.titular_id,
    codigoDeCargo: fila.codigo_de_cargo,
    monto: aMonto(fila.monto),
  };
}

function guardarResultado(
  tx: Prisma.TransactionClient,
  fila: Pendiente,
  resultado: ResultadoDeLaDevolucion,
  ahora: Date,
) {
  const intentos = fila.intentos + 1;
  if (resultado.devuelta)
    return tx.devolucionEnLinea.update({
      where: { id: fila.id },
      data: {
        estado: 'DEVUELTA',
        codigoDeDevolucion: resultado.codigoDeDevolucion,
        intentos,
        ultimoIntentoEn: ahora,
        resueltaEn: ahora,
      },
    });
  const agotada = intentos >= MAXIMO_DE_INTENTOS;
  return tx.devolucionEnLinea.update({
    where: { id: fila.id },
    data: {
      estado: agotada ? 'FALLIDA' : 'PENDIENTE',
      intentos,
      ultimoIntentoEn: ahora,
      mensaje: resultado.mensaje,
      resueltaEn: agotada ? ahora : null,
    },
  });
}
