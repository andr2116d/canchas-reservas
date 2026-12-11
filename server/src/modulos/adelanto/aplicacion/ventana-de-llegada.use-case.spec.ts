import { EnMemoriaVentanasDeLlegada } from '../../../../test/adelanto/dobles/en-memoria-ventanas-de-llegada';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { VentanaCambioMientrasSeEditabaError } from '../dominio/guardado-de-la-ventana';
import { VentanaDeLlegadaUseCase } from './ventana-de-llegada.use-case';

const ADMINISTRADOR = 9;

function preparar() {
  const ventanas = new EnMemoriaVentanasDeLlegada();
  const reloj = new RelojDePrueba();
  return {
    ventanas,
    reloj,
    caso: new VentanaDeLlegadaUseCase(ventanas, reloj),
  };
}

describe('Ventana de llegada', () => {
  it('sin versiones guardadas responde la inicial y ninguna vigente', async () => {
    const { caso } = preparar();

    expect(await caso.consultar()).toEqual({
      inicial: { minutosAntes: 30, minutosDespues: 15 },
      vigente: null,
      historial: [],
    });
  });

  it('guarda una versión con quién y cuándo, y queda vigente', async () => {
    const { caso, reloj } = preparar();

    const { cambio, vigente } = await caso.definir(
      { minutosAntes: 45, minutosDespues: 10, versionLeida: null },
      ADMINISTRADOR,
    );

    expect(cambio).toBe(true);
    expect(vigente).toEqual({
      minutosAntes: 45,
      minutosDespues: 10,
      version: 1,
      guardadaEn: reloj.ahora(),
      guardadaPor: `Administración ${ADMINISTRADOR}`,
    });
  });

  it('guardar los mismos minutos no crea otra versión, aunque el formulario esté desactualizado', async () => {
    const { caso, ventanas } = preparar();
    await caso.definir(
      { minutosAntes: 45, minutosDespues: 10, versionLeida: null },
      ADMINISTRADOR,
    );

    const { cambio } = await caso.definir(
      { minutosAntes: 45, minutosDespues: 10, versionLeida: null },
      ADMINISTRADOR,
    );

    expect(cambio).toBe(false);
    expect(ventanas.versiones).toHaveLength(1);
  });

  it('guardar la ventana inicial sin versiones no crea una', async () => {
    const { caso, ventanas } = preparar();

    const { cambio, vigente } = await caso.definir(
      { minutosAntes: 30, minutosDespues: 15, versionLeida: null },
      ADMINISTRADOR,
    );

    expect(cambio).toBe(false);
    expect(vigente).toBeNull();
    expect(ventanas.versiones).toHaveLength(0);
  });

  it('no pisa la ventana que otra persona guardó: lo dice con la vigente, sin marcar un solo campo', async () => {
    const { caso, ventanas } = preparar();
    await caso.definir(
      { minutosAntes: 45, minutosDespues: 10, versionLeida: null },
      ADMINISTRADOR,
    );

    const intento = caso.definir(
      { minutosAntes: 20, minutosDespues: 5, versionLeida: null },
      ADMINISTRADOR,
    );

    await expect(intento).rejects.toThrow(VentanaCambioMientrasSeEditabaError);
    await expect(intento).rejects.toMatchObject({
      message:
        'La ventana cambió mientras se editaba: ahora es de 45 min antes y 10 min después. Revísala y guarda otra vez.',
      errores: {},
      datos: { minutosAntes: 45, minutosDespues: 10, version: 1 },
    });
    expect(ventanas.versiones).toHaveLength(1);
  });

  it('sobre la versión vigente sí guarda el cambio', async () => {
    const { caso } = preparar();
    await caso.definir(
      { minutosAntes: 45, minutosDespues: 10, versionLeida: null },
      ADMINISTRADOR,
    );

    const { cambio, vigente } = await caso.definir(
      { minutosAntes: 20, minutosDespues: 5, versionLeida: 1 },
      ADMINISTRADOR,
    );

    expect(cambio).toBe(true);
    expect(vigente?.version).toBe(2);
  });

  it('informa cada campo fuera de 0 a 120 en una sola respuesta y no guarda', async () => {
    const { caso, ventanas } = preparar();

    const intento = caso.definir(
      { minutosAntes: 121, minutosDespues: -1, versionLeida: null },
      ADMINISTRADOR,
    );

    await expect(intento).rejects.toThrow(ReglaInvalidaError);
    await expect(intento).rejects.toMatchObject({
      errores: {
        minutosAntes: 'Ingresa un número entero de 0 a 120.',
        minutosDespues: 'Ingresa un número entero de 0 a 120.',
      },
    });
    expect(ventanas.versiones).toHaveLength(0);
  });
});
