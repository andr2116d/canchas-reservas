import {
  RESUELTO,
  VerificadorDePrueba,
} from '../../../../test/desafios/dobles/verificador-de-prueba';
import { AvisosDePrueba } from '../../../../test/avisos/dobles/avisos-de-prueba';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { CorreosDePrueba } from '../../../../test/correo/dobles/correos-de-prueba';
import { EnMemoriaHojaRepository } from '../../../../test/reclamos/dobles/en-memoria-hoja.repository';
import { GeneradorDeCodigoDePrueba } from '../../../../test/reclamos/dobles/generador-de-codigo-de-prueba';
import { ProveedorDePrueba } from '../../../../test/reclamos/dobles/proveedor-de-prueba';
import { unaHojaValida } from '../../../../test/reclamos/fabricas/datos-de-hoja';
import { RegistrarHojaUseCase } from './registrar-hoja.use-case';
import { VerHojaUseCase } from './ver-hoja.use-case';

const NUMERO = '000001-2026';

describe('VerHojaUseCase con los datos del proveedor', () => {
  let hojas: EnMemoriaHojaRepository;
  let reloj: RelojDePrueba;
  let proveedor: ProveedorDePrueba;
  let registrar: RegistrarHojaUseCase;

  beforeEach(() => {
    hojas = new EnMemoriaHojaRepository();
    reloj = new RelojDePrueba(new Date('2026-11-25T15:00:00.000Z'));
    proveedor = new ProveedorDePrueba();
    registrar = new RegistrarHojaUseCase({
      hojas,
      verificador: new VerificadorDePrueba(),
      generador: new GeneradorDeCodigoDePrueba(),
      proveedor,
      correos: new CorreosDePrueba(),
      avisos: new AvisosDePrueba(),
      reloj,
    });
  });

  const nuevas = () => registrar.ejecutar(unaHojaValida(), null, RESUELTO);

  it('muestra los datos del proveedor con que se registró la hoja', async () => {
    proveedor.guardar({
      razonSocial: 'La Previa S.A.C.',
      ruc: '20131312955',
      direccion: 'Av. América Sur 1234',
    });
    await nuevas();

    const vista = await new VerHojaUseCase(hojas, reloj, proveedor).ejecutar(
      NUMERO,
    );

    expect(vista.proveedor).toEqual({
      razonSocial: 'La Previa S.A.C.',
      ruc: '20131312955',
      direccion: 'Av. América Sur 1234',
      cambioDespues: false,
    });
  });

  it('si los datos del local cambiaron después, la hoja conserva los suyos y lo dice', async () => {
    proveedor.guardar({
      razonSocial: 'La Previa S.A.C.',
      ruc: '20131312955',
      direccion: 'Av. América Sur 1234',
    });
    await nuevas();
    proveedor.guardar({
      razonSocial: 'La Previa E.I.R.L.',
      ruc: '10467793549',
      direccion: 'Av. América Sur 1234',
    });

    const vista = await new VerHojaUseCase(hojas, reloj, proveedor).ejecutar(
      NUMERO,
    );

    expect(vista.proveedor).toMatchObject({
      ruc: '20131312955',
      cambioDespues: true,
    });
  });

  it('una hoja registrada antes de guardar los datos del local los muestra vacíos', async () => {
    await nuevas();
    proveedor.guardar({
      razonSocial: 'La Previa S.A.C.',
      ruc: '20131312955',
      direccion: 'Av. América Sur 1234',
    });

    const vista = await new VerHojaUseCase(hojas, reloj, proveedor).ejecutar(
      NUMERO,
    );

    expect(vista.proveedor).toEqual({
      razonSocial: null,
      ruc: null,
      direccion: null,
      cambioDespues: true,
    });
  });
});
