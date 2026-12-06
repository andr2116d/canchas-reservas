import type { RolUsuario } from '../../../compartido/dominio/rol-usuario';

const MINUTO = 60 * 1000;
const HORAS_DE_DURACION_MAXIMA = 8;

/**
 * Minutos sin actividad que aguanta una sesión. El jugador tiene margen para pagar su turno; el
 * personal atiende el mostrador y no debe volver a entrar a cada rato.
 */
const MINUTOS_DE_INACTIVIDAD: Record<RolUsuario, number> = {
  JUGADOR: 30,
  RECEPCIONISTA: 120,
  ADMINISTRADOR: 120,
};

/** Datos de una sesión nueva antes de asociarla a un usuario. */
export interface SesionNueva {
  tokenHash: string;
  ultimaActividadEn: Date;
  expiraEn: Date;
  /** Navegador y sistema, como «Chrome en Windows», para reconocer la sesión. */
  dispositivo?: string;
}

interface DatosSesion extends SesionNueva {
  usuarioId: number;
}

/**
 * Sesión iniciada de un usuario. Vence tras un rato sin actividad (30 minutos
 * el jugador, 2 horas el personal) o a las 8 horas de abrirse, lo que ocurra primero.
 */
export class Sesion {
  private constructor(private readonly datos: DatosSesion) {}

  /** Calcula la vigencia de la sesión que se va a guardar. */
  static preparar(
    tokenHash: string,
    ahora: Date,
    dispositivo?: string,
  ): SesionNueva {
    return {
      tokenHash,
      dispositivo,
      ultimaActividadEn: ahora,
      expiraEn: new Date(
        ahora.getTime() + HORAS_DE_DURACION_MAXIMA * 60 * MINUTO,
      ),
    };
  }

  /** Asocia una sesión preparada a un usuario existente. */
  static abrir(usuarioId: number, sesion: SesionNueva): Sesion {
    return new Sesion({ ...sesion, usuarioId });
  }

  /** Reconstruye una sesión guardada. */
  static restaurar(datos: DatosSesion): Sesion {
    return new Sesion(datos);
  }

  get usuarioId(): number {
    return this.datos.usuarioId;
  }

  get tokenHash(): string {
    return this.datos.tokenHash;
  }

  get ultimaActividadEn(): Date {
    return this.datos.ultimaActividadEn;
  }

  get expiraEn(): Date {
    return this.datos.expiraEn;
  }

  get dispositivo(): string | undefined {
    return this.datos.dispositivo;
  }

  estaVigente(ahora: Date, rol: RolUsuario): boolean {
    return ahora < this.venceEn(rol);
  }

  venceEn(rol: RolUsuario): Date {
    const limiteDeInactividad =
      this.ultimaActividadEn.getTime() + MINUTOS_DE_INACTIVIDAD[rol] * MINUTO;
    return new Date(Math.min(limiteDeInactividad, this.expiraEn.getTime()));
  }

  /** Devuelve la misma sesión con la actividad renovada al momento indicado. */
  registrarActividad(ahora: Date): Sesion {
    return new Sesion({ ...this.datos, ultimaActividadEn: ahora });
  }
}
