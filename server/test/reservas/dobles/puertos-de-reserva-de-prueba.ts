import { MinutosParaPagar } from '../../../src/modulos/plazo-de-pago/api-plazo-de-pago';
import type {
  AdicionalOfrecido,
  CatalogoDeAdicionales,
} from '../../../src/modulos/reservas/aplicacion/catalogo-de-adicionales.port';
import type { AvisosDeReserva } from '../../../src/modulos/reservas/aplicacion/avisos-de-reserva.port';
import type { GeneradorDeCodigo } from '../../../src/modulos/reservas/aplicacion/generador-de-codigo.port';
import type {
  DatosDelTitular,
  Titulares,
} from '../../../src/modulos/reservas/aplicacion/titulares.port';

export class CatalogoDePrueba implements CatalogoDeAdicionales {
  readonly adicionales: AdicionalOfrecido[] = [];

  activos(): Promise<AdicionalOfrecido[]> {
    return Promise.resolve(this.adicionales);
  }
}

export class TitularesDePrueba implements Titulares {
  readonly cuentas = new Map<number, DatosDelTitular>();

  datosDe(usuarioId: number): Promise<DatosDelTitular | undefined> {
    return Promise.resolve(this.cuentas.get(usuarioId));
  }
}

/** Entrega los códigos en el orden dado y después inventa otros. */
export class CodigosDePrueba implements GeneradorDeCodigo {
  private siguiente = 0;

  constructor(private readonly codigos: string[] = []) {}

  nuevo(): string {
    this.siguiente += 1;
    return (
      this.codigos.shift() ?? `RSV${String(this.siguiente).padStart(3, '2')}`
    );
  }
}

/** Guarda las reservas avisadas: las nuevas al personal; las vencidas, ausentes y reubicadas a su titular. */
export class AvisosDeReservaDePrueba implements AvisosDeReserva {
  readonly nuevas: string[] = [];
  readonly vencidas: { codigo: string; titularId: number }[] = [];
  readonly ausentes: { codigo: string; titularId: number }[] = [];
  readonly reubicadas: { codigo: string; titularId: number }[] = [];
  readonly cancelacionesConDevolucion: string[] = [];
  readonly canceladasPorElPersonal: { codigo: string; titularId: number }[] =
    [];

  nuevaReserva(codigo: string): Promise<void> {
    this.nuevas.push(codigo);
    return Promise.resolve();
  }

  reservaVencida(codigo: string, titularId: number): Promise<void> {
    this.vencidas.push({ codigo, titularId });
    return Promise.resolve();
  }

  reservaAusente(codigo: string, titularId: number): Promise<void> {
    this.ausentes.push({ codigo, titularId });
    return Promise.resolve();
  }

  reservaReubicada(codigo: string, titularId: number): Promise<void> {
    this.reubicadas.push({ codigo, titularId });
    return Promise.resolve();
  }

  reservaCancelada(codigo: string, titularId: number): Promise<void> {
    this.canceladasPorElPersonal.push({ codigo, titularId });
    return Promise.resolve();
  }

  cancelacionConDevolucion(codigo: string): Promise<void> {
    this.cancelacionesConDevolucion.push(codigo);
    return Promise.resolve();
  }
}

/** El plazo para pagar que rige; empieza en los 15 minutos por defecto. */
export class PlazoDePrueba {
  minutos = 15;

  ejecutar(): Promise<MinutosParaPagar> {
    return Promise.resolve(MinutosParaPagar.restaurar(this.minutos));
  }
}

/** El tope de turnos seguidos que rige para la web; 4, como el de por defecto. */
export class TopeDePrueba {
  turnos = 4;

  ejecutar(): Promise<{ valor: number }> {
    return Promise.resolve({ valor: this.turnos });
  }
}

/** Las canchas del mismo tipo que la prueba da por libres en el rango; recuerda qué se pidió. */
export class CanchasDelRangoDePrueba {
  libres: { id: number; nombre: string }[] = [];
  readonly pedidos: { tipo: string; inicio: Date; fin: Date }[] = [];

  ejecutar(rango: { tipo: string; inicio: Date; fin: Date }) {
    this.pedidos.push(rango);
    return Promise.resolve({
      canchas: this.libres.map((cancha) => ({
        ...cancha,
        estado: 'DISPONIBLE',
      })),
    });
  }
}
