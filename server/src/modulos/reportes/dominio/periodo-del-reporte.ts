import { ReglaInvalidaError } from '../../../compartido/dominio/dominio.error';
import {
  fechaEnLima,
  momentoEnLima,
  sumarAFecha,
} from '../../../compartido/dominio/momento-en-lima';

export const PERIODOS = ['hoy', 'semana', 'mes'] as const;
export type Periodo = (typeof PERIODOS)[number];
export const FORMATO_DE_MES = /^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/;

function fechasDelPeriodo(hoy: string, periodo: Periodo, mes?: string) {
  if (periodo === 'mes') {
    const mesActual = hoy.slice(0, 7);
    const mesElegido = mes ?? mesActual;
    if (mesElegido > mesActual) {
      throw new ReglaInvalidaError({
        mes: 'Elige el mes actual o uno anterior.',
      });
    }
    const [anio, numeroDeMes] = mesElegido.split('-').map(Number);
    const ultimoDia = new Date(Date.UTC(anio, numeroDeMes, 0)).getUTCDate();
    return { desde: `${mesElegido}-01`, hasta: `${mesElegido}-${ultimoDia}` };
  }
  if (periodo === 'hoy') return { desde: hoy, hasta: hoy };
  const diaDeSemana = momentoEnLima(hoy, '00:00').getUTCDay();
  const desde = sumarAFecha(hoy, { dias: -((diaDeSemana + 6) % 7) });
  return { desde, hasta: sumarAFecha(desde, { dias: 6 }) };
}

export function periodoDelReporte(ahora: Date, periodo: Periodo, mes?: string) {
  const hoy = fechaEnLima(ahora);
  const { desde, hasta } = fechasDelPeriodo(hoy, periodo, mes);
  return {
    hoy,
    desde,
    hasta,
    inicio: momentoEnLima(desde, '00:00'),
    antesDe: momentoEnLima(hasta, '24:00'),
  };
}
