import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import type { PlazoDeCancelacion } from '../../cancelacion/api-cancelacion';
import type {
  AdicionalOfrecido,
  CatalogoDeAdicionales,
} from './catalogo-de-adicionales.port';
import { exigirTitularHabilitado } from './titular-habilitado';
import type { Titulares } from './titulares.port';
import type { TurnoDelLocal, TurnosPedidos } from './turnos-del-local.port';
import { avisoDeTurnosOcupados, type CanchasDelRango } from './turnos-ocupados';
import {
  type DependenciasDelTurno,
  exigirTopeDeLaWeb,
  type TopeDeLaWeb,
  turnosParaReservar,
} from './turnos-para-reservar';
import { TurnoNoDisponibleError } from '../dominio/turno-no-disponible.error';

/** Un turno de la reserva, con su precio y su parte del adelanto. */
export interface TurnoDelResumen {
  desde: string;
  hasta: string;
  precio: string;
  adelanto: string;
}

/** Todo lo que se ve antes de confirmar: montos, plazos de cancelación y material del local. */
export interface ResumenDeReserva {
  cancha: TurnoDelLocal['cancha'];
  fecha: string;
  /** Del primer turno al último. */
  desde: string;
  hasta: string;
  inicio: Date;
  /** Cada turno seguido que se separa; uno si se pidió uno. */
  turnos: TurnoDelResumen[];
  /** La suma de los turnos y el adelanto de ese total. */
  precio: string;
  adelanto: string;
  porcentajeDeAdelanto: number;
  minutosDeRetencion: number;
  plazos: PlazoDeCancelacion[];
  adicionales: AdicionalOfrecido[];
}

export interface DependenciasDelResumen extends DependenciasDelTurno {
  catalogo: CatalogoDeAdicionales;
  titulares: Titulares;
  reloj: Reloj;
  canchasDelRango: CanchasDelRango;
  topes: TopeDeLaWeb;
}

/** El resumen de uno o varios turnos seguidos libres antes de separarlos, con las reglas vigentes. */
export class ResumirReservaUseCase {
  constructor(private readonly de: DependenciasDelResumen) {}

  /** Desde la web: rige el tope de turnos seguidos. */
  async ejecutar(
    pedido: TurnosPedidos,
    titularId: number,
  ): Promise<ResumenDeReserva> {
    await exigirTopeDeLaWeb(this.de.topes, pedido.turnos);
    return this.paraElTitular(pedido, titularId);
  }

  async comoInvitado(pedido: TurnosPedidos) {
    await exigirTopeDeLaWeb(this.de.topes, pedido.turnos);
    return this.resumir(pedido, this.de.reloj.ahora());
  }

  /** Recepción no tiene tope de turnos ni ofrece el material al separar. */
  async desdeRecepcion(pedido: TurnosPedidos, titularId: number) {
    const { adicionales: _adicionales, ...resumen } = await this.paraElTitular(
      pedido,
      titularId,
    );
    return resumen;
  }

  private async paraElTitular(pedido: TurnosPedidos, titularId: number) {
    const ahora = this.de.reloj.ahora();
    await exigirTitularHabilitado(this.de.titulares, titularId, ahora);
    return this.resumir(pedido, ahora);
  }

  private async resumir(
    pedido: TurnosPedidos,
    ahora: Date,
  ): Promise<ResumenDeReserva> {
    const [elegidos, adicionales] = await Promise.all([
      turnosParaReservar(this.de, pedido).catch(async (error: unknown) => {
        if (!(error instanceof TurnoNoDisponibleError)) throw error;
        throw await avisoDeTurnosOcupados(this.de, pedido, error);
      }),
      this.de.catalogo.activos(),
    ]);
    return {
      cancha: elegidos.cancha,
      fecha: elegidos.fecha,
      desde: elegidos.desde,
      hasta: elegidos.hasta,
      inicio: elegidos.inicio,
      turnos: elegidos.turnos.map(({ desde, hasta, precio, adelanto }) => ({
        desde,
        hasta,
        precio: precio.enSoles(),
        adelanto: adelanto.enSoles(),
      })),
      precio: elegidos.precio.enSoles(),
      adelanto: elegidos.adelanto.enSoles(),
      porcentajeDeAdelanto: elegidos.porcentajeDeAdelanto,
      minutosDeRetencion: elegidos.plazo.valor,
      plazos: elegidos.regla.regla.plazosPara(elegidos.inicio, ahora),
      adicionales,
    };
  }
}
