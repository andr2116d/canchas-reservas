import type { TipoDeCancha } from "@/compartido/canchas/tipo-de-cancha";
import type { EstadoDelTurno, TipoDelMapa } from "../servicios/disponibilidad";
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
  FUTBOL_5: { largo: 2.6, ancho: 1.6 },
  FUTBOL_7: { largo: 3.6, ancho: 2.2 },
};
const SEPARACION = 0.5;
const ENTRE_TAMANOS = 1.8;

/** Filas anchas: el tablero se ve más ancho que alto, con 4 canchas o con 50. */
const columnasPara = (cantidad: number, maximas: number) => Math.max(1, Math.min(maximas, cantidad, Math.ceil(Math.sqrt(cantidad * 3))));

/** Las canchas de un tamaño en filas, con la primera fila al fondo para leerse como un texto; termina en `hastaZ`. */
function bloque(tipo: TipoDelMapa, hastaZ: number, maximas: number): { canchas: CanchaEnElTablero[]; enfoque: Enfoque } {
  const { largo, ancho } = MEDIDAS[tipo.tipo];
  const columnas = columnasPara(tipo.canchas.length, maximas);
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

/** Dónde va cada cancha: el tamaño elegido adelante, el otro detrás; el enfoque encuadra el elegido. */
export function disponerCanchas(tipos: TipoDelMapa[], elegido: TipoDeCancha, columnasMaximas: number): { canchas: CanchaEnElTablero[]; enfoque: Enfoque } {
  const ordenados = [...tipos].sort((a, b) => Number(b.tipo === elegido) - Number(a.tipo === elegido));
  const canchas: CanchaEnElTablero[] = [];
  let hastaZ = 0;
  let enfoque: Enfoque | undefined;
  for (const tipo of ordenados) {
    const dispuesto = bloque(tipo, hastaZ, columnasMaximas);
    canchas.push(...dispuesto.canchas);
    enfoque ??= dispuesto.enfoque;
    hastaZ = dispuesto.enfoque.minZ - ENTRE_TAMANOS;
  }
  return { canchas, enfoque: enfoque ?? { minX: 0, maxX: 0, minZ: 0, maxZ: 0 } };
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
