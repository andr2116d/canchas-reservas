import {
  EnMemoriaRecuperacionRepository,
  GeneradorDeCodigoDePrueba,
} from '../../../../test/usuarios/dobles/en-memoria-recuperacion.repository';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import type { RolUsuario } from '../../../compartido/dominio/rol-usuario';
import type { AvisarUseCase } from '../../avisos/aplicacion/avisar.use-case';
import type { Correo } from '../../correo/dominio/correo';
import type { EnviarCorreoUseCase } from '../../correo/aplicacion/enviar-correo.use-case';
import type {
  AccesoRepository,
  CredencialesGuardadas,
} from '../dominio/acceso.repository';
import { PedirRecuperacionUseCase } from './pedir-recuperacion.use-case';

const URL = 'https://laprevia.test';

function cuenta(
  rol: RolUsuario,
  estado: 'ACTIVO' | 'INACTIVO' = 'ACTIVO',
): CredencialesGuardadas {
  return {
    usuarioId: 7,
    contrasenaHash: 'hash',
    rol,
    estado,
    requiereCambiarContrasena: false,
    requiereCompletarDatos: false,
  };
}

function armar(
  cuentaDelCorreo?: CredencialesGuardadas,
  correoDeRecuperacionAdmin: string | null = null,
) {
  const recuperacion = new EnMemoriaRecuperacionRepository();
  const reloj = new RelojDePrueba();
  const correos: Correo[] = [];
  const avisos: { rol: string; tipo: string; referencia: string }[] = [];
  const caso = new PedirRecuperacionUseCase(
    {
      buscarPorCorreo: () => Promise.resolve(cuentaDelCorreo),
    } as unknown as AccesoRepository,
    {
      recuperacion,
      generador: new GeneradorDeCodigoDePrueba(),
      correos: {
        ejecutar: (correo: Correo) => {
          correos.push(correo);
          return Promise.resolve();
        },
      } as unknown as EnviarCorreoUseCase,
      reloj,
      correoDeRecuperacionAdmin,
    },
    {
      alRol: (rol: string, tipo: string, referencia: string) => {
        avisos.push({ rol, tipo, referencia });
        return Promise.resolve();
      },
    } as unknown as AvisarUseCase,
    URL,
  );
  return { caso, recuperacion, reloj, correos, avisos };
}

describe('PedirRecuperacionUseCase', () => {
  it('a un jugador activo le deja un enlace de 30 minutos y le envía el código por correo', async () => {
    const { caso, recuperacion, reloj, correos } = armar(cuenta('JUGADOR'));

    await caso.ejecutar(' Valeria@Gmail.com ');

    const [enlace] = recuperacion.enlaces;
    expect(enlace.usuarioId).toBe(7);
    expect(enlace.venceEn.getTime() - reloj.ahora().getTime()).toBe(
      30 * 60 * 1000,
    );
    expect(correos).toHaveLength(1);
    expect(correos[0].para).toBe('valeria@gmail.com');
    expect(correos[0].texto).toContain(`${URL}/restablecer-contrasena#codigo-1`);
  });

  it('guarda solo el hash del código, nunca el código', async () => {
    const { caso, recuperacion } = armar(cuenta('JUGADOR'));

    await caso.ejecutar('valeria@gmail.com');

    expect(recuperacion.enlaces[0].codigoHash).toBe('hash(codigo-1)');
    expect(JSON.stringify(recuperacion.enlaces)).not.toContain('"codigo-1"');
  });

  it('pedir otro enlace anula el anterior', async () => {
    const { caso, recuperacion } = armar(cuenta('JUGADOR'));

    await caso.ejecutar('valeria@gmail.com');
    await caso.ejecutar('valeria@gmail.com');

    const [primero, segundo] = recuperacion.enlaces;
    expect(primero.reemplazadoEn).toBeDefined();
    expect(segundo.reemplazadoEn).toBeUndefined();
  });

  it.each([
    ['un correo sin cuenta', undefined],
    ['una cuenta de jugador inactiva', cuenta('JUGADOR', 'INACTIVO')],
    ['una cuenta de administración', cuenta('ADMINISTRADOR')],
  ])('con %s no envía nada ni deja rastro', async (_caso, cuentaDelCorreo) => {
    const { caso, recuperacion, correos, avisos } = armar(cuentaDelCorreo);

    await caso.ejecutar('alguien@gmail.com');

    expect(recuperacion.enlaces).toEqual([]);
    expect(recuperacion.pedidosDelPersonal).toEqual([]);
    expect(correos).toEqual([]);
    expect(avisos).toEqual([]);
  });

  it('a una recepcionista no le envía correo: avisa a administración y deja el pedido en la auditoría', async () => {
    const { caso, recuperacion, correos, avisos } = armar(
      cuenta('RECEPCIONISTA'),
    );

    await caso.ejecutar('rosa.quispe@laprevia.pe');

    expect(correos).toEqual([]);
    expect(recuperacion.enlaces).toEqual([]);
    expect(recuperacion.pedidosDelPersonal).toEqual([7]);
    expect(avisos).toEqual([
      {
        rol: 'ADMINISTRADOR',
        tipo: 'RESTABLECIMIENTO_SOLICITADO',
        referencia: '7',
      },
    ]);
  });

  it('a un administrador activo le envía el enlace al correo de respaldo si está configurado', async () => {
    const { caso, recuperacion, reloj, correos, avisos } = armar(
      cuenta('ADMINISTRADOR'),
      'respaldo@gmail.com',
    );

    await caso.ejecutar('admin@laprevia.pe');

    const [enlace] = recuperacion.enlaces;
    expect(enlace.usuarioId).toBe(7);
    expect(enlace.venceEn.getTime() - reloj.ahora().getTime()).toBe(
      30 * 60 * 1000,
    );
    expect(correos).toHaveLength(1);
    expect(correos[0].para).toBe('respaldo@gmail.com');
    expect(correos[0].texto).toContain(`${URL}/restablecer-contrasena#codigo-1`);
    expect(avisos).toEqual([]);
  });

  it('un administrador inactivo no recibe enlace aunque haya correo de respaldo', async () => {
    const { caso, recuperacion, correos } = armar(
      cuenta('ADMINISTRADOR', 'INACTIVO'),
      'respaldo@gmail.com',
    );

    await caso.ejecutar('admin@laprevia.pe');

    expect(recuperacion.enlaces).toEqual([]);
    expect(correos).toEqual([]);
  });

  it('rechaza un correo con formato inválido', async () => {
    const { caso } = armar();

    await expect(caso.ejecutar('no es un correo')).rejects.toBeInstanceOf(
      ReglaInvalidaError,
    );
  });
});
