import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { EnMemoriaTopeDeTurnosRepository } from '../../../../test/tope-de-turnos/dobles/en-memoria-tope-de-turnos.repository';
import {
  ConflictoError,
  ReglaInvalidaError,
} from '../../../compartido/dominio/dominio.error';
import { ConsultarTopeDeTurnosUseCase } from './consultar-tope-de-turnos.use-case';
import { DefinirTopeDeTurnosUseCase } from './definir-tope-de-turnos.use-case';
import { TopeVigenteUseCase } from './tope-vigente.use-case';

const ADMINISTRADOR = 9;

function preparar() {
  const topes = new EnMemoriaTopeDeTurnosRepository();
  const reloj = new RelojDePrueba();
  return {
    topes,
    reloj,
    definir: new DefinirTopeDeTurnosUseCase(topes, reloj),
    consultar: new ConsultarTopeDeTurnosUseCase(topes),
    vigente: new TopeVigenteUseCase(topes),
  };
}

describe('Tope de turnos seguidos por reserva', () => {
  it('sin nada guardado rigen 4 turnos, sin versión ni autor', async () => {
    const { consultar, vigente } = preparar();

    expect(await consultar.ejecutar()).toEqual({
      turnos: 4,
      version: null,
      guardadaEn: null,
      guardadaPor: null,
    });
    expect((await vigente.ejecutar()).valor).toBe(4);
  });

  it('guarda una versión con quién y cuándo, y es la que rige', async () => {
    const { definir, consultar, vigente, reloj } = preparar();

    const resultado = await definir.ejecutar(
      { turnos: '3', versionLeida: null },
      ADMINISTRADOR,
    );

    const esperado = {
      turnos: 3,
      version: 1,
      guardadaEn: reloj.ahora(),
      guardadaPor: `Administración ${ADMINISTRADOR}`,
    };
    expect(resultado).toEqual({ cambio: true, vigente: esperado });
    expect(await consultar.ejecutar()).toEqual(esperado);
    expect((await vigente.ejecutar()).valor).toBe(3);
  });

  it('guardar el mismo tope no crea otra versión', async () => {
    const { definir, topes } = preparar();
    await definir.ejecutar({ turnos: '6', versionLeida: null }, ADMINISTRADOR);

    const repetido = await definir.ejecutar(
      { turnos: '6', versionLeida: 1 },
      ADMINISTRADOR,
    );

    expect(repetido.cambio).toBe(false);
    expect(topes.versiones).toHaveLength(1);
  });

  it('guardar el de por defecto cuando no hay nada guardado no crea una versión', async () => {
    const { definir, topes } = preparar();

    const resultado = await definir.ejecutar(
      { turnos: '4', versionLeida: null },
      ADMINISTRADOR,
    );

    expect(resultado).toMatchObject({ cambio: false, vigente: { turnos: 4 } });
    expect(topes.versiones).toHaveLength(0);
  });

  it('un tope inválido no se guarda y dice por qué', async () => {
    const { definir, topes } = preparar();

    const intento = definir.ejecutar(
      { turnos: '25', versionLeida: null },
      ADMINISTRADOR,
    );

    await expect(intento).rejects.toBeInstanceOf(ReglaInvalidaError);
    await expect(intento).rejects.toMatchObject({
      errores: { turnos: 'Usa un número entero de turnos, de 1 a 24.' },
    });
    expect(topes.versiones).toHaveLength(0);
  });

  it('si otra persona lo cambió mientras se editaba, no lo pisa y devuelve el vigente', async () => {
    const { definir, topes } = preparar();
    await definir.ejecutar({ turnos: '2', versionLeida: null }, ADMINISTRADOR);

    const intento = definir.ejecutar(
      { turnos: '8', versionLeida: null },
      ADMINISTRADOR + 1,
    );

    await expect(intento).rejects.toBeInstanceOf(ConflictoError);
    await expect(intento).rejects.toMatchObject({
      datos: { turnos: 2, version: 1 },
    });
    expect(topes.versiones).toHaveLength(1);
  });
});
