import { EnMemoriaDatosDelLocalRepository } from '../../../../test/datos-del-local/dobles/en-memoria-datos-del-local.repository';
import { unosDatosDelLocal } from '../../../../test/datos-del-local/fabricas/datos-del-local-validos';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { ConsultarDatosDelLocalUseCase } from './consultar-datos-del-local.use-case';
import { DatosPublicosDelLocalUseCase } from './datos-publicos-del-local.use-case';
import type { EntradaDelLocal } from '../dominio/datos-del-local';
import { DatosCambiaronMientrasSeEditabanError } from '../dominio/guardado-de-los-datos';
import { DefinirDatosDelLocalUseCase } from './definir-datos-del-local.use-case';

const ADMINISTRADOR = 9;

/** Los datos como los envía la pantalla: sobre la versión que se leyó (vacía si no había). */
const sobre = (
  entrada: EntradaDelLocal,
  versionLeida: number | null = null,
) => ({
  ...entrada,
  versionLeida,
});

function preparar() {
  const repositorio = new EnMemoriaDatosDelLocalRepository();
  const reloj = new RelojDePrueba();
  return {
    repositorio,
    reloj,
    definir: new DefinirDatosDelLocalUseCase(repositorio, reloj),
    consultar: new ConsultarDatosDelLocalUseCase(repositorio),
    publicos: new DatosPublicosDelLocalUseCase(repositorio),
  };
}

describe('Datos del local', () => {
  it('sin datos guardados no hay vigentes ni datos públicos', async () => {
    const { consultar, publicos } = preparar();

    expect(await consultar.ejecutar()).toEqual({ vigente: null });
    expect(await publicos.vigentes()).toBeNull();
  });

  it('guarda una versión con quién y cuándo', async () => {
    const { definir, reloj } = preparar();

    const { cambio, vigente } = await definir.ejecutar(
      sobre(unosDatosDelLocal()),
      ADMINISTRADOR,
    );

    expect(cambio).toBe(true);
    expect(vigente).toEqual({
      razonSocial: 'Inversiones La Previa S.A.C.',
      ruc: '20131312955',
      direccion: 'Av. América Sur 1234',
      distrito: 'VICTOR_LARCO_HERRERA',
      celular: '987654321',
      fijo: null,
      correo: 'contacto@laprevia.pe',
      horarioDeOficina: {
        dias: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'],
        abre: '08:00',
        cierra: '16:00',
      },
      version: 1,
      guardadaEn: reloj.ahora(),
      guardadaPor: `Administración ${ADMINISTRADOR}`,
    });
  });

  it('no pisa los datos que otra persona guardó mientras se editaban', async () => {
    const { definir, repositorio } = preparar();
    await definir.ejecutar(sobre(unosDatosDelLocal()), ADMINISTRADOR);

    const rechazo = definir.ejecutar(
      sobre(unosDatosDelLocal({ fijo: '044123456' })),
      ADMINISTRADOR,
    );

    await expect(rechazo).rejects.toThrow(
      DatosCambiaronMientrasSeEditabanError,
    );
    await expect(rechazo).rejects.toMatchObject({
      message:
        'Los datos del local cambiaron mientras se editaban: otra persona guardó otros. Revísalos y guarda otra vez.',
      errores: {},
      datos: { version: 1 },
    });
    expect(repositorio.versiones).toHaveLength(1);
  });

  it('sobre la versión vigente sí guarda el cambio y anota qué campos cambiaron', async () => {
    const { definir, repositorio } = preparar();
    await definir.ejecutar(sobre(unosDatosDelLocal()), ADMINISTRADOR);

    const { cambio, vigente } = await definir.ejecutar(
      sobre(unosDatosDelLocal({ fijo: '044123456' }), 1),
      ADMINISTRADOR,
    );

    expect(cambio).toBe(true);
    expect(vigente.version).toBe(2);
    expect(repositorio.versiones).toHaveLength(2);
  });

  it('guardar los mismos datos no crea otra versión, aunque cambien espacios o mayúsculas del correo', async () => {
    const { definir, repositorio } = preparar();
    await definir.ejecutar(sobre(unosDatosDelLocal()), ADMINISTRADOR);

    const { cambio } = await definir.ejecutar(
      sobre(
        unosDatosDelLocal({
          razonSocial: ' Inversiones  La Previa S.A.C. ',
          correo: 'CONTACTO@laprevia.pe',
        }),
      ),
      ADMINISTRADOR,
    );

    expect(cambio).toBe(false);
    expect(repositorio.versiones).toHaveLength(1);
  });

  it('no guarda datos inválidos y dice qué campo falla', async () => {
    const { definir, repositorio } = preparar();

    await expect(
      definir.ejecutar(
        sobre(unosDatosDelLocal({ ruc: '20131312954' })),
        ADMINISTRADOR,
      ),
    ).rejects.toThrow(ReglaInvalidaError);
    expect(repositorio.versiones).toHaveLength(0);
  });

  it('los datos públicos traen la dirección completa y el id de la versión que rige', async () => {
    const { definir, publicos } = preparar();
    await definir.ejecutar(
      sobre(unosDatosDelLocal({ fijo: '044123456' })),
      ADMINISTRADOR,
    );

    expect(await publicos.vigentes()).toEqual({
      version: 1,
      razonSocial: 'Inversiones La Previa S.A.C.',
      ruc: '20131312955',
      direccion:
        'Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad',
      celular: '987654321',
      fijo: '044123456',
      correo: 'contacto@laprevia.pe',
      horarioDeOficina: {
        dias: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'],
        abre: '08:00',
        cierra: '16:00',
      },
    });
  });

  it('una versión anterior se sigue leyendo tal como era', async () => {
    const { definir, publicos } = preparar();
    await definir.ejecutar(sobre(unosDatosDelLocal()), ADMINISTRADOR);
    await definir.ejecutar(
      sobre(unosDatosDelLocal({ ruc: '10467793549' }), 1),
      ADMINISTRADOR,
    );

    expect((await publicos.deLaVersion(1))?.ruc).toBe('20131312955');
    expect((await publicos.vigentes())?.ruc).toBe('10467793549');
    expect(await publicos.deLaVersion(99)).toBeNull();
  });
});
