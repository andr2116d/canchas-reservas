import type { ClubPublico } from "@/compartido/club/servicios/club";

/** Un momento de la línea que va de la reserva al pitazo: su nombre, la cifra que rige y lo que hay que saber. */
export interface MomentoDelPartido {
  nombre: string;
  cifra?: string;
  texto: string;
}

// Hasta cuántos días adelante se reserva: lo fija el server para la disponibilidad.
const DIAS_PARA_RESERVAR = 30;

/** Unos minutos dichos como se leen: «15 min», «1 h», «1 h 30 min». */
export function enTiempo(minutos: number): string {
  const horas = Math.floor(minutos / 60);
  const resto = minutos % 60;
  if (horas === 0) return `${resto} min`;
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`;
}

/** Si no puede ir: lo que se devuelve con más anticipación, según la regla vigente; sin regla, no inventa. */
function siNoPuedesIr(cancelacion: ClubPublico["cancelacion"]): MomentoDelPartido {
  const mayor = cancelacion?.[0];
  if (!mayor || mayor.porcentaje === 0) {
    return { nombre: "Si no puedes ir", texto: "Cancelas desde tu reserva antes de que empiece el turno. Lo pagado por encima del adelanto se devuelve siempre." };
  }
  const resto = cancelacion.length > 1 ? " Con menos tiempo, según la regla de cancelación." : "";
  return {
    nombre: "Si no puedes ir",
    cifra: mayor.desdeHoras === 0 ? "Hasta el inicio" : `${mayor.desdeHoras} h antes`,
    texto: `te devolvemos el ${mayor.porcentaje} % del adelanto si cancelas desde tu reserva.${resto}`,
  };
}

/**
 * Lo que pasa de la reserva al pitazo, con las cifras que guardó administración: hasta cuándo se elige,
 * cuánto se retiene el turno para pagarlo, lo que se devuelve al cancelar y cuándo se llega.
 */
export function momentosDelPartido({ minutosParaPagar, llegada, cancelacion }: Pick<ClubPublico, "minutosParaPagar" | "llegada" | "cancelacion">): MomentoDelPartido[] {
  return [
    { nombre: "Eliges", cifra: `${DIAS_PARA_RESERVAR} días`, texto: "adelante. Sin cuenta ves cuántas canchas quedan libres y su precio final." },
    { nombre: "Separas", cifra: enTiempo(minutosParaPagar), texto: "para pagar el adelanto o el total. Si el adelanto no se completa a tiempo, el turno se libera y lo cobrado con tarjeta o Yape vuelve solo." },
    siNoPuedesIr(cancelacion),
    {
      nombre: "Llegas",
      cifra: llegada.minutosAntes === 0 ? "A la hora" : `${enTiempo(llegada.minutosAntes)} antes`,
      texto: `y hasta ${enTiempo(llegada.minutosDespues)} después del inicio. Muestras tu reserva en recepción y pagas el saldo, si queda.`,
    },
  ];
}
