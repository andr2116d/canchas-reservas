import {
  fechaEnLima,
  horaEnLima,
  sumarAFecha,
} from '../../../compartido/dominio/momento-en-lima';
import type { TipoDeAnuncio } from './anuncios-del-turno';

/** Lo que se dice de una reserva: solo el primer nombre del titular, nunca otros datos. */
export interface DatosDelAnuncio {
  nombre: string;
  cancha: string;
  inicio: Date;
  porPagar: boolean;
  ahora: Date;
  puedeContinuar?: boolean;
}

const DIA_DE_LA_SEMANA = new Intl.DateTimeFormat('es-PE', {
  timeZone: 'America/Lima',
  weekday: 'long',
});

function parteDelDia(hora: number): string {
  if (hora === 0) return 'de la noche';
  if (hora < 6) return 'de la madrugada';
  if (hora < 12) return 'de la mañana';
  if (hora === 12) return 'del mediodía';
  if (hora < 19) return 'de la tarde';
  return 'de la noche';
}

const MINUTOS_HABLADOS: Record<number, string> = {
  0: '',
  15: ' y cuarto',
  30: ' y media',
};

/** La hora de Lima como se dice: «a las 8 y media de la noche», «a la 1 de la tarde». */
export function horaHablada(momento: Date): string {
  const [hora, minuto] = horaEnLima(momento).split(':').map(Number);
  const enDoce = hora % 12 === 0 ? 12 : hora % 12;
  const minutos = MINUTOS_HABLADOS[minuto] ?? ` y ${minuto}`;
  return `${enDoce === 1 ? 'a la' : 'a las'} ${enDoce}${minutos} ${parteDelDia(hora)}`;
}

/** «hoy», «mañana» o «el sábado 12», en Lima. */
function diaHablado(inicio: Date, ahora: Date): string {
  const dia = fechaEnLima(inicio);
  const hoy = fechaEnLima(ahora);
  if (dia === hoy) return 'hoy';
  if (dia === sumarAFecha(hoy, { dias: 1 })) return 'mañana';
  return `el ${DIA_DE_LA_SEMANA.format(inicio)} ${Number(dia.slice(8))}`;
}

/** «la Cancha 3» o «la cancha La Bombonera», para que se oiga natural. */
function laCancha(nombre: string): string {
  return /^cancha\b/i.test(nombre) ? `la ${nombre}` : `la cancha ${nombre}`;
}

/** La frase que dice el altavoz del local para cada anuncio. */
export function textoDelAnuncio(
  tipo: TipoDeAnuncio,
  { nombre, cancha, inicio, porPagar, ahora, puedeContinuar }: DatosDelAnuncio,
): string {
  const enLaCancha = `en ${laCancha(cancha)}`;
  const cuando = `${cancha}, ${diaHablado(inicio, ahora)} ${horaHablada(inicio)}`;
  switch (tipo) {
    case 'NUEVA_RESERVA':
      return `Nueva reserva de ${nombre}: ${cuando}.${porPagar ? ' Falta el pago.' : ''}`;
    case 'RESERVA_CONFIRMADA':
      return `La reserva de ${nombre} quedó pagada y confirmada: ${cuando}.`;
    case 'LLEGADA':
      return `${nombre} llegó para su turno ${enLaCancha}.`;
    case 'INICIO_DEL_TURNO':
      return `Empieza el turno de ${nombre} ${enLaCancha}. ¡Buen partido!`;
    case 'FIN_CERCANO':
      return `Faltan cinco minutos para que termine el turno ${enLaCancha}.` +
        (puedeContinuar
          ? ' El siguiente turno está libre. Si desean seguir en esta cancha, acérquense a recepción para consultar y pagar el siguiente turno.'
          : '');
    case 'FIN_DEL_TURNO':
      return `Terminó el turno de ${nombre} ${enLaCancha}.`;
  }
}
