import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { EnMemoriaTarifaRepository } from '../../../../test/tarifas/dobles/en-memoria-tarifa.repository';
import { TarifaCambioMientrasSeEditabaError } from '../dominio/guardado-de-la-tarifa';
import { DefinirTarifaUseCase } from './definir-tarifa.use-case';

const ADMINISTRADOR = 9;
const FUTBOL_7 = {
  precioDia: '50',
  precioNoche: '100',
  duracionDelTurno: '3',
  ofreceTurnoCorto: false,
  versionLeida: null,
};

function preparar() {
  const tarifas = new EnMemoriaTarifaRepository();
  return {
    tarifas,
    definir: new DefinirTarifaUseCase(tarifas, new RelojDePrueba()),
  };
}

describe('Guardar una tarifa sobre la versión leída', () => {
  it('la vista dice la versión sobre la que se edita', async () => {
    const { definir } = preparar();

    const { vigente } = await definir.ejecutar(
      'FUTBOL_7',
      FUTBOL_7,
      ADMINISTRADOR,
    );

    expect(vigente.version).toBe(1);
  });

  it('no pisa la tarifa que otra persona guardó mientras se editaba y dice cuál rige', async () => {
    const { definir, tarifas } = preparar();
    await definir.ejecutar('FUTBOL_7', FUTBOL_7, ADMINISTRADOR);

    const rechazo = definir.ejecutar(
      'FUTBOL_7',
      { ...FUTBOL_7, precioNoche: '120' },
      ADMINISTRADOR,
    );

    await expect(rechazo).rejects.toThrow(TarifaCambioMientrasSeEditabaError);
    await expect(rechazo).rejects.toMatchObject({
      message:
        'La tarifa de fútbol 7 cambió mientras se editaba: ahora es de S/ 50.00 de día y S/ 100.00 de noche, con turnos de 3 h. Revísala y guarda otra vez.',
      errores: {},
      datos: {
        version: 1,
        precioDia: '50.00',
        precioNoche: '100.00',
        duracionDelTurnoHoras: 3,
        ofreceTurnoCorto: false,
      },
    });
    expect(tarifas.versiones).toHaveLength(1);
  });

  it('la versión de un tipo no choca con la del otro', async () => {
    const { definir, tarifas } = preparar();
    await definir.ejecutar('FUTBOL_7', FUTBOL_7, ADMINISTRADOR);

    const { cambio } = await definir.ejecutar(
      'FUTBOL_5',
      FUTBOL_7,
      ADMINISTRADOR,
    );

    expect(cambio).toBe(true);
    expect(tarifas.versiones).toHaveLength(2);
  });

  it('una versión leída que no existe, sin tarifa guardada, pide recargar', async () => {
    const { definir } = preparar();

    await expect(
      definir.ejecutar(
        'FUTBOL_5',
        { ...FUTBOL_7, versionLeida: 4 },
        ADMINISTRADOR,
      ),
    ).rejects.toMatchObject({
      message:
        'La tarifa de fútbol 5 cambió mientras se editaba: ya no hay una guardada. Recarga la página.',
      datos: { version: null },
    });
  });
});
