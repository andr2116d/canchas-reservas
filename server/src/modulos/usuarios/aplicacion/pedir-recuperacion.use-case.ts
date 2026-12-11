import { Correo } from '../../../compartido/dominio/correo.value-object';
import { validarCampos } from '../../../compartido/dominio/validar-campos';
import type { AvisarUseCase } from '../../avisos/aplicacion/avisar.use-case';
import type { AccesoRepository } from '../dominio/acceso.repository';
import { vencimientoDelEnlace } from '../dominio/enlace-de-recuperacion';
import { correoDeEnlaceDeRecuperacion } from './correos-de-recuperacion';
import type { PiezasDeRecuperacion } from './piezas-de-recuperacion';

/**
 * Atiende el pedido de quien olvidó su contraseña. No dice si el correo está registrado: quien
 * llama responde siempre lo mismo.
 *
 * - Jugador activo: recibe por correo un enlace de un solo uso; los anteriores dejan de servir.
 * - Recepcionista activa: su correo institucional no tiene buzón, así que se avisa a
 *   administración para que le restablezca la contraseña en persona.
 * - Administrador activo: si hay correo de respaldo configurado, recibe allí el enlace de un solo
 *   uso; si no, no pasa nada y se usa el comando del servidor.
 * - Cualquier otro caso (sin cuenta o inactiva): no pasa nada.
 */
export class PedirRecuperacionUseCase {
  constructor(
    private readonly accesos: AccesoRepository,
    private readonly piezas: PiezasDeRecuperacion,
    private readonly avisos: AvisarUseCase,
    private readonly urlPublica: string,
  ) {}

  async ejecutar(direccion: string): Promise<void> {
    const { correo } = validarCampos({
      correo: () => Correo.crear(direccion),
    });
    const cuenta = await this.accesos.buscarPorCorreo(correo);
    if (cuenta?.estado !== 'ACTIVO') return;

    if (cuenta.rol === 'RECEPCIONISTA') {
      await this.avisarAAdministracion(cuenta.usuarioId);
    } else if (cuenta.rol === 'JUGADOR') {
      await this.enviarEnlace(cuenta.usuarioId, correo.direccion);
    } else if (
      cuenta.rol === 'ADMINISTRADOR' &&
      this.piezas.correoDeRecuperacionAdmin
    ) {
      await this.enviarEnlace(
        cuenta.usuarioId,
        this.piezas.correoDeRecuperacionAdmin,
      );
    }
  }

  private async avisarAAdministracion(usuarioId: number): Promise<void> {
    const { recuperacion, reloj } = this.piezas;
    await recuperacion.registrarPedido(usuarioId, reloj.ahora());
    await this.avisos.alRol(
      'ADMINISTRADOR',
      'RESTABLECIMIENTO_SOLICITADO',
      String(usuarioId),
    );
  }

  private async enviarEnlace(
    usuarioId: number,
    direccion: string,
  ): Promise<void> {
    const { recuperacion, generador, correos, reloj } = this.piezas;
    const ahora = reloj.ahora();
    const codigo = generador.generar();
    await recuperacion.reemplazarEnlace({
      usuarioId,
      codigoHash: generador.hashear(codigo),
      creadoEn: ahora,
      venceEn: vencimientoDelEnlace(ahora),
    });
    await correos.ejecutar(
      correoDeEnlaceDeRecuperacion(direccion, this.urlPublica, codigo),
    );
  }
}
