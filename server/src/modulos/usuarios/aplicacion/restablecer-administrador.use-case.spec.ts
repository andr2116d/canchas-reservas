import { EnMemoriaRecuperacionRepository } from '../../../../test/usuarios/dobles/en-memoria-recuperacion.repository';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import type { RolUsuario } from '../../../compartido/dominio/rol-usuario';
import type {
  AccesoRepository,
  CredencialesGuardadas,
} from '../dominio/acceso.repository';
import { Contrasena } from '../dominio/contrasena.value-object';
import { RestablecerAdministradorUseCase } from './restablecer-administrador.use-case';

function cuenta(
  rol: RolUsuario,
  estado: 'ACTIVO' | 'INACTIVO' = 'ACTIVO',
): CredencialesGuardadas {
  return {
    usuarioId: 9,
    contrasenaHash: 'hash-previo',
    rol,
    estado,
    requiereCambiarContrasena: false,
    requiereCompletarDatos: false,
  };
}

function armar(cuentaDelCorreo?: CredencialesGuardadas) {
  const recuperacion = new EnMemoriaRecuperacionRepository();
  const reloj = new RelojDePrueba();
  const caso = new RestablecerAdministradorUseCase(
    {
      buscarPorCorreo: () => Promise.resolve(cuentaDelCorreo),
    } as unknown as AccesoRepository,
    recuperacion,
    {
      hashear: (contrasena: Contrasena) =>
        Promise.resolve(`hash(${contrasena.texto})`),
    },
    reloj,
  );
  return { caso, recuperacion, reloj };
}

describe('RestablecerAdministradorUseCase', () => {
  it('genera una contraseña temporal válida por 7 días para un administrador activo', async () => {
    const { caso, recuperacion, reloj } = armar(cuenta('ADMINISTRADOR'));

    const resultado = await caso.ejecutar(' Admin@LaPrevia.pe ');

    expect(resultado.correo).toBe('admin@laprevia.pe');
    expect(() => Contrasena.crear(resultado.contrasenaTemporal)).not.toThrow();
    expect(resultado.venceEn.getTime() - reloj.ahora().getTime()).toBe(
      7 * 24 * 60 * 60 * 1000,
    );
    expect(recuperacion.restablecimientosDeAdmin).toEqual([
      {
        usuarioId: 9,
        hash: `hash(${resultado.contrasenaTemporal})`,
        venceEn: resultado.venceEn,
        ahora: reloj.ahora(),
      },
    ]);
  });

  it.each([
    ['un correo inexistente', undefined],
    ['un administrador inactivo', cuenta('ADMINISTRADOR', 'INACTIVO')],
    ['una recepcionista', cuenta('RECEPCIONISTA')],
    ['un jugador', cuenta('JUGADOR')],
  ])('rechaza %s sin modificar ninguna cuenta', async (_caso, objetivo) => {
    const { caso, recuperacion } = armar(objetivo);

    await expect(caso.ejecutar('alguien@laprevia.pe')).rejects.toThrow(
      new ReglaInvalidaError({
        correo: 'No hay una cuenta activa de administración con ese correo.',
      }),
    );
    expect(recuperacion.restablecimientosDeAdmin).toEqual([]);
  });

  it('rechaza un correo con formato inválido', async () => {
    const { caso } = armar(cuenta('ADMINISTRADOR'));

    await expect(caso.ejecutar('sin-arroba')).rejects.toBeInstanceOf(
      ReglaInvalidaError,
    );
  });
});
