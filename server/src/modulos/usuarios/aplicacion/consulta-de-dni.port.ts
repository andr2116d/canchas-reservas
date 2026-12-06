export const CONSULTA_DE_DNI = Symbol('CONSULTA_DE_DNI');

/** Lo que responde el registro de identidad sobre un DNI, tal como lo da. */
export type DniConsultado =
  | {
      tipo: 'encontrado';
      nombres: string;
      apellidoPaterno: string;
      apellidoMaterno: string;
    }
  | { tipo: 'no-encontrado' }
  | { tipo: 'no-disponible' };

/**
 * Busca los nombres y apellidos de un DNI en un registro de identidad externo. No lanza
 * errores: si el servicio falla o no está configurado responde `no-disponible`.
 */
export interface ConsultaDeDni {
  consultar(dni: string): Promise<DniConsultado>;
}
