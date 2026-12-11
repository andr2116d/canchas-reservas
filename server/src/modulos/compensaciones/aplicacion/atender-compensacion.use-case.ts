import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import type { CobroSolicitado } from '../../../compartido/dominio/cobro';
import { esCodigoDeReserva } from '../../../compartido/dominio/codigo-de-reserva';
import {
  type EstadoDeCompensacion,
  estadoDeCompensacion,
  porEntregar,
} from '../../../compartido/dominio/estado-de-compensacion';
import {
  decidirDevolucion,
  exigirCreditoPorHabilitar,
} from '../dominio/atencion-de-compensacion';
import { CompensacionNoEncontradaError } from '../dominio/compensacion-no-encontrada.error';
import type {
  CompensacionEnLista,
  RegistroDeCompensaciones,
} from '../dominio/registro-de-compensaciones.repository';
import type { AvisosDeCompensacion } from './avisos-de-compensacion.port';

/** Una compensación como la ve recepción, con lo que falta y su estado. */
export type CompensacionALaVista = Omit<
  CompensacionEnLista,
  'importe' | 'entregado' | 'creditoHabilitado'
> & {
  importe: string;
  entregado: string;
  pendiente: string;
  estado: EstadoDeCompensacion;
};

function aLaVista(compensacion: CompensacionEnLista): CompensacionALaVista {
  const {
    importe,
    entregado,
    creditoHabilitado: _habilitado,
    ...resto
  } = compensacion;
  return {
    ...resto,
    importe: importe.enSoles(),
    entregado: entregado.enSoles(),
    pendiente: porEntregar(compensacion).enSoles(),
    estado: estadoDeCompensacion(compensacion),
  };
}

const exigirCodigo = (codigo: string) => {
  if (!esCodigoDeReserva(codigo)) throw new CompensacionNoEncontradaError();
};

/** Lo pendiente por devolver o acreditar, de la cancelación más antigua a la más reciente. */
export class ConsultarCompensacionesUseCase {
  constructor(
    private readonly registro: Pick<RegistroDeCompensaciones, 'pendientes'>,
  ) {}

  async pendientes(): Promise<{ porDevolver: CompensacionALaVista[] }> {
    return { porDevolver: (await this.registro.pendientes()).map(aLaVista) };
  }
}

/** Recepción entrega dinero de una compensación, en partes si hace falta, y avisa al titular. */
export class RegistrarDevolucionUseCase {
  constructor(
    private readonly registro: Pick<
      RegistroDeCompensaciones,
      | 'registrarDevolucion'
      | 'registrarDevolucionDeRecorte'
      | 'registrarDevolucionDeAusencia'
    >,
    private readonly avisos: Pick<AvisosDeCompensacion, 'devolucionRegistrada'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    codigo: string,
    personalId: number,
    solicitada: CobroSolicitado,
  ) {
    exigirCodigo(codigo);
    const atendida = await this.registro.registrarDevolucion(
      codigo,
      { personalId, en: this.reloj.ahora() },
      (compensacion) => decidirDevolucion(compensacion, solicitada),
    );
    await this.avisos.devolucionRegistrada(codigo, atendida.titularId);
    return {
      codigo,
      entregado: atendida.entregado.enSoles(),
      pendiente: porEntregar(atendida).enSoles(),
      estado: estadoDeCompensacion({
        ...atendida,
        forma: 'DINERO',
        creditoHabilitado: false,
      }),
    };
  }

  async ejecutarDeRecorte(
    recorteId: number,
    personalId: number,
    solicitada: CobroSolicitado,
  ) {
    if (!Number.isInteger(recorteId) || recorteId <= 0 || !this.registro.registrarDevolucionDeRecorte)
      throw new CompensacionNoEncontradaError();
    const atendida = await this.registro.registrarDevolucionDeRecorte(
      recorteId,
      { personalId, en: this.reloj.ahora() },
      (compensacion) => decidirDevolucion(compensacion, solicitada),
    );
    await this.avisos.devolucionRegistrada(atendida.codigo, atendida.titularId);
    return {
      recorteId,
      codigo: atendida.codigo,
      entregado: atendida.entregado.enSoles(),
      pendiente: porEntregar(atendida).enSoles(),
      estado: estadoDeCompensacion({
        ...atendida,
        forma: 'DINERO',
        creditoHabilitado: false,
      }),
    };
  }

  async ejecutarDeAusencia(
    ausenciaId: number,
    personalId: number,
    solicitada: CobroSolicitado,
  ) {
    if (
      !Number.isInteger(ausenciaId) ||
      ausenciaId <= 0 ||
      !this.registro.registrarDevolucionDeAusencia
    )
      throw new CompensacionNoEncontradaError();
    const atendida = await this.registro.registrarDevolucionDeAusencia(
      ausenciaId,
      { personalId, en: this.reloj.ahora() },
      (compensacion) => decidirDevolucion(compensacion, solicitada),
    );
    await this.avisos.devolucionRegistrada(atendida.codigo, atendida.titularId);
    return {
      ausenciaId,
      codigo: atendida.codigo,
      entregado: atendida.entregado.enSoles(),
      pendiente: porEntregar(atendida).enSoles(),
      estado: estadoDeCompensacion({
        ...atendida,
        forma: 'DINERO',
        creditoHabilitado: false,
      }),
    };
  }
}

/** Recepción habilita el crédito de una compensación a favor del titular y le avisa. */
export class HabilitarCreditoUseCase {
  constructor(
    private readonly registro: Pick<
      RegistroDeCompensaciones,
      'habilitarCredito'
    >,
    private readonly avisos: Pick<AvisosDeCompensacion, 'creditoHabilitado'>,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(codigo: string, personalId: number) {
    exigirCodigo(codigo);
    const atendida = await this.registro.habilitarCredito(
      codigo,
      { personalId, en: this.reloj.ahora() },
      exigirCreditoPorHabilitar,
    );
    await this.avisos.creditoHabilitado(codigo, atendida.titularId);
    return {
      codigo,
      importe: atendida.importe.enSoles(),
      estado: 'HABILITADO' as const,
    };
  }
}
