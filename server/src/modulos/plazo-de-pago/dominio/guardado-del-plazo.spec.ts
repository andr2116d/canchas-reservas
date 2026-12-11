import { MinutosParaPagar } from './minutos-para-pagar.value-object';
import {
  decidirGuardado,
  PlazoCambioMientrasSeEditabaError,
} from './guardado-del-plazo';

const minutos = (valor: number) => MinutosParaPagar.restaurar(valor);

describe('Guardar el plazo sobre la versión leída', () => {
  it('guardar los 15 minutos por defecto sin plazo guardado no crea versión', () => {
    expect(
      decidirGuardado(undefined, { minutos: minutos(15), versionLeida: null }),
    ).toBeUndefined();
  });

  it('guarda otro plazo editado sobre el de por defecto', () => {
    expect(
      decidirGuardado(undefined, { minutos: minutos(30), versionLeida: null })
        ?.valor,
    ).toBe(30);
  });

  it('si otra persona guardó otro plazo, responde con el vigente para revisarlo', () => {
    const actual = { id: 4, minutos: minutos(45) };

    const decidir = () =>
      decidirGuardado(actual, { minutos: minutos(30), versionLeida: 3 });

    expect(decidir).toThrow(PlazoCambioMientrasSeEditabaError);
    expect(decidir).toThrow(
      expect.objectContaining({
        message:
          'El plazo cambió mientras se editaba: ahora es de 45 minutos. Revísalo y guarda otra vez.',
        errores: {
          minutos:
            'El plazo cambió mientras se editaba: ahora es de 45 minutos. Revísalo y guarda otra vez.',
        },
        datos: { minutos: 45, version: 4 },
      }) as Error,
    );
  });

  it('dice «1 minuto» en singular', () => {
    const actual = { id: 2, minutos: minutos(1) };

    expect(() =>
      decidirGuardado(actual, { minutos: minutos(30), versionLeida: null }),
    ).toThrow('ahora es de 1 minuto.');
  });

  it('con una versión leída que no existe dice que rigen los 15 de por defecto', () => {
    expect(() =>
      decidirGuardado(undefined, { minutos: minutos(30), versionLeida: 8 }),
    ).toThrow(
      expect.objectContaining({
        datos: { minutos: 15, version: null },
      }) as Error,
    );
  });
});
