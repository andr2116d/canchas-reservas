/** Datos tributarios mínimos de un RUC para llenar una factura electrónica. */
export type RucConsultado =
  | {
      tipo: 'encontrado';
      razonSocial: string;
      direccion: string | null;
      estado: string;
      condicion: string | null;
    }
  | { tipo: 'no-encontrado' }
  | { tipo: 'no-disponible' };

export const CONSULTA_DE_RUC = Symbol('CONSULTA_DE_RUC');

/** Puerto hacia el registro de contribuyentes para consultar un RUC. */
export interface ConsultaDeRuc {
  consultar(ruc: string): Promise<RucConsultado>;
}
