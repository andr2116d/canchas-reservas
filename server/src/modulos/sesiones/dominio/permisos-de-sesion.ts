import type { RolUsuario } from '../../../compartido/dominio/rol-usuario';

const PERMISOS_COMUNES = ['sesion:consultar'] as const;
const PERMISOS_TEMPORALES = [
  ...PERMISOS_COMUNES,
  'sesion:cambiar-contrasena-temporal',
] as const;
const PERMISOS_SIN_DATOS = [
  ...PERMISOS_COMUNES,
  'cuenta:completar-datos',
] as const;

const PERMISOS_POR_ROL = {
  ADMINISTRADOR: [
    'panel:administracion',
    'reportes:consultar',
    'personal:gestionar-recepcionistas',
    'cuenta:propia',
    'tarifas:gestionar',
    'tarifas:calcular',
    'horario:gestionar',
    'cancelacion:gestionar',
    'adelanto:gestionar',
    'ventana-de-llegada:gestionar',
    'plazo-de-pago:gestionar',
    'tope-de-turnos:gestionar',
    'datos-del-local:gestionar',
    'canchas:gestionar',
    'adicionales:gestionar',
    'historial:consultar',
    'caja:administrar',
    'reclamos:gestionar',
    'agenda:consultar',
    'reservas:marcar-ausente',
    'reservas:corregir-ausencia',
    'reservas:reubicar',
    'reservas:cancelar-en-recepcion',
    'compensaciones:atender',
    'comprobantes:consultar-ruc',
  ],
  RECEPCIONISTA: [
    'panel:recepcion',
    'caja:cerrar-propia',
    'cuenta:propia',
    'tarifas:calcular',
    'agenda:consultar',
    'reservas:gestionar-en-recepcion',
    'reservas:hacer-check-in',
    'reservas:finalizar',
    'reservas:reubicar',
    'reservas:marcar-ausente',
    'reservas:cancelar-en-recepcion',
    'compensaciones:atender',
    'comprobantes:consultar-ruc',
  ],
  JUGADOR: [
    'panel:jugador',
    'cuenta:propia',
    'tarifas:calcular',
    'reservas:separar',
    'avisos:whatsapp',
    'comprobantes:consultar-ruc',
  ],
} as const satisfies Record<RolUsuario, readonly string[]>;

export type Permiso =
  | (typeof PERMISOS_TEMPORALES)[number]
  | (typeof PERMISOS_SIN_DATOS)[number]
  | (typeof PERMISOS_POR_ROL)[RolUsuario][number];

export interface AccesoDeSesion {
  rol: RolUsuario;
  requiereCambiarContrasena: boolean;
  /** En esta sesión se eligió cambiar la contraseña temporal más tarde. */
  cambioOmitido?: boolean;
  /** Personal que aún no completó o confirmó sus datos. */
  requiereCompletarDatos?: boolean;
}

/**
 * Primero se completan los datos; luego, con contraseña temporal, solo se puede
 * cambiarla, salvo que en esa sesión se haya omitido: entonces abre su panel.
 */
function permisosDe(acceso: AccesoDeSesion): readonly Permiso[] {
  if (acceso.requiereCompletarDatos) return PERMISOS_SIN_DATOS;
  const delRol = PERMISOS_POR_ROL[acceso.rol];
  if (!acceso.requiereCambiarContrasena)
    return [...PERMISOS_COMUNES, ...delRol];
  return acceso.cambioOmitido
    ? [...PERMISOS_TEMPORALES, ...delRol]
    : PERMISOS_TEMPORALES;
}

export function puedeAcceder(
  acceso: AccesoDeSesion,
  permiso?: Permiso,
): boolean {
  return permiso !== undefined && permisosDe(acceso).includes(permiso);
}
