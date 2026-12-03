import { EnMemoriaVentanasDeLlegada } from '../../../../test/adelanto/dobles/en-memoria-ventanas-de-llegada';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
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
      { minutosAntes: 45, minutosDespues: 10 },
      ADMINISTRADOR,
    );

    expect(cambio).toBe(true);
    expect(vigente).toEqual({
      minutosAntes: 45,
      minutosDespues: 10,
      guardadaEn: reloj.ahora(),
      guardadaPor: `Administración ${ADMINISTRADOR}`,
    });
  });

  it('guardar los mismos minutos no crea otra versión', async () => {
    const { caso, ventanas } = preparar();
    await caso.definir({ minutosAntes: 45, minutosDespues: 10 }, ADMINISTRADOR);

    const { cambio } = await caso.definir(
      { minutosAntes: 45, minutosDespues: 10 },
      ADMINISTRADOR,
    );

    expect(cambio).toBe(false);
    expect(ventanas.versiones).toHaveLength(1);
  });

  it('informa cada campo fuera de 0 a 120 en una sola respuesta y no guarda', async () => {
    const { caso, ventanas } = preparar();

    const intento = caso.definir(
      { minutosAntes: 121, minutosDespues: -1 },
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
