import {
  PLANTILLA_DEL_CODIGO_DE_RESERVAS,
  type PlantillaDeWhatsapp,
} from '../../dominio/plantillas-de-whatsapp';

const RUTA_DE_EJEMPLO = 'inicio/mis-reservas/7K3Q9X';

/**
 * El pedido para crear una plantilla de utilidad en Meta (POST /{id-de-la-cuenta}/message_templates):
 * el cuerpo con un ejemplo por parámetro y un botón con URL cuyo final es la ruta de la reserva.
 */
export function cuerpoDeLaPlantilla(
  plantilla: PlantillaDeWhatsapp,
  urlDeLosBotones: string,
) {
  return {
    name: plantilla.nombre,
    language: 'es',
    category: 'UTILITY',
    components: [
      {
        type: 'BODY',
        text: plantilla.cuerpo,
        example: { body_text: [plantilla.ejemplo] },
      },
      {
        type: 'BUTTONS',
        buttons: [
          {
            type: 'URL',
            text: plantilla.boton,
            url: `${urlDeLosBotones}/{{1}}`,
            example: [`${urlDeLosBotones}/${RUTA_DE_EJEMPLO}`],
          },
        ],
      },
    ],
  };
}

/** La web de los botones queda fija en cada plantilla aprobada: debe ser la pública, con HTTPS. */
export function leerUrlDeLosBotones(url: string | undefined): string {
  const limpia = url?.trim().replace(/\/+$/, '');
  if (!limpia?.startsWith('https://'))
    throw new Error('Indica la web pública de La Previa, con HTTPS.');
  return limpia;
}

export interface PlantillaExistente {
  id: string;
  status: string;
}

/** Meta no deja crear otra con el mismo nombre: una rechazada se edita y vuelve a revisión. */
export function queHacerConLaPlantilla(
  existente: PlantillaExistente | undefined,
): 'CREAR' | 'EDITAR' | 'ESPERAR' {
  if (!existente) return 'CREAR';
  return existente.status === 'REJECTED' ? 'EDITAR' : 'ESPERAR';
}

/** La plantilla de autenticación usa el texto de Meta y permite copiar el código. */
export function cuerpoDeLaPlantillaDelCodigo() {
  return {
    name: PLANTILLA_DEL_CODIGO_DE_RESERVAS,
    language: 'es',
    category: 'AUTHENTICATION',
    components: [
      { type: 'BODY', add_security_recommendation: true },
      { type: 'FOOTER', code_expiration_minutes: 10 },
      {
        type: 'BUTTONS',
        buttons: [
          { type: 'OTP', otp_type: 'COPY_CODE', text: 'Copiar código' },
        ],
      },
    ],
  };
}
