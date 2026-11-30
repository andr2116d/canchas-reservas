import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { Contrasena } from '../dominio/contrasena.value-object';
import { MENSAJE_DE_ENLACE_INVALIDO } from '../dominio/enlace-de-recuperacion';
import { correoDeContrasenaCambiada } from './correos-de-recuperacion';
import type { HasheadorContrasena } from './hasheador-contrasena.port';
import type { PiezasDeRecuperacion } from './piezas-de-recuperacion';

/**
 * Cambia la contraseña con el enlace que llegó por correo. Una contraseña que no cumple las
 * reglas se rechaza antes de gastar el enlace, para que se pueda corregir y reintentar.
 */
export class CambiarConEnlaceUseCase {
  constructor(
    private readonly piezas: PiezasDeRecuperacion,
    private readonly hasheador: HasheadorContrasena,
  ) {}

  async ejecutar(codigo: string, nueva: string): Promise<void> {
    const { recuperacion, generador, correos, reloj } = this.piezas;
    const { contrasena } = validarCampos({
      contrasena: () => Contrasena.crear(nueva),
    });
    const correo = await recuperacion.cambiarConEnlace({
      codigoHash: generador.hashear(codigo),
      contrasenaHashNueva: await this.hasheador.hashear(contrasena),
      ahora: reloj.ahora(),
    });
    if (!correo) {
      throw new ReglaInvalidaError({ enlace: MENSAJE_DE_ENLACE_INVALIDO });
    }
    await correos.ejecutar(correoDeContrasenaCambiada(correo));
  }
}
