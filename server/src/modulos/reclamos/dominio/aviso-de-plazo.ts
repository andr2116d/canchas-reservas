import { diasHabilesRestantes } from '../../../compartido/dominio/dias-habiles';

/** Con cuántos días hábiles o menos se avisa que una hoja sin responder está por vencer. */
export const DIAS_PARA_AVISAR = 3;

export type AvisoDePlazo = 'RECLAMO_POR_VENCER' | 'RECLAMO_VENCIDO';

/** Qué aviso le toca a una hoja sin responder según su fecha límite; ninguno si sobra tiempo. */
export function avisoDePlazo(
  fechaLimite: string,
  hoy: string,
): AvisoDePlazo | null {
  if (hoy > fechaLimite) return 'RECLAMO_VENCIDO';
  return diasHabilesRestantes(hoy, fechaLimite) <= DIAS_PARA_AVISAR
    ? 'RECLAMO_POR_VENCER'
    : null;
}
