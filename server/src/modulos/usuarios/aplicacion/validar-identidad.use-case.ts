import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import {
  ConflictoError,
  NoEncontradoError,
} from '../../../compartido/dominio/dominio.error';
import { DocumentoIdentidad } from '../../../compartido/dominio/documento-identidad.value-object';
import { NombrePersona } from '../../../compartido/dominio/nombre-persona.value-object';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import { FechaNacimiento } from '../dominio/fecha-nacimiento.value-object';
import { CLIENTE_NO_ENCONTRADO } from './consultar-identidad.use-case';
import type { IdentidadGuardada, Identidades } from './identidades.port';

/** Lo que recepción lee del documento físico de quien tiene enfrente. */
export interface DatosDelDocumentoFisico {
  numeroDocumento: string;
  nombres: string;
  apellidos: string;
  /** AAAA-MM-DD. */
  fechaNacimiento: string;
}

const YA_VALIDADA = 'La cuenta ya está validada.';

/**
 * Valida una cuenta de jugador con su documento físico: el número debe ser el de la cuenta, y
 * los nombres y la fecha quedan como figuran en el documento. Se valida una sola vez.
 */
export class ValidarIdentidadUseCase {
  constructor(
    private readonly identidades: Identidades,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(
    usuarioId: number,
    datos: DatosDelDocumentoFisico,
    validadaPorId: number,
  ): Promise<{ validadaEn: Date }> {
    const guardada = await this.identidades.buscarJugador(usuarioId);
    if (!guardada) throw new NoEncontradoError(CLIENTE_NO_ENCONTRADO);
    if (guardada.validadaEn) throw new ConflictoError(YA_VALIDADA, {});
    const validadaEn = this.reloj.ahora();
    const campos = validarCampos({
      numeroDocumento: () => exigirElMismoDocumento(guardada, datos),
      nombres: () => NombrePersona.crear(datos.nombres, 'nombres'),
      apellidos: () => NombrePersona.crear(datos.apellidos, 'apellidos'),
      fechaNacimiento: () =>
        FechaNacimiento.crear(datos.fechaNacimiento, validadaEn),
    });
    const validada = await this.identidades.validar(usuarioId, {
      ...campos,
      validadaPorId,
      validadaEn,
    });
    if (!validada) throw new ConflictoError(YA_VALIDADA, {});
    return { validadaEn };
  }
}

function exigirElMismoDocumento(
  guardada: IdentidadGuardada,
  { numeroDocumento }: DatosDelDocumentoFisico,
): DocumentoIdentidad {
  const escrito = DocumentoIdentidad.crear(
    guardada.documento.tipo,
    numeroDocumento,
  );
  if (escrito.identificador() !== guardada.documento.identificador())
    throw new ValorInvalidoError(
      'No coincide con el documento de la cuenta. Valida solo con el documento de su titular.',
    );
  return escrito;
}
