import { AvisosDePrueba } from '../../../../test/avisos/dobles/avisos-de-prueba';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { CorreosDePrueba } from '../../../../test/correo/dobles/correos-de-prueba';
import { EnMemoriaHojaRepository } from '../../../../test/reclamos/dobles/en-memoria-hoja.repository';
import { GeneradorDeCodigoDePrueba } from '../../../../test/reclamos/dobles/generador-de-codigo-de-prueba';
import {
  unaHojaValida,
  unRepresentante,
} from '../../../../test/reclamos/fabricas/datos-de-hoja';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import { ProveedorDePrueba } from '../../../../test/reclamos/dobles/proveedor-de-prueba';
import {
  RESUELTO,
  VerificadorDePrueba,
} from '../../../../test/reclamos/dobles/verificador-de-prueba';
import { RegistrarHojaUseCase } from './registrar-hoja.use-case';

const JUGADOR = 12;

describe('RegistrarHojaUseCase', () => {
  let hojas: EnMemoriaHojaRepository;
  let correos: CorreosDePrueba;
  let reloj: RelojDePrueba;
  let avisos: AvisosDePrueba;
  let registrar: RegistrarHojaUseCase;
  let proveedor: ProveedorDePrueba;
  let verificador: VerificadorDePrueba;

  beforeEach(() => {
    hojas = new EnMemoriaHojaRepository();
    correos = new CorreosDePrueba();
    reloj = new RelojDePrueba(new Date('2026-11-25T15:00:00.000Z'));
    avisos = new AvisosDePrueba();
    proveedor = new ProveedorDePrueba();
    verificador = new VerificadorDePrueba();
    registrar = new RegistrarHojaUseCase({
      hojas,
      verificador,
      generador: new GeneradorDeCodigoDePrueba(),
      proveedor,
      correos,
      avisos,
      reloj,
    });
  });

  it('da la constancia con el número correlativo del año, el código y la fecha límite', async () => {
    const constancia = await registrar.ejecutar(
      unaHojaValida(),
      null,
      RESUELTO,
    );

    expect(constancia).toMatchObject({
      numero: '000001-2026',
      codigo: 'K7QP-4ZMD',
      registradaEn: reloj.ahora(),
      fechaLimite: '2026-12-16',
      proveedor: { razonSocial: null, ruc: null, direccion: null },
    });
    expect(constancia.hoja).toMatchObject({
      tipo: 'RECLAMO',
      consumidor: { nombres: 'Valeria', correo: 'valeria.leon@gmail.com' },
      servicio: { servicio: 'RESERVA_DE_CANCHA', montoReclamado: '40.00' },
      medioDeRespuesta: 'CORREO',
    });
  });

  it('la constancia lleva los datos del local vigentes y la hoja guarda su versión', async () => {
    proveedor.guardar({
      razonSocial: 'La Previa S.A.C.',
      ruc: '20131312955',
      direccion: 'Av. América Sur 1234, Trujillo',
    });

    const constancia = await registrar.ejecutar(
      unaHojaValida(),
      null,
      RESUELTO,
    );

    expect(constancia.proveedor).toEqual({
      razonSocial: 'La Previa S.A.C.',
      ruc: '20131312955',
      direccion: 'Av. América Sur 1234, Trujillo',
    });
    expect(hojas.guardadas[0]).toMatchObject({ datosDelLocalId: 1 });
  });

  it('sin datos del local guardados, la hoja no apunta a ninguna versión', async () => {
    await registrar.ejecutar(unaHojaValida(), null, RESUELTO);

    expect(hojas.guardadas[0]).toMatchObject({ datosDelLocalId: null });
  });

  it('numera las hojas una tras otra', async () => {
    await registrar.ejecutar(unaHojaValida(), null, RESUELTO);

    const segunda = await registrar.ejecutar(unaHojaValida(), null, RESUELTO);

    expect(segunda.numero).toBe('000002-2026');
  });

  it('guarda la hoja con su código y, si reclamó con su cuenta, con el jugador', async () => {
    await registrar.ejecutar(unaHojaValida(), JUGADOR, undefined);

    expect(hojas.guardadas[0]).toMatchObject({
      codigo: 'K7QP4ZMD',
      titularId: JUGADOR,
    });
  });

  it('envía la copia de la hoja al correo de quien reclama', async () => {
    await registrar.ejecutar(unaHojaValida(), null, RESUELTO);

    expect(correos.enviados).toHaveLength(1);
    expect(correos.enviados[0]).toMatchObject({
      para: 'valeria.leon@gmail.com',
      asunto: 'Hoja de reclamación N.º 000001-2026',
    });
    expect(correos.enviados[0].texto).toContain('K7QP-4ZMD');
  });

  it('si es menor de edad, también envía la copia a quien lo representa', async () => {
    await registrar.ejecutar(
      unaHojaValida({ esMenorDeEdad: true, ...unRepresentante() }),
      null,
      RESUELTO,
    );

    expect(correos.enviados.map((c) => c.para)).toEqual([
      'valeria.leon@gmail.com',
      'rosa.paredes@gmail.com',
    ]);
  });

  it('con datos inválidos no guarda nada ni envía correos', async () => {
    await expect(
      registrar.ejecutar(unaHojaValida({ detalle: '' }), null, RESUELTO),
    ).rejects.toThrow(ReglaInvalidaError);

    expect(hojas.guardadas).toHaveLength(0);
    expect(correos.enviados).toHaveLength(0);
  });

  it('avisa a administración que llegó una hoja nueva', async () => {
    await registrar.ejecutar(unaHojaValida(), null, RESUELTO);

    expect(avisos.enviados).toEqual([
      {
        para: 'ADMINISTRADOR',
        tipo: 'NUEVO_RECLAMO',
        referencia: '000001-2026',
      },
    ]);
  });

  describe('desafío anti-bots', () => {
    it('sin sesión de jugador no registra la hoja si el desafío no se resolvió', async () => {
      verificador.acepta = false;

      const error = await registrar
        .ejecutar(unaHojaValida(), null, 'resuelto-a-medias')
        .catch((e: unknown) => e);

      expect(error).toBeInstanceOf(ReglaInvalidaError);
      expect((error as ReglaInvalidaError).errores).toEqual({
        desafio:
          'Espera a que termine la verificación y vuelve a enviar la hoja.',
      });
      expect(hojas.guardadas).toHaveLength(0);
      expect(correos.enviados).toHaveLength(0);
    });

    it('sin sesión de jugador y sin solución tampoco la registra', async () => {
      await expect(
        registrar.ejecutar(unaHojaValida(), null, undefined),
      ).rejects.toThrow(ReglaInvalidaError);
      expect(verificador.verificadas).toEqual([]);
    });

    it('con sesión de jugador no pide el desafío', async () => {
      await registrar.ejecutar(unaHojaValida(), JUGADOR, undefined);

      expect(hojas.guardadas).toHaveLength(1);
      expect(verificador.verificadas).toEqual([]);
    });
  });

  describe('tope de copias por correo', () => {
    const registrarConCorreo = (correo: string) =>
      registrar.ejecutar(unaHojaValida({ correo }), null, RESUELTO);

    it('desde la cuarta hoja en 24 horas a un mismo correo, la registra pero no le envía la copia', async () => {
      for (let i = 0; i < 3; i++) await registrarConCorreo('victima@gmail.com');

      const cuarta = await registrarConCorreo('VICTIMA@gmail.com');

      expect(hojas.guardadas).toHaveLength(4);
      expect(correos.enviados).toHaveLength(3);
      expect(cuarta.correosSinCopia).toEqual(['victima@gmail.com']);
    });

    it('cuenta el correo también cuando es el de quien representa a un menor', async () => {
      const conRepresentante = (i: number) =>
        registrar.ejecutar(
          unaHojaValida({
            esMenorDeEdad: true,
            ...unRepresentante(),
            correo: `menor${i}@gmail.com`,
            representanteCorreo: 'victima@gmail.com',
          }),
          null,
          RESUELTO,
        );
      for (let i = 0; i < 3; i++) await conRepresentante(i);

      const cuarta = await conRepresentante(3);

      expect(cuarta.correosSinCopia).toEqual(['victima@gmail.com']);
      expect(correos.enviados.at(-1)?.para).toBe('menor3@gmail.com');
    });

    it('pasadas 24 horas vuelve a enviar la copia', async () => {
      for (let i = 0; i < 3; i++) await registrarConCorreo('victima@gmail.com');
      reloj.avanzarMinutos(24 * 60);

      const otra = await registrarConCorreo('victima@gmail.com');

      expect(otra.correosSinCopia).toEqual([]);
      expect(correos.enviados).toHaveLength(4);
    });
  });

  it('avisa a administración una sola vez cuando en una hora se llega a 20 hojas', async () => {
    for (let i = 0; i < 21; i++) {
      await registrar.ejecutar(
        unaHojaValida({ correo: `c${i}@gmail.com` }),
        null,
        RESUELTO,
      );
    }

    expect(avisos.enviados.filter((a) => a.tipo === 'PICO_DE_HOJAS')).toEqual([
      {
        para: 'ADMINISTRADOR',
        tipo: 'PICO_DE_HOJAS',
        referencia: '000020-2026',
      },
    ]);
  });
});
