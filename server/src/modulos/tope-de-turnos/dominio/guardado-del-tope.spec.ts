import { ConflictoError } from '../../../compartido/dominio/dominio.error';
import { decidirGuardado } from './guardado-del-tope';
import { TopeDeTurnos } from './tope-de-turnos.value-object';

const tope = (valor: number) => TopeDeTurnos.restaurar(valor);
const guardada = (id: number, valor: number) => ({ id, tope: tope(valor) });

describe('decidirGuardado', () => {
  it('guarda un tope distinto cuando se editó sobre la versión vigente', () => {
    expect(
      decidirGuardado(guardada(7, 4), { tope: tope(3), versionLeida: 7 }),
    ).toEqual(tope(3));
  });

  it('el mismo tope no es un cambio, aunque el formulario esté desactualizado', () => {
    expect(
      decidirGuardado(guardada(9, 3), { tope: tope(3), versionLeida: 7 }),
    ).toBeUndefined();
  });

  it('sin nada guardado, guardar el tope por defecto no es un cambio', () => {
    expect(
      decidirGuardado(undefined, { tope: tope(4), versionLeida: null }),
    ).toBeUndefined();
  });

  it('sin nada guardado, guarda otro tope si se editó sobre el de por defecto', () => {
    expect(
      decidirGuardado(undefined, { tope: tope(6), versionLeida: null }),
    ).toEqual(tope(6));
  });

  it('si otra persona guardó otro tope mientras se editaba, no lo pisa', () => {
    const decidir = () =>
      decidirGuardado(guardada(8, 2), { tope: tope(6), versionLeida: 7 });

    expect(decidir).toThrow(ConflictoError);
    expect(decidir).toThrow(
      'El tope cambió mientras se editaba: ahora es de 2 turnos. Revísalo y guarda otra vez.',
    );
  });

  it('si se editó sobre el de por defecto y otra persona ya guardó uno, no lo pisa', () => {
    expect(() =>
      decidirGuardado(guardada(1, 1), { tope: tope(6), versionLeida: null }),
    ).toThrow('ahora es de 1 turno.');
  });

  it('si se editó sobre una versión que no es la vigente, tampoco lo pisa', () => {
    expect(() =>
      decidirGuardado(undefined, { tope: tope(6), versionLeida: 3 }),
    ).toThrow(ConflictoError);
  });
});
