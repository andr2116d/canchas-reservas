export type CanalDelCodigo = 'WHATSAPP' | 'CORREO';

export interface Contactos {
  celular: string | null;
  correo: string | null;
}

export function contactosDeLaFicha(
  confirmados: Contactos,
  declarados: Contactos,
  compartidos: { celular: boolean; correo: boolean },
): CanalDelCodigo[] {
  const canales: CanalDelCodigo[] = [];
  if (
    confirmados.celular &&
    confirmados.celular === declarados.celular &&
    !compartidos.celular
  )
    canales.push('WHATSAPP');
  if (
    confirmados.correo &&
    confirmados.correo === declarados.correo &&
    !compartidos.correo
  )
    canales.push('CORREO');
  return canales;
}

export const MAXIMO_INTENTOS = 5;
export const VIGENCIA_DEL_CODIGO = 10 * 60 * 1000;
export const VIGENCIA_DEL_PEDIDO = 30 * 60 * 1000;
export const ESPERA_ENTRE_ENVIOS = 60 * 1000;
export const MAXIMO_ENVIOS = 4;

export function puedeConfirmarCodigo(
  { venceEn, intentos }: { venceEn: Date | null; intentos: number },
  ahora: Date,
): boolean {
  return venceEn !== null && venceEn > ahora && intentos < MAXIMO_INTENTOS;
}

export function siguienteIntento(intentos: number, coincide: boolean) {
  return { intentos: intentos + 1, vincular: coincide };
}
