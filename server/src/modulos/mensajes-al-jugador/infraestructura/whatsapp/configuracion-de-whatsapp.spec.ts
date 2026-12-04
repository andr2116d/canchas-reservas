import { leerConfiguracionDeWhatsapp } from './configuracion-de-whatsapp';

describe('Configuración de WhatsApp', () => {
  it('sin modo fuera de producción, o en modo registro, no envía', () => {
    expect(leerConfiguracionDeWhatsapp({ NODE_ENV: 'development' })).toBeNull();
    expect(
      leerConfiguracionDeWhatsapp({ WHATSAPP_MODO: 'registro' }),
    ).toBeNull();
  });

  it('en modo meta pide el id del número y el token', () => {
    expect(
      leerConfiguracionDeWhatsapp({
        WHATSAPP_MODO: 'meta',
        WHATSAPP_ID_DEL_NUMERO: '1495941346929354',
        WHATSAPP_TOKEN: 'x',
      }),
    ).toEqual({
      idDelNumero: '1495941346929354',
      token: 'x',
      version: 'v27.0',
    });
    expect(() =>
      leerConfiguracionDeWhatsapp({
        WHATSAPP_MODO: 'meta',
        WHATSAPP_TOKEN: 'x',
      }),
    ).toThrow(/WHATSAPP_ID_DEL_NUMERO/);
    expect(() =>
      leerConfiguracionDeWhatsapp({
        WHATSAPP_MODO: 'meta',
        WHATSAPP_ID_DEL_NUMERO: '1',
      }),
    ).toThrow(/WHATSAPP_TOKEN/);
  });

  it('en producción el modo es obligatorio y uno desconocido no arranca', () => {
    expect(() =>
      leerConfiguracionDeWhatsapp({ NODE_ENV: 'production' }),
    ).toThrow(/WHATSAPP_MODO/);
    expect(() =>
      leerConfiguracionDeWhatsapp({ WHATSAPP_MODO: 'baileys' }),
    ).toThrow(/registro.*meta/);
  });
});
