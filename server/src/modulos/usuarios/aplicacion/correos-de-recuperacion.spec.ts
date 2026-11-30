import {
  correoDeContrasenaCambiada,
  correoDeEnlaceDeRecuperacion,
} from './correos-de-recuperacion';

describe('correos de recuperación', () => {
  it('el enlace lleva el código después de «#», para que no llegue a los registros de ningún servidor', () => {
    const correo = correoDeEnlaceDeRecuperacion(
      'valeria@gmail.com',
      'https://laprevia.test',
      'abc123',
    );

    expect(correo.texto).toContain(
      'https://laprevia.test/restablecer-contrasena#abc123',
    );
    expect(correo.html).toContain(
      'href="https://laprevia.test/restablecer-contrasena#abc123"',
    );
    expect(correo.texto).not.toContain('?');
  });

  it('dice cuánto dura el enlace y que sirve una sola vez', () => {
    const correo = correoDeEnlaceDeRecuperacion('v@gmail.com', 'https://x.test', 'c');

    expect(correo.texto).toContain('30 minutos');
    expect(correo.texto).toContain('solo sirve una vez');
  });

  it('el asunto no lleva datos personales ni el código', () => {
    const correo = correoDeEnlaceDeRecuperacion('v@gmail.com', 'https://x.test', 'c0d1go');

    expect(correo.asunto).toBe('Cambia tu contraseña de La Previa');
  });

  it('el aviso de cambio dice qué hacer si la persona no fue', () => {
    const correo = correoDeContrasenaCambiada('valeria@gmail.com');

    expect(correo.para).toBe('valeria@gmail.com');
    expect(correo.texto).toContain(
      'Tu contraseña de La Previa cambió. Si no fuiste tú, escríbenos.',
    );
  });
});
