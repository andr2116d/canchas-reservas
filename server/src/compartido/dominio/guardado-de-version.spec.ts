import { ConflictoError } from './dominio.error';
import {
  decidirGuardadoDeVersion,
  type ReglaDeGuardado,
} from './guardado-de-version';

class CambioDePrueba extends ConflictoError {
  constructor(
    readonly vigente: number | undefined,
    readonly version: number | null,
  ) {
    super('Cambió mientras se editaba.', {});
  }
}

const iguales = (a: number, b: number) => a === b;
const conflicto = (vigente: number | undefined, version: number | null) =>
  new CambioDePrueba(vigente, version);

const CON_POR_DEFECTO: ReglaDeGuardado<number> = {
  porDefecto: 4,
  iguales,
  conflicto,
};
const SIN_POR_DEFECTO: ReglaDeGuardado<number> = { iguales, conflicto };

describe('Decidir el guardado de una regla con versiones', () => {
  it('sin versiones guardadas, guarda lo pedido si se editó sobre la de por defecto', () => {
    expect(
      decidirGuardadoDeVersion(
        undefined,
        { valor: 6, versionLeida: null },
        CON_POR_DEFECTO,
      ),
    ).toBe(6);
  });

  it('guardar lo mismo que rige por defecto no crea versión', () => {
    expect(
      decidirGuardadoDeVersion(
        undefined,
        { valor: 4, versionLeida: null },
        CON_POR_DEFECTO,
      ),
    ).toBeUndefined();
  });

  it('sin regla por defecto, la primera versión siempre se guarda', () => {
    expect(
      decidirGuardadoDeVersion(
        undefined,
        { valor: 4, versionLeida: null },
        SIN_POR_DEFECTO,
      ),
    ).toBe(4);
  });

  it('guarda sobre la versión vigente que se leyó', () => {
    const actual = { id: 7, valor: 5 };

    expect(
      decidirGuardadoDeVersion(
        actual,
        { valor: 6, versionLeida: 7 },
        SIN_POR_DEFECTO,
      ),
    ).toBe(6);
  });

  it('guardar lo que ya rige no crea versión aunque el formulario esté desactualizado', () => {
    const actual = { id: 9, valor: 6 };

    expect(
      decidirGuardadoDeVersion(
        actual,
        { valor: 6, versionLeida: 7 },
        SIN_POR_DEFECTO,
      ),
    ).toBeUndefined();
  });

  it('si otra persona guardó otro valor, no lo pisa y dice cuál rige', () => {
    const actual = { id: 9, valor: 8 };

    const decidir = () =>
      decidirGuardadoDeVersion(
        actual,
        { valor: 6, versionLeida: 7 },
        SIN_POR_DEFECTO,
      );

    expect(decidir).toThrow(CambioDePrueba);
    expect(decidir).toThrow(
      expect.objectContaining({ vigente: 8, version: 9 }) as Error,
    );
  });

  it('si se editó sobre la de por defecto y ya hay una guardada, es un conflicto', () => {
    const actual = { id: 1, valor: 8 };

    expect(() =>
      decidirGuardadoDeVersion(
        actual,
        { valor: 6, versionLeida: null },
        CON_POR_DEFECTO,
      ),
    ).toThrow(expect.objectContaining({ vigente: 8, version: 1 }) as Error);
  });

  it('una versión leída que no existe, sin nada guardado, es un conflicto sin valor vigente', () => {
    expect(() =>
      decidirGuardadoDeVersion(
        undefined,
        { valor: 6, versionLeida: 3 },
        SIN_POR_DEFECTO,
      ),
    ).toThrow(
      expect.objectContaining({ vigente: undefined, version: null }) as Error,
    );
  });

  it('con la de por defecto, una versión leída inexistente dice que rige la de por defecto', () => {
    expect(() =>
      decidirGuardadoDeVersion(
        undefined,
        { valor: 6, versionLeida: 3 },
        CON_POR_DEFECTO,
      ),
    ).toThrow(expect.objectContaining({ vigente: 4, version: null }) as Error);
  });
});
