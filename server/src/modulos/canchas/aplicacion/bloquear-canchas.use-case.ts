import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { Bloqueo } from '../dominio/bloqueo.entity';
import type { BloqueoRepository } from '../dominio/bloqueo.repository';
import type { Autoria, CanchaRepository } from '../dominio/cancha.repository';
import { type Rango, rangosDelBloqueo } from '../dominio/repeticion';
import { ReservasQueImpidenError } from '../dominio/reservas-que-impiden.error';
import {
  type DatosParaBloquear,
  leerPedidoDeBloqueo,
} from './leer-pedido-de-bloqueo';
import type { AvisosDeBloqueo } from './avisos-de-bloqueo.port';
import type { ReservasDeCancha } from './reservas-de-cancha.port';
import {
  aVistaDeBloqueo,
  aVistaDeReservaAfectada,
  type VistaDeBloqueo,
  type VistaDeReservaAfectada,
} from './vista-de-bloqueo';

export type { DatosParaBloquear };

const MAXIMO_DE_BLOQUEOS_POR_PEDIDO = 500;
const CHOCA_CON_RESERVAS =
  'Choca con reservas: reubícalas o cancélalas antes, o elige otras horas.';

export interface DependenciasDelBloqueo {
  canchas: Pick<CanchaRepository, 'listar'>;
  bloqueos: Pick<BloqueoRepository, 'chocan' | 'registrar'>;
  reservas: Pick<ReservasDeCancha, 'enRangos'>;
  reloj: Reloj;
  avisos?: Pick<AvisosDeBloqueo, 'emergenciaEnReservas'>;
}

export interface ResultadoDelBloqueo {
  bloqueos: VistaDeBloqueo[];
  /** Solo en una emergencia: reservas que quedan afectadas y que el jugador debe resolver. */
  reservasAfectadas: VistaDeReservaAfectada[];
}

const chocaConReservas = (reservas: VistaDeReservaAfectada[]) =>
  new ConflictoError(CHOCA_CON_RESERVAS, {}, { reservas });

/**
 * Bloquea una o varias canchas operativas por mantenimiento, una vez o con
 * repetición: se guardan todos los bloqueos o ninguno. Uno programado no se
 * guarda si choca con reservas; uno de emergencia sí, y devuelve las afectadas.
 */
export class BloquearCanchasUseCase {
  constructor(private readonly dependencias: DependenciasDelBloqueo) {}

  async ejecutar(
    datos: DatosParaBloquear,
    administradorId: number,
  ): Promise<ResultadoDelBloqueo> {
    const ahora = this.dependencias.reloj.ahora();
    const { primero, canchaIds } = leerPedidoDeBloqueo(datos, ahora);
    const rangos = rangosDelBloqueo(primero, datos.repeticion);
    if (rangos.length * canchaIds.length > MAXIMO_DE_BLOQUEOS_POR_PEDIDO)
      throw new ReglaInvalidaError({
        repeticion: `Son demasiados bloqueos a la vez: como máximo ${MAXIMO_DE_BLOQUEOS_POR_PEDIDO}.`,
      });
    const nombres = await this.canchasOperativas(canchaIds);
    await this.exigirSinCruces(canchaIds, rangos, ahora);
    const { vistas: afectadas, paraAviso } = await this.reservasAfectadas(
      canchaIds,
      rangos,
      nombres,
    );
    const programado = datos.tipo === 'PROGRAMADO';
    if (afectadas.length > 0 && programado) throw chocaConReservas(afectadas);
    const nuevos = canchaIds.flatMap((canchaId) =>
      rangos.map(({ inicio, fin }) =>
        Bloqueo.crear({
          canchaId,
          tipo: datos.tipo,
          motivo: datos.motivo,
          inicio,
          fin,
        }),
      ),
    );
    const guardados = await this.registrar(nuevos, nombres, {
      autoria: { ejecutadoPorId: administradorId, ocurridoEn: ahora },
      sinReservas: programado,
    });
    if (!programado && paraAviso.length > 0) {
      await this.dependencias.avisos?.emergenciaEnReservas(paraAviso);
    }
    return {
      bloqueos: guardados.map((bloqueo) =>
        aVistaDeBloqueo(
          { bloqueo, cancha: nombres.get(bloqueo.ficha.canchaId)! },
          ahora,
        ),
      ),
      reservasAfectadas: afectadas,
    };
  }

  /** Guarda los bloqueos; si al escribir apareció una reserva que choca, la informa igual que la revisión. */
  private registrar(
    nuevos: Bloqueo[],
    nombres: Map<number, string>,
    { autoria, sinReservas }: { autoria: Autoria; sinReservas: boolean },
  ): Promise<Bloqueo[]> {
    return this.dependencias.bloqueos
      .registrar(nuevos, autoria, { sinReservas })
      .catch((error: unknown) => {
        if (!(error instanceof ReservasQueImpidenError)) throw error;
        throw chocaConReservas(
          error.reservas.map((reserva) =>
            aVistaDeReservaAfectada(reserva, nombres.get(reserva.canchaId)!),
          ),
        );
      });
  }

  private async canchasOperativas(ids: number[]): Promise<Map<number, string>> {
    const porId = new Map(
      (await this.dependencias.canchas.listar()).map((c) => [c.id!, c.ficha]),
    );
    for (const id of ids) {
      const ficha = porId.get(id);
      if (!ficha)
        throw new ReglaInvalidaError({
          canchaIds: 'Elige canchas de la lista.',
        });
      if (ficha.estado === 'DESACTIVADA')
        throw new ReglaInvalidaError({
          canchaIds: `${ficha.nombre} está desactivada: ya no se puede reservar.`,
        });
    }
    return new Map(ids.map((id) => [id, porId.get(id)!.nombre]));
  }

  private async exigirSinCruces(
    canchaIds: number[],
    rangos: Rango[],
    ahora: Date,
  ): Promise<void> {
    const cruces = await this.dependencias.bloqueos.chocan(canchaIds, rangos);
    if (cruces.length > 0)
      throw new ConflictoError(
        'Ya hay un bloqueo en ese rango.',
        {},
        { bloqueos: cruces.map((c) => aVistaDeBloqueo(c, ahora)) },
      );
  }

  private async reservasAfectadas(
    canchaIds: number[],
    rangos: Rango[],
    nombres: Map<number, string>,
  ): Promise<{
    vistas: VistaDeReservaAfectada[];
    paraAviso: { codigo: string; titularId: number }[];
  }> {
    const consultas = canchaIds.flatMap((canchaId) =>
      rangos.map(({ inicio, fin }) => ({ canchaId, inicio, fin })),
    );
    const reservas = (await this.dependencias.reservas.enRangos(consultas)).sort(
      (a, b) => a.inicio.getTime() - b.inicio.getTime(),
    );
    const vistas = reservas.map((reserva) =>
      aVistaDeBloqueoAfectada(reserva, nombres.get(reserva.canchaId)!),
    );
    const vistasPorCodigo = new Map<string, number>();
    for (const reserva of reservas) {
      if (reserva.codigo && reserva.titularId !== undefined) {
        vistasPorCodigo.set(reserva.codigo, reserva.titularId);
      }
    }
    const paraAviso = [...vistasPorCodigo.entries()].map(
      ([codigo, titularId]) => ({ codigo, titularId }),
    );
    return { vistas, paraAviso };
  }
}

const aVistaDeBloqueoAfectada = aVistaDeReservaAfectada;
