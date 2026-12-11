import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { decidirGuardado } from '../dominio/guardado-de-la-tarifa';
import type { TarifaRepository } from '../dominio/tarifa.repository';
import { construirTarifa, type DatosDeTarifa } from './construir-tarifa';
import { exigirTipoDeCancha } from './tipo-pedido';
import { aVista, type VistaDeTarifa } from './vista-de-tarifa';

export type { DatosDeTarifa };

/** La tarifa como se escribió y la versión del tipo sobre la que se editó (vacía si no había). */
export interface PedidoDeTarifa extends DatosDeTarifa {
  versionLeida: number | null;
}

/**
 * Define la tarifa de un tipo de cancha. Rige desde que se guarda: las reservas hechas antes
 * conservan su precio. Guardar los mismos valores no es un cambio, y no pisa la tarifa que otra
 * persona guardó mientras se editaba.
 */
export class DefinirTarifaUseCase {
  constructor(
    private readonly tarifas: Pick<TarifaRepository, 'guardarSegun'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    tipoPedido: string,
    pedido: PedidoDeTarifa,
    administradorId: number,
  ): Promise<{ cambio: boolean; vigente: VistaDeTarifa }> {
    const tipo = exigirTipoDeCancha(tipoPedido);
    const tarifa = construirTarifa(tipo, pedido);
    const { cambio, vigente } = await this.tarifas.guardarSegun(
      tipo,
      (actual) =>
        decidirGuardado(actual, { tarifa, versionLeida: pedido.versionLeida }),
      { id: administradorId, en: this.reloj.ahora() },
    );
    // Sin tarifa por defecto, un guardado que no lanza siempre deja una versión vigente.
    if (!vigente) throw new Error('La tarifa quedó sin versión vigente.');
    return { cambio, vigente: aVista(vigente) };
  }
}
