import { PLANTILLAS } from '../../dominio/plantillas-de-whatsapp';
import {
  cuerpoDeLaPlantilla,
  leerUrlDeLosBotones,
  queHacerConLaPlantilla,
} from './plantillas-en-meta';

describe('Plantillas de WhatsApp en Meta', () => {
  it('cada plantilla es de utilidad, en español, con ejemplos y un botón a la web con la ruta al final', () => {
    expect(
      cuerpoDeLaPlantilla(
        PLANTILLAS.CHECK_IN,
        'https://laprevia.andr2116d.online',
      ),
    ).toEqual({
      name: 'laprevia_check_in',
      language: 'es',
      category: 'UTILITY',
      components: [
        {
          type: 'BODY',
          text: PLANTILLAS.CHECK_IN.cuerpo,
          example: { body_text: [PLANTILLAS.CHECK_IN.ejemplo] },
        },
        {
          type: 'BUTTONS',
          buttons: [
            {
              type: 'URL',
              text: 'Ver mi reserva',
              url: 'https://laprevia.andr2116d.online/{{1}}',
              example: [
                'https://laprevia.andr2116d.online/inicio/mis-reservas/7K3Q9X',
              ],
            },
          ],
        },
      ],
    });
  });

  it.each(Object.entries(PLANTILLAS))(
    '%s tiene un ejemplo por parámetro y un botón corto',
    (_, plantilla) => {
      const parametros = plantilla.cuerpo.match(/\{\{\d+\}\}/g) ?? [];

      expect(parametros).toEqual(
        plantilla.ejemplo.map((_, i) => `{{${i + 1}}}`),
      );
      expect(plantilla.boton.length).toBeLessThanOrEqual(25);
      expect(plantilla.nombre).toMatch(/^[a-z0-9_]{1,512}$/);
    },
  );

  it.each(Object.entries(PLANTILLAS))(
    '%s no empieza ni termina con un parámetro, como exige Meta',
    (_, plantilla) => {
      const sinSignos = plantilla.cuerpo.replace(/^[\s¡¿]+|[\s.,;:!?]+$/g, '');

      expect(sinSignos).not.toMatch(/^\{\{\d+\}\}|\{\{\d+\}\}$/);
    },
  );

  it('los botones solo apuntan a una web con HTTPS', () => {
    expect(leerUrlDeLosBotones('https://laprevia.andr2116d.online/')).toBe(
      'https://laprevia.andr2116d.online',
    );
    expect(() => leerUrlDeLosBotones('http://localhost:3000')).toThrow(/HTTPS/);
    expect(() => leerUrlDeLosBotones(undefined)).toThrow(/HTTPS/);
  });

  it('crea la que falta, reenvía la rechazada y deja en paz la que está en revisión o aprobada', () => {
    expect(queHacerConLaPlantilla(undefined)).toBe('CREAR');
    expect(queHacerConLaPlantilla({ id: '1', status: 'REJECTED' })).toBe(
      'EDITAR',
    );
    expect(queHacerConLaPlantilla({ id: '1', status: 'PENDING' })).toBe(
      'ESPERAR',
    );
    expect(queHacerConLaPlantilla({ id: '1', status: 'APPROVED' })).toBe(
      'ESPERAR',
    );
  });
});
