import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import { sumarDias } from "@/compartido/ui/fecha-en-lima";
import type { EstadoDelTurno, MapaDelDia, TipoDelMapa } from "../servicios/disponibilidad";
import { canchasALaHora, type HoraDelTipo } from "./turnos-por-hora";

/** El estado con que se dibuja una cancha: el de su turno, o que es del otro tamaño o que no hay hora elegida. */
export type EstadoEnElPlano = EstadoDelTurno | "OTRO_TIPO" | "SIN_HORA";

/** Una cancha en el tablero, en unidades de la escena: su centro y su tamaño. */
export interface CanchaEnElTablero {
  id: number;
  nombre: string;
  tipo: TipoDeCancha;
  tieneIluminacion: boolean;
  x: number;
  z: number;
  largo: number;
  ancho: number;
}

export interface Enfoque {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

// Proporciones de una cancha de cada tamaño; el fútbol 7 es más grande, como en el local.
const MEDIDAS: Record<TipoDeCancha, { largo: number; ancho: number }> = {
  FUTBOL_5: { largo: 2.4, ancho: 1.3 },
  FUTBOL_7: { largo: 3.3, ancho: 1.95 },
};
const SEPARACION = 0.42;
const ENTRE_TAMANOS = 1.4;
// Lo que suben las etiquetas sobre la fila de atrás, en unidades de la escena.
const AIRE_DE_LAS_ETIQUETAS = 0.6;

/** Cuánto se inclina la cámara: casi de frente en una pantalla ancha, más desde arriba en una angosta. */
export const elevacionPara = (aspectoDeLaZona: number) => ((aspectoDeLaZona < 1.2 ? 44 : 33) * Math.PI) / 180;

/** Lo que ocupa en pantalla un bloque de `columnas`, en unidades de la escena vistas por la cámara. */
function huella(tipo: TipoDeCancha, cantidad: number, columnas: number, inclinacion: number) {
  const { largo, ancho } = MEDIDAS[tipo];
  const filas = Math.ceil(cantidad / columnas);
  const fondo = filas * ancho + (filas - 1) * SEPARACION;
  return { ancho: columnas * largo + (columnas - 1) * SEPARACION, alto: fondo * Math.sin(inclinacion) + AIRE_DE_LAS_ETIQUETAS };
}

/** Las columnas con que el bloque se ve más grande en la zona libre: igual con 4 canchas que con 50. */
export function columnasQueMejorCaben(tipo: TipoDeCancha, cantidad: number, aspectoDeLaZona: number): number {
  const inclinacion = elevacionPara(aspectoDeLaZona);
  let mejor = { columnas: 1, escala: 0 };
  for (let columnas = 1; columnas <= Math.max(cantidad, 1); columnas++) {
    const { ancho, alto } = huella(tipo, cantidad, columnas, inclinacion);
    const escala = Math.min(aspectoDeLaZona / ancho, 1 / alto);
    if (escala > mejor.escala) mejor = { columnas, escala };
  }
  return mejor.columnas;
}

/** Las canchas de un tamaño en filas, con la primera fila al fondo para leerse como un texto; termina en `hastaZ`. */
function bloque(tipo: TipoDelMapa, hastaZ: number, columnas: number): { canchas: CanchaEnElTablero[]; enfoque: Enfoque } {
  const { largo, ancho } = MEDIDAS[tipo.tipo];
  const filas = Math.ceil(tipo.canchas.length / columnas);
  const anchoDelBloque = columnas * largo + (columnas - 1) * SEPARACION;
  const fondo = filas * ancho + (filas - 1) * SEPARACION;
  const desdeZ = hastaZ - fondo;
  const canchas = tipo.canchas.map((cancha, i) => ({
    ...cancha,
    tipo: tipo.tipo,
    largo,
    ancho,
    x: -anchoDelBloque / 2 + largo / 2 + (i % columnas) * (largo + SEPARACION),
    z: desdeZ + ancho / 2 + Math.floor(i / columnas) * (ancho + SEPARACION),
  }));
  return { canchas, enfoque: { minX: -anchoDelBloque / 2, maxX: anchoDelBloque / 2, minZ: desdeZ, maxZ: hastaZ } };
}

/**
 * Dónde va cada cancha: el tamaño elegido adelante, con las columnas que mejor llenan la zona libre,
 * y el otro detrás; el enfoque encuadra el elegido.
 */
export function disponerCanchas(tipos: TipoDelMapa[], elegido: TipoDeCancha, aspectoDeLaZona: number): { canchas: CanchaEnElTablero[]; enfoque: Enfoque } {
  const ordenados = [...tipos].sort((a, b) => Number(b.tipo === elegido) - Number(a.tipo === elegido));
  const canchas: CanchaEnElTablero[] = [];
  let hastaZ = 0;
  let enfoque: Enfoque | undefined;
  for (const tipo of ordenados) {
    const dispuesto = bloque(tipo, hastaZ, columnasQueMejorCaben(tipo.tipo, tipo.canchas.length, aspectoDeLaZona));
    canchas.push(...dispuesto.canchas);
    enfoque ??= dispuesto.enfoque;
    hastaZ = dispuesto.enfoque.minZ - ENTRE_TAMANOS;
  }
  return { canchas, enfoque: enfoque ?? { minX: 0, maxX: 0, minZ: 0, maxZ: 0 } };
}

/** La luz de la escena a esa hora: de día, al atardecer (el turno que llega a la noche) o de noche. */
export type Momento = "DIA" | "ATARDECER" | "NOCHE";

export function momentoDeLaHora(hora: Pick<HoraDelTipo, "hasta" | "franja"> | undefined, inicioDeLaNoche: string | undefined): Momento {
  if (!hora || (hora.franja === "DIA" && hora.hasta !== inicioDeLaNoche)) return "DIA";
  return hora.franja === "NOCHE" ? "NOCHE" : "ATARDECER";
}

/** El estado de cada cancha a la hora elegida: las del otro tamaño solo se ven, sin estado. */
export function estadosALaHora(tipos: TipoDelMapa[], elegido: TipoDeCancha, desde: string | undefined): Map<number, EstadoEnElPlano> {
  const estados = new Map<number, EstadoEnElPlano>();
  for (const tipo of tipos) {
    const aLaHora = tipo.tipo === elegido && desde ? canchasALaHora(tipo, desde) : [];
    for (const cancha of tipo.canchas) {
      const estado = aLaHora.find((c) => c.cancha.id === cancha.id)?.estado;
      estados.set(cancha.id, tipo.tipo !== elegido ? "OTRO_TIPO" : (estado ?? "SIN_HORA"));
    }
  }
  return estados;
}

const ORDEN_DE_LA_LEYENDA: EstadoDelTurno[] = ["DISPONIBLE", "PENDIENTE", "OCUPADO", "MANTENIMIENTO", "SIN_LUZ", "YA_EMPEZO"];

/** Cuántas canchas hay en cada estado; solo los que aparecen, para que la leyenda no hable de lo que no hay. */
export function conteoDeEstados(estados: EstadoEnElPlano[]): { estado: EstadoDelTurno; cantidad: number }[] {
  return ORDEN_DE_LA_LEYENDA.map((estado) => ({ estado, cantidad: estados.filter((e) => e === estado).length })).filter(({ cantidad }) => cantidad > 0);
}

/** La hora anterior o siguiente del tamaño elegido; en los extremos, ninguna. */
export function horaVecina(horas: HoraDelTipo[], desde: string, paso: 1 | -1): string | undefined {
  const indice = horas.findIndex((h) => h.desde === desde);
  return indice === -1 ? undefined : horas[indice + paso]?.desde;
}

const MARCAS_DE_LA_LINEA = 8;

/** Qué horas de la línea llevan su número debajo: como mucho ocho, repartidas, y siempre la primera y la última. */
export function marcasDeLaLinea(cantidad: number): number[] {
  if (cantidad <= MARCAS_DE_LA_LINEA) return Array.from({ length: cantidad }, (_, i) => i);
  const salto = (cantidad - 1) / (MARCAS_DE_LA_LINEA - 1);
  return Array.from({ length: MARCAS_DE_LA_LINEA }, (_, i) => Math.round(i * salto));
}

/** El día anterior o el siguiente que se puede consultar: desde hoy hasta el último día con turnos. */
export function diaVecino({ fecha, hoy, ultimaFecha }: Pick<MapaDelDia, "fecha" | "hoy" | "ultimaFecha">, paso: 1 | -1): string | undefined {
  const vecino = sumarDias(fecha, paso);
  return vecino < hoy || vecino > ultimaFecha ? undefined : vecino;
}

/** La próxima hora, después de la que se ve, en que la cancha de esa posición del tipo queda libre. */
export function proximaHoraLibre(horas: HoraDelTipo[], posicion: number, desde: string): HoraDelTipo | undefined {
  const indice = horas.findIndex((h) => h.desde === desde);
  return horas.slice(indice + 1).find((h) => h.estados[posicion] === "DISPONIBLE");
}
