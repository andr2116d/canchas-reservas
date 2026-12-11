import { leerCorreoDeRecuperacionAdmin } from './correo-de-recuperacion-admin';

describe('leerCorreoDeRecuperacionAdmin', () => {
  it('devuelve null si la variable no está configurada o está vacía', () => {
    expect(leerCorreoDeRecuperacionAdmin({}, 'laprevia.pe')).toBeNull();
    expect(
      leerCorreoDeRecuperacionAdmin(
        { CORREO_DE_RECUPERACION_ADMIN: '   ' },
        'laprevia.pe',
      ),
    ).toBeNull();
  });

  it('normaliza un correo externo válido', () => {
    expect(
      leerCorreoDeRecuperacionAdmin(
        { CORREO_DE_RECUPERACION_ADMIN: ' Respaldo@Gmail.COM ' },
        'laprevia.pe',
      ),
    ).toBe('respaldo@gmail.com');
  });

  it('rechaza un valor que no es un correo válido', () => {
    expect(() =>
      leerCorreoDeRecuperacionAdmin(
        { CORREO_DE_RECUPERACION_ADMIN: 'no-es-correo' },
        'laprevia.pe',
      ),
    ).toThrow('CORREO_DE_RECUPERACION_ADMIN debe ser un correo válido.');
  });

  it('rechaza un correo del dominio corporativo porque no tiene buzón', () => {
    expect(() =>
      leerCorreoDeRecuperacionAdmin(
        { CORREO_DE_RECUPERACION_ADMIN: 'admin@LAPREVIA.PE' },
        'laprevia.pe',
      ),
    ).toThrow(
      'CORREO_DE_RECUPERACION_ADMIN no puede usar el dominio corporativo laprevia.pe.',
    );
  });
});
