import { Monto } from '../../../src/compartido/dominio/monto.value-object';
import type { AvisosDeCompensacion } from '../../../src/modulos/compensaciones/aplicacion/avisos-de-compensacion.port';
import type { CompensacionPorAtender } from '../../../src/modulos/compensaciones/dominio/atencion-de-compensacion';
import type {
  CompensacionEnLista,
  RegistroDeCompensaciones,
} from '../../../src/modulos/compensaciones/dominio/registro-de-compensaciones.repository';
import { CompensacionNoEncontradaError } from '../../../src/modulos/compensaciones/dominio/compensacion-no-encontrada.error';
import type { CobroDeReserva } from '../../../src/compartido/dominio/cobro';

type EnMemoria = CompensacionEnLista & {
  titularId: number;
  entregas: CobroDeReserva[];
};

/** Compensaciones en memoria, con las mismas reglas de suma que la base. */
export class CompensacionesDePrueba implements RegistroDeCompensaciones {
  constructor(readonly compensaciones: EnMemoria[] = []) {}

  pendientes() {
    return Promise.resolve(
      this.compensaciones.filter((c) =>
        c.forma === 'CREDITO'
          ? !c.creditoHabilitado
          : c.entregado.centimos < c.importe.centimos,
      ),
    );
  }

  registrarDevolucion(
    codigo: string,
    _quien: unknown,
    decidir: (c: CompensacionPorAtender) => CobroDeReserva,
  ) {
    return this.atender(codigo, (c) => {
      const entrega = decidir(c);
      c.entregas.push(entrega);
      c.entregado = Monto.desdeCentimos(
        c.entregado.centimos + entrega.monto.centimos,
      );
    });
  }

  habilitarCredito(
    codigo: string,
    _quien: unknown,
    exigir: (c: CompensacionPorAtender) => void,
  ) {
    return this.atender(codigo, (c) => {
      exigir(c);
      c.creditoHabilitado = true;
    });
  }

  creditoDisponible(titularId: number) {
    const centimos = this.compensaciones
      .filter((c) => c.titularId === titularId && c.creditoHabilitado)
      .reduce((suma, c) => suma + c.importe.centimos, 0);
    return Promise.resolve(Monto.desdeCentimos(centimos));
  }

  private atender(codigo: string, hacer: (c: EnMemoria) => void) {
    const compensacion = this.compensaciones.find((c) => c.codigo === codigo);
    if (!compensacion)
      return Promise.reject(new CompensacionNoEncontradaError());
    try {
      hacer(compensacion);
    } catch (error) {
      return Promise.reject(error as Error);
    }
    const { titularId, importe, entregado } = compensacion;
    return Promise.resolve({ titularId, importe, entregado });
  }
}

export class AvisosDeCompensacionDePrueba implements AvisosDeCompensacion {
  readonly devoluciones: string[] = [];
  readonly creditos: string[] = [];

  devolucionRegistrada(codigo: string) {
    this.devoluciones.push(codigo);
    return Promise.resolve();
  }

  creditoHabilitado(codigo: string) {
    this.creditos.push(codigo);
    return Promise.resolve();
  }
}
