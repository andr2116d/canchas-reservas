import { ejecutarComando } from '../compartido/infraestructura/comandos/ejecutar-comando';
import { ConexionDeBaileys } from '../modulos/mensajes-al-jugador/infraestructura/whatsapp/baileys/conexion-de-baileys';

// Vincula por WhatsApp Web el número que envía los avisos (WHATSAPP_MODO=baileys, solo la demo):
// muestra un código de 8 letras para escribirlo en el celular y guarda la sesión cifrada en la base.
ejecutarComando(async (app) => {
  const numero = process.argv[2]?.trim() ?? '';
  if (!/^\d{10,15}$/.test(numero))
    throw new Error(
      'Indica el número con su código de país y sin «+», por ejemplo: 51987654321.',
    );
  await app
    .get(ConexionDeBaileys)
    .vincular(numero, (codigo) =>
      process.stdout.write(
        `En el celular de ${numero}: WhatsApp → Dispositivos vinculados → Vincular un dispositivo → Vincular con número de teléfono, y escribe el código ${codigo}\n`,
      ),
    );
  return 'Listo: el número quedó vinculado y su sesión está guardada en la base.';
}, 'No se pudo vincular WhatsApp.');
