import { urlBaseDePruebas } from './url-base-de-pruebas';

// Cada archivo de pruebas trabaja contra la base de pruebas y sin exigir HTTPS.
process.env.DATABASE_URL = urlBaseDePruebas();
process.env.NODE_ENV = 'test';
// El desafío anti-bots del Libro de Reclamaciones se resuelve en milisegundos.
process.env.COSTO_DEL_DESAFIO = '1';
// Las pruebas cobran con la pasarela de demostración aunque el .env de desarrollo use Culqi.
process.env.PASARELA_DE_PAGOS = 'demostracion';
// WhatsApp nunca sale de las pruebas: se registra sin enviar y va al celular de cada titular.
process.env.WHATSAPP_MODO = 'registro';
process.env.WHATSAPP_DESTINO_DE_PRUEBA = '';
// Las pruebas no consultan DNI afuera aunque el .env de desarrollo tenga un token de APIs Perú.
process.env.CONSULTA_DE_DNI = 'ninguna';
// El altavoz del local nunca habla desde las pruebas, aunque el .env de desarrollo tenga Voice Monkey.
process.env.ALTAVOZ_DEL_LOCAL = 'ninguno';
