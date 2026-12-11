import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import type { ClientesDeRecepcionUseCase } from '../../usuarios/api-usuarios';
import type {
  ListarMisReservasUseCase,
  ReservaEnMiLista,
} from '../../reservas/api-reservas';
import type {
  ReservaAfectada,
  ReservasAfectadas,
} from './reservas-afectadas.port';

/** Las reservas por jugar que una emergencia dejó sin cancha, de la más cercana. */
export class AfectadasPorEmergenciaUseCase {
  constructor(
    private readonly reservas: ReservasAfectadas,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(): Promise<{ afectadas: ReservaAfectada[] }> {
    return {
      afectadas: await this.reservas.porEmergencia(this.reloj.ahora()),
    };
  }
}

/**
 * Un cliente encontrado por documento o celular, con sus reservas por jugar. Un mismo documento
 * puede tener la ficha sin cuenta de recepción y la cuenta web: `tieneCuenta` las distingue.
 */
export interface ClienteConReservas {
  cliente: {
    nombre: string;
    tipoDocumento: string;
    numeroDocumento: string;
    tieneCuenta: boolean;
  };
  proximas: ReservaEnMiLista[];
}

/** Busca a los clientes por documento o celular y trae las reservas que pueden cancelarse. */
export class BuscarReservasDelClienteUseCase {
  constructor(
    private readonly clientes: Pick<ClientesDeRecepcionUseCase, 'buscar'>,
    private readonly reservas: Pick<ListarMisReservasUseCase, 'ejecutar'>,
  ) {}

  async ejecutar(busqueda: {
    tipoDocumento?: string;
    numeroDocumento?: string;
    celular?: string;
  }): Promise<{ clientes: ClienteConReservas[] }> {
    const encontrados = await this.clientes.buscar(busqueda);
    const clientes = await Promise.all(
      encontrados.map(async (encontrado) => ({
        cliente: {
          nombre: encontrado.nombre,
          tipoDocumento: encontrado.tipoDocumento,
          numeroDocumento: encontrado.numeroDocumento,
          tieneCuenta: encontrado.tieneCuenta,
        },
        proximas: (await this.reservas.ejecutar(encontrado.id, {})).proximas,
      })),
    );
    return { clientes };
  }
}
