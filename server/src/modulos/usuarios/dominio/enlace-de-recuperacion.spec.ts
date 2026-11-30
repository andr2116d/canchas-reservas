import {
  MENSAJE_DE_PEDIDO_RECIBIDO,
  vencimientoDelEnlace,
} from './enlace-de-recuperacion';

describe('enlace de recuperación', () => {
  it('vence a los 30 minutos de pedido', () => {
    const ahora = new Date('2026-11-30T10:00:00.000Z');

    expect(vencimientoDelEnlace(ahora)).toEqual(
      new Date('2026-11-30T10:30:00.000Z'),
    );
  });

  it('responde a todo pedido con el mismo mensaje, sin decir si el correo está registrado', () => {
    expect(MENSAJE_DE_PEDIDO_RECIBIDO).toBe(
      'Si el correo está registrado, te enviamos un enlace para cambiar tu contraseña. Revisa también la carpeta de spam.',
    );
  });
});
