export const RECUPERACION_REPOSITORY = Symbol('RECUPERACION_REPOSITORY');

export interface EnlaceNuevo {
  usuarioId: number;
  /** Hash del código; el código solo viaja en el correo. */
  codigoHash: string;
  creadoEn: Date;
  venceEn: Date;
}

export interface CambioConEnlace {
  codigoHash: string;
  contrasenaHashNueva: string;
  ahora: Date;
}

export interface CuentaRecuperada {
  correo: string;
  rol: 'JUGADOR' | 'ADMINISTRADOR';
}

export interface RestablecimientoDeAdministrador {
  usuarioId: number;
  hash: string;
  venceEn: Date;
  ahora: Date;
}

/** Puerto de los enlaces de recuperación de contraseña y su auditoría. */
export interface RecuperacionRepository {
  /**
   * Guarda el enlace, anula los que la cuenta tenía sin usar y deja el pedido en la
   * auditoría, todo junto.
   */
  reemplazarEnlace(enlace: EnlaceNuevo): Promise<void>;

  /** Deja en la auditoría el pedido de una cuenta del personal, que no recibe enlaces. */
  registrarPedido(usuarioId: number, ocurridoEn: Date): Promise<void>;

  /**
   * Si el enlace sirve en ese momento, sin gastarlo. Es una consulta barata para no calcular
   * el hash de la contraseña nueva con un código inventado.
   */
  sirveElEnlace(codigoHash: string, ahora: Date): Promise<boolean>;

  /**
   * Si el enlace sirve (no usado, no reemplazado, no vencido y de una cuenta activa habilitada),
   * lo gasta, cambia la contraseña, cierra todas sus sesiones y lo deja en la auditoría.
   * Dos cambios a la vez con el mismo enlace: solo uno se aplica. Devuelve los datos de la
   * cuenta, o nada si el enlace no sirve.
   */
  cambiarConEnlace(
    cambio: CambioConEnlace,
  ): Promise<CuentaRecuperada | undefined>;

  /**
   * Asigna una contraseña temporal a una cuenta activa de administración, cierra sus sesiones,
   * anula sus enlaces abiertos y lo deja en la auditoría en una sola transacción.
   */
  restablecerAdministrador(
    cambio: RestablecimientoDeAdministrador,
  ): Promise<boolean>;
}
