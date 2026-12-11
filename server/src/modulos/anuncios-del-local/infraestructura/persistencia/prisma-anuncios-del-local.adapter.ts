import { Inject, Injectable } from '@nestjs/common';
import {
  CIFRADOR,
  type Cifrador,
} from '../../../../compartido/aplicacion/cifrador.port';
import { PrismaService } from '../../../../compartido/infraestructura/prisma/prisma.service';
import type {
  AnunciosDelLocal,
  TurnoConSusDatos,
} from '../../aplicacion/anuncios-del-local.port';
import { VIGENCIA_DEL_ANUNCIO } from '../../dominio/anuncios-del-turno';

// El aviso del final sale antes del fin: se miran los turnos que terminan hasta 5 minutos después.
const ANTES_DEL_FIN = 5 * 60_000;

/** Las reservas con algo que anunciar y el registro de anuncios, en PostgreSQL. */
@Injectable()
export class PrismaAnunciosDelLocalAdapter implements AnunciosDelLocal {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CIFRADOR) private readonly cifrador: Cifrador,
  ) {}

  async turnosRecientes(ahora: Date): Promise<TurnoConSusDatos[]> {
    const desde = new Date(ahora.getTime() - VIGENCIA_DEL_ANUNCIO);
    const confirmadas = await this.confirmadasDesde(desde);
    const filas = await this.prisma.reserva.findMany({
      where: {
        OR: [
          { codigo: { in: [...confirmadas.keys()] } },
          { creadoEn: { gte: desde } },
          { checkInEn: { gte: desde } },
          { inicio: { gte: desde, lte: ahora } },
          {
            fin: { gte: desde, lte: new Date(ahora.getTime() + ANTES_DEL_FIN) },
          },
          { finalizadaEn: { gte: desde } },
        ],
      },
      orderBy: [{ inicio: 'asc' }, { id: 'asc' }],
      select: {
        codigo: true,
        canchaId: true,
        estado: true,
        creadoEn: true,
        inicio: true,
        fin: true,
        checkInEn: true,
        finalizadaEn: true,
        cancha: { select: { nombre: true } },
        titular: { select: { nombresCifrado: true } },
      },
    });
    return filas.map(({ cancha, titular, ...turno }) => ({
      ...turno,
      confirmadaEn: confirmadas.get(turno.codigo) ?? null,
      cancha: cancha.nombre,
      // Solo el primer nombre: es lo que se dice en voz alta en el local.
      nombre: this.cifrador
        .descifrar(titular.nombresCifrado)
        .trim()
        .split(/\s+/)[0],
    }));
  }

  /**
   * Cuándo el pago en línea confirmó cada reserva desde `desde`: el aviso «reserva pagada» que se
   * deja en la campana al confirmarse. Sale a varias personas: vale el primero.
   */
  private async confirmadasDesde(desde: Date): Promise<Map<string, Date>> {
    const avisos = await this.prisma.aviso.groupBy({
      by: ['referencia'],
      where: { tipo: 'RESERVA_PAGADA', creadoEn: { gte: desde } },
      _min: { creadoEn: true },
    });
    return new Map(
      avisos.flatMap(({ referencia, _min }) =>
        _min.creadoEn ? [[referencia, _min.creadoEn] as const] : [],
      ),
    );
  }

  async reclamar(clave: string, ahora: Date): Promise<boolean> {
    // Uno nuevo se toma; uno que falló se vuelve a tomar hasta 3 intentos. Dos a la vez: uno gana.
    const tomados = await this.prisma.$queryRaw<{ id: number }[]>`
      INSERT INTO anuncio_del_local (clave, estado, intentos, actualizado_en)
      VALUES (${clave}, 'enviando', 1, ${ahora})
      ON CONFLICT (clave) DO UPDATE
        SET estado = 'enviando', intentos = anuncio_del_local.intentos + 1,
          actualizado_en = ${ahora}
        WHERE anuncio_del_local.estado = 'fallido' AND anuncio_del_local.intentos < 3
      RETURNING id`;
    return tomados.length === 1;
  }

  async marcar(
    clave: string,
    resultado: 'ENVIADO' | 'FALLIDO',
    ahora: Date,
  ): Promise<void> {
    await this.prisma.anuncioDelLocal.updateMany({
      where: { clave, estado: 'ENVIANDO' },
      data: { estado: resultado, actualizadoEn: ahora },
    });
  }
}
