import { sumarDias } from "@/compartido/ui/fecha-en-lima";

/** Mínimo y máximo que se pueden elegir, como `AAAA-MM-DD`; sin ellos, no hay tope. */
export interface RangoPermitido {
  minimo?: string;
  maximo?: string;
}

const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;
const DIA_MES_ANIO = /^(\d{1,2})[/.\-\s](\d{1,2})[/.\-\s](\d{4})$/;
const SOLO_DIGITOS = /^(\d{2})(\d{2})(\d{4})$/;

const dosCifras = (numero: number) => String(numero).padStart(2, "0");
const armarFecha = (anio: number, mes: number, dia: number) => `${anio}-${dosCifras(mes)}-${dosCifras(dia)}`;

/** Si la fecha `AAAA-MM-DD` existe en el calendario (sin 31 de febrero). */
export function esFechaReal(fecha: string): boolean {
  const partes = ISO.exec(fecha);
  if (!partes) return false;
  const [anio, mes, dia] = partes.slice(1).map(Number);
  const calendario = new Date(Date.UTC(anio, mes - 1, dia));
  return calendario.getUTCMonth() === mes - 1 && calendario.getUTCDate() === dia;
}

/** La fecha como se lee en el Perú: «14/05/1998». */
export function textoDeLaFecha(fecha: string): string {
  const partes = ISO.exec(fecha);
  return partes ? `${partes[3]}/${partes[2]}/${partes[1]}` : "";
}

/** Lee una fecha escrita o pegada (14/05/1998, 14-05-1998, 14051998 o 1998-05-14); si no existe, nada. */
export function leerFechaEscrita(texto: string): string | undefined {
  const limpio = texto.trim();
  const iso = ISO.exec(limpio);
  const partes = DIA_MES_ANIO.exec(limpio) ?? SOLO_DIGITOS.exec(limpio);
  const fecha = iso ? limpio : partes && armarFecha(Number(partes[3]), Number(partes[2]), Number(partes[1]));
  return fecha && esFechaReal(fecha) ? fecha : undefined;
}

/** Deja solo números, hasta 8, y pone las barras del día y del mes mientras se escribe. */
export function escribirConBarras(texto: string): string {
  const digitos = texto.replace(/\D/g, "").slice(0, 8);
  return [digitos.slice(0, 2), digitos.slice(2, 4), digitos.slice(4)].filter(Boolean).join("/");
}

/** Suma meses a una fecha; si el mes nuevo es más corto, queda en su último día. */
export function sumarMeses(fecha: string, meses: number): string {
  const [anio, mes, dia] = fecha.split("-").map(Number);
  const indice = anio * 12 + (mes - 1) + meses;
  const anioNuevo = Math.floor(indice / 12);
  const mesNuevo = (indice % 12) + 1;
  const ultimoDia = new Date(Date.UTC(anioNuevo, mesNuevo, 0)).getUTCDate();
  return armarFecha(anioNuevo, mesNuevo, Math.min(dia, ultimoDia));
}

/** Día de la semana de una fecha: 0 es domingo. */
export function diaDeLaSemana(fecha: string): number {
  return new Date(`${fecha}T12:00:00.000Z`).getUTCDay();
}

/** Las semanas que muestra un mes (`mes` de 1 a 12), con los días del mes anterior y del siguiente. */
export function semanasDelMes(anio: number, mes: number, primerDia: number): string[][] {
  const primero = armarFecha(anio, mes, 1);
  let dia = sumarDias(primero, -((diaDeLaSemana(primero) - primerDia + 7) % 7));
  const semanas: string[][] = [];
  do {
    semanas.push(Array.from({ length: 7 }, (_, indice) => sumarDias(dia, indice)));
    dia = sumarDias(dia, 7);
  } while (Number(dia.slice(5, 7)) === mes);
  return semanas;
}

/** Si la fecha se puede elegir. */
export function dentroDelRango(fecha: string, { minimo, maximo }: RangoPermitido): boolean {
  return (!minimo || fecha >= minimo) && (!maximo || fecha <= maximo);
}

/** La fecha permitida más cercana. */
export function acercarAlRango(fecha: string, { minimo, maximo }: RangoPermitido): string {
  if (minimo && fecha < minimo) return minimo;
  if (maximo && fecha > maximo) return maximo;
  return fecha;
}

/**
 * A qué día se mueve el foco con cada tecla del calendario (patrón de WAI-ARIA): flechas, día a día y
 * semana a semana; Inicio y Fin, la semana; Re Pág y Av Pág, el mes, o el año con Mayúsculas.
 */
export function moverPorTecla(fecha: string, tecla: string, mayusculas: boolean, primerDia: number): string | undefined {
  const desdeElInicio = (diaDeLaSemana(fecha) - primerDia + 7) % 7;
  const movimientos: Record<string, () => string> = {
    ArrowLeft: () => sumarDias(fecha, -1),
    ArrowRight: () => sumarDias(fecha, 1),
    ArrowUp: () => sumarDias(fecha, -7),
    ArrowDown: () => sumarDias(fecha, 7),
    Home: () => sumarDias(fecha, -desdeElInicio),
    End: () => sumarDias(fecha, 6 - desdeElInicio),
    PageUp: () => sumarMeses(fecha, mayusculas ? -12 : -1),
    PageDown: () => sumarMeses(fecha, mayusculas ? 12 : 1),
  };
  return movimientos[tecla]?.();
}

/** Primer día de la semana en el Perú según el navegador (CLDR: domingo); 0 es domingo. */
export function primerDiaDeLaSemana(): number {
  const local = new Intl.Locale("es-PE") as Intl.Locale & { getWeekInfo?: () => { firstDay: number } };
  const primero = local.getWeekInfo?.().firstDay ?? 7;
  return primero % 7;
}
