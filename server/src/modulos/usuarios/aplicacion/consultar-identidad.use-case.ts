import { NoEncontradoError } from '../../../compartido/dominio/dominio.error';
import type { TipoDocumento } from '../../../compartido/dominio/documento-identidad.value-object';
import type { Identidades } from './identidades.port';

export const CLIENTE_NO_ENCONTRADO = 'No encontramos la cuenta del cliente.';

export interface IdentidadALaVista {
  nombres: string;
  apellidos: string;
  tipoDocumento: TipoDocumento;
  validadaEn: Date | null;
}

/**
 * Lo que recepción ve para validar una cuenta: nombres y tipo de documento. El número no se
 * muestra: se lee del documento físico y lo compara el server.
 */
export class ConsultarIdentidadUseCase {
  constructor(private readonly identidades: Identidades) {}

  async ejecutar(usuarioId: number): Promise<IdentidadALaVista> {
    const identidad = await this.identidades.buscarJugador(usuarioId);
    if (!identidad) throw new NoEncontradoError(CLIENTE_NO_ENCONTRADO);
    return {
      nombres: identidad.nombres,
      apellidos: identidad.apellidos,
      tipoDocumento: identidad.documento.tipo,
      validadaEn: identidad.validadaEn,
    };
  }
}
