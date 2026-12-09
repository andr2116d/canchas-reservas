import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { DocumentoIdentidad } from '../../../compartido/dominio/documento-identidad.value-object';
import { NombrePersona } from '../../../compartido/dominio/nombre-persona.value-object';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import type { VerificadorDePersonas } from '../../desafios/api-desafios';
import { nombreLegible } from '../dominio/nombre-legible';
import type { UsuarioRepository } from '../dominio/usuario.repository';
import type { ConsultaDeDni, DniConsultado } from './consulta-de-dni.port';

/** Lo que sabe el registro de un DNI, sin el dígito verificador ni otros datos. */
export type ResultadoDeLaConsulta =
  | { tipo: 'encontrado'; nombres: string; apellidos: string }
  | { tipo: 'no-encontrado' }
  | { tipo: 'no-disponible' }
  | { tipo: 'con-cuenta' };

/**
 * Trae los nombres y apellidos de un DNI para llenar el registro. Pide antes el desafío
 * anti-bots, y no consulta afuera un DNI que ya tiene cuenta de jugador. No guarda nada.
 */
export class ConsultarDniUseCase {
  constructor(
    private readonly registro: ConsultaDeDni,
    private readonly verificador: VerificadorDePersonas,
    private readonly usuarios: Pick<UsuarioRepository, 'existeConDocumento'>,
  ) {}

  async ejecutar(
    dni: string,
    desafio: string | undefined,
  ): Promise<ResultadoDeLaConsulta> {
    const { dni: documento } = validarCampos({
      dni: () => DocumentoIdentidad.crear('DNI', dni),
    });
    await this.exigirElDesafio(desafio);
    if (await this.usuarios.existeConDocumento(documento, 'JUGADOR'))
      return { tipo: 'con-cuenta' };
    return comoNombres(await this.registro.consultar(documento.numero));
  }

  private async exigirElDesafio(solucion: string | undefined): Promise<void> {
    if (solucion && (await this.verificador.verificar(solucion))) return;
    throw new ReglaInvalidaError({
      desafio: 'Espera a que termine la verificación y vuelve a intentarlo.',
    });
  }
}

/** Los nombres como se escriben; si no se podrían guardar en una cuenta, no se dan. */
function comoNombres(consultado: DniConsultado): ResultadoDeLaConsulta {
  if (consultado.tipo !== 'encontrado') return consultado;
  const { nombres, apellidoPaterno, apellidoMaterno } = consultado;
  try {
    return {
      tipo: 'encontrado',
      nombres: NombrePersona.crear(nombreLegible(nombres), 'nombres').texto,
      apellidos: NombrePersona.crear(
        nombreLegible(`${apellidoPaterno} ${apellidoMaterno}`),
        'apellidos',
      ).texto,
    };
  } catch (error) {
    if (error instanceof ValorInvalidoError) return { tipo: 'no-encontrado' };
    throw error;
  }
}
