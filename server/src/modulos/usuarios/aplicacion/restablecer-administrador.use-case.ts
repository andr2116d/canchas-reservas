import type { Reloj } from '../../../compartido/aplicacion/reloj.port';
import { Correo } from '../../../compartido/dominio/correo.value-object';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import type { AccesoRepository } from '../dominio/acceso.repository';
import { Contrasena } from '../dominio/contrasena.value-object';
import { vencimientoDeTemporal } from '../dominio/contrasena-temporal';
import { generarContrasenaTemporal } from '../dominio/generar-contrasena-temporal';
import type { RecuperacionRepository } from '../dominio/recuperacion.repository';
import type { HasheadorContrasena } from './hasheador-contrasena.port';

export interface ResultadoDeRestablecimientoAdmin {
  correo: string;
  contrasenaTemporal: string;
  venceEn: Date;
}

const SIN_CUENTA_ACTIVA =
  'No hay una cuenta activa de administración con ese correo.';

/**
 * Genera una contraseña temporal para una cuenta activa de administración desde
 * el servidor, cierra sus sesiones activas y anula enlaces de recuperación previos.
 */
export class RestablecerAdministradorUseCase {
  constructor(
    private readonly accesos: AccesoRepository,
    private readonly recuperacion: RecuperacionRepository,
    private readonly hasheador: HasheadorContrasena,
    private readonly reloj: Reloj,
  ) {}

  async ejecutar(direccion: string): Promise<ResultadoDeRestablecimientoAdmin> {
    const { correo } = validarCampos({
      correo: () => Correo.crear(direccion),
    });
    const cuenta = await this.accesos.buscarPorCorreo(correo);
    if (cuenta?.estado !== 'ACTIVO' || cuenta.rol !== 'ADMINISTRADOR') {
      throw new ReglaInvalidaError({ correo: SIN_CUENTA_ACTIVA });
    }
    const contrasenaTemporal = generarContrasenaTemporal();
    const ahora = this.reloj.ahora();
    const venceEn = vencimientoDeTemporal(ahora);
    const hash = await this.hasheador.hashear(
      Contrasena.crear(contrasenaTemporal),
    );
    const aplicado = await this.recuperacion.restablecerAdministrador({
      usuarioId: cuenta.usuarioId,
      hash,
      venceEn,
      ahora,
    });
    if (!aplicado) {
      throw new ReglaInvalidaError({ correo: SIN_CUENTA_ACTIVA });
    }
    return { correo: correo.direccion, contrasenaTemporal, venceEn };
  }
}
