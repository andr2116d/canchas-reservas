import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { Monto } from '../../../compartido/dominio/monto.value-object';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import {
  type CobroSolicitado,
  validarCobroPresencial,
} from '../../../compartido/dominio/cobro';
import { CodigoRepetidoError } from '../dominio/codigo-repetido.error';
import { MontosCambiaronError } from '../dominio/montos-cambiaron.error';
import { MAXIMO_DE_PENDIENTES_DE_PAGO } from '../dominio/reglas-de-la-reserva';
import type {
  AccesoParaSeparar,
  LimitesDePendientes,
  ReservaNueva,
  ReservaRepository,
} from '../dominio/reserva.repository';
import { TurnoNoDisponibleError } from '../dominio/turno-no-disponible.error';
import { VERSION_LEGAL_DEL_REGISTRO } from '../../usuarios/api-usuarios';
import type { AvisosDeReserva } from './avisos-de-reserva.port';
import type { CatalogoDeAdicionales } from './catalogo-de-adicionales.port';
import type { GeneradorDeCodigo } from './generador-de-codigo.port';
import { exigirTitularHabilitado } from './titular-habilitado';
import type { Titulares } from './titulares.port';
import type { TurnosPedidos } from './turnos-del-local.port';
import { avisoDeTurnosOcupados, type CanchasDelRango } from './turnos-ocupados';
import {
  type DependenciasDelTurno,
  exigirTopeDeLaWeb,
  type TopeDeLaWeb,
  type TurnosParaReservar,
  turnosParaReservar,
} from './turnos-para-reservar';

const INTENTOS_DE_CODIGO = 3;

/** Los turnos elegidos, los montos totales que se mostraron y el material que se pide tener listo. */
export interface PedidoDeReserva extends TurnosPedidos {
  titularId: number;
  precio: string;
  adelanto: string;
  adicionales: number[];
}

export interface ReservaSeparada {
  codigo: string;
  estado: 'PENDIENTE_DE_PAGO';
  venceEn: Date;
}

export type PedidoDeRecepcion = Omit<PedidoDeReserva, 'adicionales'> & {
  cobro: CobroSolicitado;
};

export interface DependenciasDeLaReserva extends DependenciasDelTurno {
  catalogo: CatalogoDeAdicionales;
  titulares: Titulares;
  reservas: ReservaRepository;
  codigos: GeneradorDeCodigo;
  avisos: AvisosDeReserva;
  reloj: Reloj;
  topes: TopeDeLaWeb;
  canchasDelRango: CanchasDelRango;
}

/** Los montos que vio la persona deben ser los vigentes: el precio no cambia al confirmar. */
function exigirMismosMontos(
  pedido: Pick<PedidoDeReserva, 'precio' | 'adelanto'>,
  { precio, adelanto }: TurnosParaReservar,
): void {
  const vistos = validarCampos({
    precio: () => Monto.crear(pedido.precio),
    adelanto: () => Monto.crear(pedido.adelanto),
  });
  if (
    vistos.precio.centimos !== precio.centimos ||
    vistos.adelanto.centimos !== adelanto.centimos
  ) {
    throw new MontosCambiaronError({
      precio: precio.enSoles(),
      adelanto: adelanto.enSoles(),
    });
  }
}

/**
 * Separa uno o varios turnos seguidos libres para su titular, todos o ninguno: quedan pendientes
 * de pago, con los montos y la regla de cancelación de este momento, se retienen hasta que vence
 * y se avisa al personal. Desde la web rige el tope de turnos; recepción no lo tiene.
 */
export class ReservarTurnoUseCase {
  constructor(private readonly de: DependenciasDeLaReserva) {}

  async ejecutar(pedido: PedidoDeReserva): Promise<ReservaSeparada> {
    const tope = await exigirTopeDeLaWeb(this.de.topes, pedido.turnos);
    const reserva = await this.prepararDelTitular(pedido);
    const { codigo, expiradas } = await this.guardar(
      pedido,
      {
        ...reserva,
        creadaPorId: pedido.titularId,
        canal: 'WEB',
        adicionalIds: await this.adicionalesActivos(pedido.adicionales),
      },
      { reservas: MAXIMO_DE_PENDIENTES_DE_PAGO, turnos: tope },
    );
    await this.avisar(codigo, expiradas);
    return { codigo, estado: 'PENDIENTE_DE_PAGO', venceEn: reserva.venceEn };
  }

  async comoInvitado(pedido: Omit<PedidoDeReserva, 'titularId'>, acceso: AccesoParaSeparar): Promise<ReservaSeparada> {
    if (acceso.versionLegalAceptada !== VERSION_LEGAL_DEL_REGISTRO) {
      throw new ConflictoError('Las condiciones cambiaron. Recarga la página y revísalas.', {});
    }
    const tope = await exigirTopeDeLaWeb(this.de.topes, pedido.turnos);
    const reserva = await this.preparar(pedido, this.de.reloj.ahora());
    const adicionalIds = await this.adicionalesActivos(pedido.adicionales);
    const invitada = await this.conAvisoDeOcupados(pedido, () => this.conCodigo((codigo) =>
      this.de.reservas.crearInvitada(
        { ...reserva, codigo, canal: 'WEB', adicionalIds }, acceso,
        { reservas: 1, turnos: tope },
      ),
    ));
    if (invitada.creada) await this.avisar(invitada.codigo, invitada.expiradas);
    return { codigo: invitada.codigo, estado: 'PENDIENTE_DE_PAGO', venceEn: invitada.venceEn };
  }

  async desdeRecepcion(pedido: PedidoDeRecepcion, creadaPorId: number) {
    const reserva = await this.prepararDelTitular(pedido);
    const cobro = validarCobroPresencial(pedido.cobro, (monto) => {
      if (monto.centimos < reserva.adelanto.centimos) {
        throw new ValorInvalidoError(
          `El adelanto mínimo es S/ ${reserva.adelanto.enSoles()}.`,
        );
      }
      if (monto.centimos > reserva.precio.centimos) {
        throw new ValorInvalidoError(
          `El monto no puede superar el precio total de S/ ${reserva.precio.enSoles()}.`,
        );
      }
    });
    const venceEn = null;
    const { codigo, expiradas } = await this.guardar(
      pedido,
      {
        ...reserva,
        venceEn,
        cobro,
        creadaPorId,
        canal: 'RECEPCION',
        adicionalIds: [],
      },
      { reservas: MAXIMO_DE_PENDIENTES_DE_PAGO },
    );
    await this.avisar(codigo, expiradas);
    return {
      codigo,
      estado: 'CONFIRMADA' as const,
      venceEn,
      ahora: this.de.reloj.ahora(),
    };
  }

  private async prepararDelTitular(pedido: Omit<PedidoDeReserva, 'adicionales'>) {
    const ahora = this.de.reloj.ahora();
    await exigirTitularHabilitado(this.de.titulares, pedido.titularId, ahora);
    return { ...await this.preparar(pedido, ahora), titularId: pedido.titularId };
  }

  private async preparar(pedido: Omit<PedidoDeReserva, 'titularId' | 'adicionales'>, ahora: Date) {
    const elegidos = await this.conAvisoDeOcupados(pedido, () =>
      turnosParaReservar(this.de, pedido),
    );
    exigirMismosMontos(pedido, elegidos);
    const { cancha, inicio, fin, precio, adelanto, regla, plazo } = elegidos;
    return {
      canchaId: cancha.id,
      canchaElegida: {
        tipo: cancha.tipo,
        tieneIluminacion: cancha.tieneIluminacion,
      },
      inicio,
      fin,
      precio,
      porcentajeDeAdelanto: elegidos.porcentajeDeAdelanto,
      adelanto,
      reglaDeCancelacionId: regla.id,
      creadaEn: ahora,
      venceEn: plazo.vencimiento(ahora, inicio),
      turnos: elegidos.turnos.map((turno) => ({
        inicio: turno.inicio,
        fin: turno.fin,
        precio: turno.precio,
        adelanto: turno.adelanto,
      })),
    };
  }

  /** Si algún turno ya no está libre, el aviso dice cuáles y qué otras canchas sirven. */
  private async conAvisoDeOcupados<T>(
    pedido: TurnosPedidos,
    paso: () => Promise<T>,
  ): Promise<T> {
    try {
      return await paso();
    } catch (error) {
      if (!(error instanceof TurnoNoDisponibleError)) throw error;
      throw await avisoDeTurnosOcupados(this.de, pedido, error);
    }
  }

  private async avisar(
    codigo: string,
    expiradas: { codigo: string; titularId: number }[],
  ) {
    await Promise.all([
      this.de.avisos.nuevaReserva(codigo),
      ...expiradas.map((vencida) =>
        this.de.avisos.reservaVencida(vencida.codigo, vencida.titularId),
      ),
    ]);
  }

  /** Los pedidos sin repetir y en el orden del catálogo; uno inactivo o inexistente se rechaza. */
  private async adicionalesActivos(pedidos: number[]): Promise<number[]> {
    const activos = await this.de.catalogo.activos();
    if (pedidos.some((id) => !activos.some((activo) => activo.id === id))) {
      throw new ConflictoError(
        'Uno de los materiales ya no está disponible. Revisa la lista.',
        {},
      );
    }
    return activos
      .filter((activo) => pedidos.includes(activo.id))
      .map((activo) => activo.id);
  }

  /**
   * Guarda con un código nuevo; devuelve el código y las reservas vencidas que expiró. Si otra
   * persona ganó alguno de los turnos, avisa cuál con el mapa de ahora.
   */
  private async guardar(
    pedido: TurnosPedidos,
    datos: Omit<ReservaNueva, 'codigo'>,
    limites: LimitesDePendientes,
  ) {
    return this.conAvisoDeOcupados(pedido, () => this.conCodigo(async (codigo) => ({
      codigo,
      expiradas: await this.de.reservas.crear({ ...datos, codigo }, limites),
    })));
  }

  private async conCodigo<T>(guardar: (codigo: string) => Promise<T>): Promise<T> {
    for (let intento = 1; ; intento++) {
      try {
        return await guardar(this.de.codigos.nuevo());
      } catch (error) {
        const repetido = error instanceof CodigoRepetidoError;
        if (!repetido || intento >= INTENTOS_DE_CODIGO) throw error;
      }
    }
  }
}
