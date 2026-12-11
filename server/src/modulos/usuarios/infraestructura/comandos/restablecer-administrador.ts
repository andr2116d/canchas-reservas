import { RestablecerAdministradorUseCase } from '../../aplicacion/restablecer-administrador.use-case';
import { ejecutarComando } from '../../../../compartido/infraestructura/comandos/ejecutar-comando';

/**
 * Restablece la contraseña de una cuenta activa de administración desde el
 * servidor (en local o como tarea puntual en producción) e imprime una temporal.
 */
ejecutarComando(async (app) => {
  const [correo] = process.argv.slice(2);
  if (!correo) {
    throw new Error('Indica el correo de la cuenta de administración.');
  }
  const resultado = await app
    .get(RestablecerAdministradorUseCase)
    .ejecutar(correo);
  return [
    `Contraseña temporal generada para ${resultado.correo}.`,
    `Contraseña temporal: ${resultado.contrasenaTemporal}`,
    'Vence en 7 días. Sus sesiones anteriores se cerraron; al entrar se pedirá cambiarla.',
  ].join('\n');
}, 'No se pudo restablecer la contraseña.');
