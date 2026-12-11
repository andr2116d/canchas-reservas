import {
  EnMemoriaRecuperacionRepository,
  GeneradorDeCodigoDePrueba,
} from '../../../../test/usuarios/dobles/en-memoria-recuperacion.repository';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import type { Correo } from '../../correo/dominio/correo';
import type { EnviarCorreoUseCase } from '../../correo/aplicacion/enviar-correo.use-case';
import { vencimientoDelEnlace } from '../dominio/enlace-de-recuperacion';
import type { Contrasena } from '../dominio/contrasena.value-object';
import { CambiarConEnlaceUseCase } from './cambiar-con-enlace.use-case';

const hasheador = {
  hashear: (contrasena: Contrasena) =>
    Promise.resolve(`hash(${contrasena.texto})`),
};

function armar(
  correoDeRecuperacionAdmin: string | null = null,
  rol: 'JUGADOR' | 'ADMINISTRADOR' = 'JUGADOR',
) {
  const recuperacion = new EnMemoriaRecuperacionRepository();
  const reloj = new RelojDePrueba();
  const correos: Correo[] = [];
  const generador = new GeneradorDeCodigoDePrueba();
  recuperacion.cuentas.set(7, {
    correo: rol === 'ADMINISTRADOR' ? 'admin@laprevia.pe' : 'valeria@gmail.com',
    rol,
  });
  const caso = new CambiarConEnlaceUseCase(
    {
      recuperacion,
      generador,
      correos: {
        ejecutar: (correo: Correo) => {
          correos.push(correo);
          return Promise.resolve();
        },
      } as unknown as EnviarCorreoUseCase,
      reloj,
      correoDeRecuperacionAdmin,
    },
    hasheador,
  );
  /** Deja un enlace vigente con el código `codigo-1`. */
  const darEnlace = () =>
    recuperacion.reemplazarEnlace({
      usuarioId: 7,
      codigoHash: generador.hashear(generador.generar()),
      creadoEn: reloj.ahora(),
      venceEn: vencimientoDelEnlace(reloj.ahora()),
    });
  return { caso, recuperacion, reloj, correos, darEnlace };
}

const ENLACE_INVALIDO = new ReglaInvalidaError({
  enlace: 'Este enlace ya no sirve. Pide uno nuevo.',
});

describe('CambiarConEnlaceUseCase', () => {
  it('cambia la contraseña con un enlace vigente y avisa por correo', async () => {
    const { caso, recuperacion, correos, darEnlace } = armar();
    await darEnlace();

    await caso.ejecutar('codigo-1', 'nueva2026');

    expect(recuperacion.contrasenasCambiadas).toEqual([
      { usuarioId: 7, hash: 'hash(nueva2026)' },
    ]);
    expect(correos).toHaveLength(1);
    expect(correos[0].para).toBe('valeria@gmail.com');
    expect(correos[0].texto).toContain(
      'Tu contraseña de La Previa cambió. Si no fuiste tú, escríbenos.',
    );
  });

  it('con un enlace que no sirve no calcula el hash de la contraseña nueva', async () => {
    const { caso } = armar();
    const calcular = jest.spyOn(hasheador, 'hashear');

    await expect(caso.ejecutar('inventado', 'nueva2026')).rejects.toThrow(
      ENLACE_INVALIDO,
    );

    expect(calcular).not.toHaveBeenCalled();
    calcular.mockRestore();
  });

  it('el enlace sirve una sola vez', async () => {
    const { caso, recuperacion, correos, darEnlace } = armar();
    await darEnlace();
    await caso.ejecutar('codigo-1', 'nueva2026');

    await expect(caso.ejecutar('codigo-1', 'otra2026x')).rejects.toThrow(
      ENLACE_INVALIDO,
    );

    expect(recuperacion.contrasenasCambiadas).toHaveLength(1);
    expect(correos).toHaveLength(1);
  });

  it('no sirve pasados 30 minutos', async () => {
    const { caso, reloj, darEnlace } = armar();
    await darEnlace();
    reloj.avanzarMinutos(30);

    await expect(caso.ejecutar('codigo-1', 'nueva2026')).rejects.toThrow(
      ENLACE_INVALIDO,
    );
  });

  it('un enlace reemplazado por otro pedido ya no sirve', async () => {
    const { caso, darEnlace } = armar();
    await darEnlace();
    await darEnlace();

    await expect(caso.ejecutar('codigo-1', 'nueva2026')).rejects.toThrow(
      ENLACE_INVALIDO,
    );
    await expect(
      caso.ejecutar('codigo-2', 'nueva2026'),
    ).resolves.toBeUndefined();
  });

  it('un código desconocido no sirve y no envía correo', async () => {
    const { caso, correos } = armar();

    await expect(caso.ejecutar('inventado', 'nueva2026')).rejects.toThrow(
      ENLACE_INVALIDO,
    );

    expect(correos).toEqual([]);
  });

  it('para administración envía el aviso de cambio al correo de respaldo, nunca al corporativo', async () => {
    const { caso, recuperacion, correos, darEnlace } = armar(
      'respaldo@gmail.com',
      'ADMINISTRADOR',
    );
    await darEnlace();

    await caso.ejecutar('codigo-1', 'nueva2026');

    expect(recuperacion.contrasenasCambiadas).toEqual([
      { usuarioId: 7, hash: 'hash(nueva2026)' },
    ]);
    expect(correos).toHaveLength(1);
    expect(correos[0].para).toBe('respaldo@gmail.com');
  });

  it('para administración sin correo de respaldo cambia la contraseña sin enviar al correo corporativo', async () => {
    const { caso, correos, darEnlace } = armar(null, 'ADMINISTRADOR');
    await darEnlace();

    await caso.ejecutar('codigo-1', 'nueva2026');

    expect(correos).toEqual([]);
  });

  it.each([
    ['corta', 'abc1', 'La contraseña debe tener al menos 8 caracteres.'],
    [
      'sin número',
      'sinnumeros',
      'La contraseña debe incluir al menos un número.',
    ],
  ])(
    'una contraseña %s se rechaza sin gastar el enlace',
    async (_caso, contrasena, mensaje) => {
      const { caso, recuperacion, darEnlace } = armar();
      await darEnlace();

      await expect(caso.ejecutar('codigo-1', contrasena)).rejects.toThrow(
        new ReglaInvalidaError({ contrasena: mensaje }),
      );

      expect(recuperacion.enlaces[0].usadoEn).toBeUndefined();
      await expect(
        caso.ejecutar('codigo-1', 'nueva2026'),
      ).resolves.toBeUndefined();
    },
  );
});
