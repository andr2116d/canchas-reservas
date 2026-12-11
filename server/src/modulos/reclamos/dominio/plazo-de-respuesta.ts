import { fechaTrasDiasHabiles } from '../../../compartido/dominio/dias-habiles';

/** Ley 29571, art. 24.1, y DS 011-2011-PCM, arts. 6 y 6-B: 15 días hábiles improrrogables. */
export const DIAS_HABILES_PARA_RESPONDER = 15;

/** La fecha de Lima en que vence el plazo, contando desde el día siguiente al registro. */
export function fechaLimiteDeRespuesta(registradaEn: Date): string {
  return fechaTrasDiasHabiles(registradaEn, DIAS_HABILES_PARA_RESPONDER);
}
