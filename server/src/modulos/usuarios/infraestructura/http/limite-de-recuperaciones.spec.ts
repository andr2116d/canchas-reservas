import { RelojDePrueba } from '../../../../../test/compartido/dobles/reloj-de-prueba';
import type { Cifrador } from '../../../../compartido/aplicacion/cifrador.port';
import { LimiteDeRecuperaciones } from './limite-de-recuperaciones';

const cifrador = {
  hashParaBuscar: (texto: string) => `hash(${texto})`,
} as unknown as Cifrador;

describe('LimiteDeRecuperaciones', () => {
  it('acepta 5 pedidos por hora para un correo y rechaza el sexto con los segundos de espera', () => {
    const limite = new LimiteDeRecuperaciones(cifrador, new RelojDePrueba());

    for (let pedido = 0; pedido < 5; pedido++) {
      expect(limite.registrar('valeria@gmail.com')).toBe(0);
    }

    expect(limite.registrar('valeria@gmail.com')).toBe(60 * 60);
  });

  it('no distingue mayúsculas ni espacios en el correo', () => {
    const limite = new LimiteDeRecuperaciones(cifrador, new RelojDePrueba());
    for (let pedido = 0; pedido < 5; pedido++) {
      limite.registrar('valeria@gmail.com');
    }

    expect(limite.registrar('  VALERIA@Gmail.com ')).toBeGreaterThan(0);
  });

  it('cuenta cada correo por separado', () => {
    const limite = new LimiteDeRecuperaciones(cifrador, new RelojDePrueba());
    for (let pedido = 0; pedido < 5; pedido++) {
      limite.registrar('valeria@gmail.com');
    }

    expect(limite.registrar('otra@gmail.com')).toBe(0);
  });

  it('vuelve a aceptar pedidos cuando pasa la hora', () => {
    const reloj = new RelojDePrueba();
    const limite = new LimiteDeRecuperaciones(cifrador, reloj);
    for (let pedido = 0; pedido < 6; pedido++) {
      limite.registrar('valeria@gmail.com');
    }

    reloj.avanzarMinutos(60);

    expect(limite.registrar('valeria@gmail.com')).toBe(0);
  });
});
