const SEIS_INTENTOS = 6;
const MINUTO = 60_000;
export const DIAS_DE_GESTION = 365;

export const minutosDeUnCodigo = (ahora: Date) => new Date(ahora.getTime() + 10 * MINUTO);
export const vencimientoParaSeparar = (ahora: Date) => new Date(ahora.getTime() + 20 * MINUTO);
export const vencimientoParaGestionar = (ahora: Date) => new Date(ahora.getTime() + DIAS_DE_GESTION * 24 * 60 * MINUTO);

export function estadoDelCodigo(fila: { venceEn: Date; intentos: number; accesoHash: string | null }, ahora: Date) {
  return fila.venceEn > ahora && fila.intentos < SEIS_INTENTOS && fila.accesoHash === null
    ? 'VIGENTE' : 'INUTILIZABLE';
}

