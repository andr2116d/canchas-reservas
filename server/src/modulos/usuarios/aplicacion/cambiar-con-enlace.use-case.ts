import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import { Contrasena } from '../dominio/contrasena.value-object';
import { MENSAJE_DE_ENLACE_INVALIDO } from '../dominio/enlace-de-recuperacion';
import { correoDeContrasenaCambiada } from './correos-de-recuperacion';
import type { HasheadorContrasena } from './hasheador-contrasena.port';
import type { PiezasDeRecuperacion } from './piezas-de-recuperacion';

/**
 * Cambia la contraseña con el enlace que llegó por correo. Una contraseña que no cumple las
 * reglas se rechaza antes de gastar el enlace, para que se pueda corregir y reintentar; un
 * enlace que no sirve se rechaza antes de calcular el hash, que es caro.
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
    const codigoHash = generador.hashear(codigo);
    const ahora = reloj.ahora();
    if (!(await recuperacion.sirveElEnlace(codigoHash, ahora)))
      throw enlaceInvalido();
    // El cambio vuelve a comprobar el enlace al gastarlo: dos pedidos a la vez aplican uno solo.
    const cuenta = await recuperacion.cambiarConEnlace({
      codigoHash,
      contrasenaHashNueva: await this.hasheador.hashear(contrasena),
      ahora,
    });
    if (!cuenta) throw enlaceInvalido();
    const destino =
      cuenta.rol === 'ADMINISTRADOR'
        ? this.piezas.correoDeRecuperacionAdmin
        : cuenta.correo;
    if (destino) {
      await correos.ejecutar(correoDeContrasenaCambiada(destino));
    }
  }
}

const enlaceInvalido = () =>
  new ReglaInvalidaError({ enlace: MENSAJE_DE_ENLACE_INVALIDO });
