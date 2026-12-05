import type { ContextoDeCuentas } from './contexto-de-cuentas';
import type { RolUsuario } from '../../../compartido/dominio/rol-usuario';
import { temporalVencida } from '../dominio/contrasena-temporal';
import { ValorInvalidoError } from '../../../compartido/dominio/valor-invalido.error';
import type {
  AbrirSesionUseCase,
  SesionAbierta,
} from '../../sesiones/api-sesiones';
import type { AccesoRepository } from '../dominio/acceso.repository';
import { Correo } from '../../../compartido/dominio/correo.value-object';

export interface DatosInicioSesion {
  correo: string;
  contrasena: string;
  /** Resumen del navegador desde el que se entra. */
  dispositivo?: string;
  /** Desde la ventana de reservar: solo entra una cuenta de jugador. */
  soloJugador?: boolean;
}

export type VerificarContrasena = (
  texto: string,
  hash?: string,
) => Promise<boolean>;

export type ResultadoInicioSesion =
  | {
      tipo: 'sesion-abierta';
      rol: RolUsuario;
      requiereCompletarDatos: boolean;
      requiereCambiarContrasena: boolean;
      contrasenaTemporalVenceEn?: Date;
      sesion: SesionAbierta;
    }
  | { tipo: 'credenciales-invalidas' }
  | { tipo: 'cuenta-inactiva' }
  | { tipo: 'contrasena-temporal-vencida' }
  | { tipo: 'cuenta-del-personal' };

/** Comprueba credenciales y registra la apertura de sesión. */
export class IniciarSesionUseCase {
  constructor(
    private readonly accesos: Pick<
      AccesoRepository,
      'buscarPorCorreo' | 'registrarInicio'
    >,
    private readonly verificarContrasena: VerificarContrasena,
    private readonly abrirSesion: AbrirSesionUseCase,
    private readonly contexto: ContextoDeCuentas,
  ) {}

  async ejecutar(datos: DatosInicioSesion): Promise<ResultadoInicioSesion> {
    const correo = leerCorreo(datos.correo);
    if (this.esDelPersonalAlReservar(datos, correo))
      return { tipo: 'cuenta-del-personal' };
    const usuario = correo && (await this.accesos.buscarPorCorreo(correo));
    const valida = await this.verificarContrasena(
      datos.contrasena,
      usuario?.contrasenaHash,
    );
    if (
      !valida ||
      !usuario ||
      !correo ||
      !this.contexto.correos.correspondeAlRol(usuario.rol, correo)
    ) {
      return { tipo: 'credenciales-invalidas' };
    }
    if (usuario.estado !== 'ACTIVO') return { tipo: 'cuenta-inactiva' };
    if (datos.soloJugador && usuario.rol !== 'JUGADOR')
      return { tipo: 'cuenta-del-personal' };
    if (
      usuario.requiereCambiarContrasena &&
      temporalVencida(
        usuario.contrasenaTemporalVenceEn,
        this.contexto.reloj.ahora(),
      )
    ) {
      return { tipo: 'contrasena-temporal-vencida' };
    }

    const { datosDeSesion, credencial } = this.abrirSesion.preparar(
      datos.dispositivo,
    );
    if (
      !(await this.accesos.registrarInicio({ usuario, sesion: datosDeSesion }))
    ) {
      return { tipo: 'credenciales-invalidas' };
    }
    return {
      tipo: 'sesion-abierta',
      rol: usuario.rol,
      requiereCompletarDatos: usuario.requiereCompletarDatos,
      requiereCambiarContrasena: usuario.requiereCambiarContrasena,
      contrasenaTemporalVenceEn: usuario.contrasenaTemporalVenceEn,
      sesion: credencial,
    };
  }

  // El dominio del personal se ve en el correo: avisarlo no revela si la cuenta existe.
  private esDelPersonalAlReservar(datos: DatosInicioSesion, correo?: Correo) {
    return Boolean(
      datos.soloJugador &&
      correo &&
      !this.contexto.correos.correspondeAlRol('JUGADOR', correo),
    );
  }
}

function leerCorreo(direccion: string): Correo | undefined {
  try {
    return Correo.crear(direccion);
  } catch (error) {
    if (!(error instanceof ValorInvalidoError)) throw error;
    return undefined;
  }
}
