import { EnMemoriaSesionRepository } from '../../../../test/sesiones/dobles/en-memoria-sesion.repository';
import { GeneradorTokenDePrueba } from '../../../../test/compartido/dobles/generador-token-de-prueba';
import { RelojDePrueba } from '../../../../test/compartido/dobles/reloj-de-prueba';
import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import {
  AbrirSesionUseCase,
  type SesionValida,
} from '../../sesiones/api-sesiones';
import type {
  AccesoRepository,
  CredencialesGuardadas,
} from '../dominio/acceso.repository';
import type { Contrasena } from '../dominio/contrasena.value-object';
import { CambiarContrasenaTemporalUseCase } from './cambiar-contrasena-temporal.use-case';

const SESION = {
  usuarioId: 7,
  tokenHash: 'token',
  rol: 'RECEPCIONISTA',
} as SesionValida;

function preparar(cuenta: Partial<CredencialesGuardadas> = {}) {
  const guardarCambio = jest.fn().mockResolvedValue(true);
  const accesos = {
    buscarPorUsuario: jest.fn().mockResolvedValue({
      usuarioId: 7,
      contrasenaHash: 'hash(temporal2026)',
      rol: 'RECEPCIONISTA',
      estado: 'ACTIVO',
      requiereCambiarContrasena: true,
      requiereCompletarDatos: false,
      ...cuenta,
    }),
    cambiarContrasena: guardarCambio,
    contarCambiosDeContrasena: jest.fn().mockResolvedValue(0),
  } as unknown as AccesoRepository;
  const cambiar = new CambiarContrasenaTemporalUseCase(
    accesos,
    { hashear: (c: Contrasena) => Promise.resolve(`hash(${c.texto})`) },
    async (texto, hash) => `hash(${texto})` === hash,
    new AbrirSesionUseCase(
      new EnMemoriaSesionRepository(),
      new GeneradorTokenDePrueba(),
      new RelojDePrueba(),
    ),
  );
  return { guardarCambio, cambiar };
}

describe('CambiarContrasenaTemporalUseCase', () => {
  it('reemplaza la contraseña temporal por la elegida y abre una sesión renovada', async () => {
    const { guardarCambio, cambiar } = preparar();

    const credencial = await cambiar.ejecutar(SESION, 'definitiva2026');

    expect(credencial?.token).toBeDefined();
    expect(guardarCambio).toHaveBeenCalledWith(
      expect.objectContaining({
        contrasenaHashNueva: 'hash(definitiva2026)',
        tokenHash: 'token',
      }),
    );
  });

  it('no acepta como contraseña nueva la misma temporal', async () => {
    const { guardarCambio, cambiar } = preparar();

    const error = await cambiar
      .ejecutar(SESION, 'temporal2026')
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ReglaInvalidaError);
    expect((error as ReglaInvalidaError).errores).toEqual({
      contrasena: 'Elige una contraseña distinta a la temporal.',
    });
    expect(guardarCambio).not.toHaveBeenCalled();
  });

  it('pide 8 caracteres y un número también en la contraseña nueva', async () => {
    const { guardarCambio, cambiar } = preparar();

    await expect(cambiar.ejecutar(SESION, 'corta')).rejects.toThrow(
      ReglaInvalidaError,
    );
    expect(guardarCambio).not.toHaveBeenCalled();
  });

  it('no cambia nada si la contraseña ya dejó de ser temporal', async () => {
    const { guardarCambio, cambiar } = preparar({
      requiereCambiarContrasena: false,
    });

    await expect(
      cambiar.ejecutar(SESION, 'definitiva2026'),
    ).resolves.toBeUndefined();
    expect(guardarCambio).not.toHaveBeenCalled();
  });

  it('no cambia nada si la cuenta fue desactivada', async () => {
    const { guardarCambio, cambiar } = preparar({ estado: 'INACTIVO' });

    await expect(
      cambiar.ejecutar(SESION, 'definitiva2026'),
    ).resolves.toBeUndefined();
    expect(guardarCambio).not.toHaveBeenCalled();
  });
});
