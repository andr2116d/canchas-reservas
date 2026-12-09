import { BoxGeometry, Color, InstancedMesh, type Material, MeshBasicMaterial, MeshLambertMaterial, Object3D, PlaneGeometry, type BufferGeometry, type Scene } from "three";
import type { CanchaEnElTablero, EstadoEnElPlano } from "../../utilidades/plano-del-local";
import { cespedCortado, lineasDeLaCancha, rayasDeMantenimiento, sombraDeContacto } from "./texturas-del-plano";

export type CanchaEnLaEscena = CanchaEnElTablero & { estado: EstadoEnElPlano };

const ALTO_DE_LA_LOSA = 0.16;
const ALZADA = 0.2;
const ALTO_DE_LA_MALLA = 0.16;

/** El color del césped según el estado: las libres en verde vivo, las demás apagadas. */
const COLOR: Record<EstadoEnElPlano, string> = {
  DISPONIBLE: "#3aa36f",
  PENDIENTE: "#9a8f3c",
  OCUPADO: "#1f4d3c",
  MANTENIMIENTO: "#2a2f2c",
  SIN_LUZ: "#1a2622",
  YA_EMPEZO: "#1a2622",
  SIN_HORA: "#2f7a59",
  OTRO_TIPO: "#2f5f4d",
};

/** Con qué fuerza se ven las líneas de tiza en cada estado. */
// Los cantos de la elegida y de la señalada van del color del brazalete de capitán.
const CANTO_LEVANTADO = new Color("#dceb7b").multiplyScalar(0.85);

const TIZA: Partial<Record<EstadoEnElPlano, number>> = { DISPONIBLE: 1, SIN_HORA: 0.8, PENDIENTE: 0.6, OTRO_TIPO: 0.45 };

export const planoEnElSuelo = () => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

/** Una sola malla de instancias por pieza: un dibujo por pieza, haya 4 canchas o 50. */
export function instancias(escena: Scene, geometria: BufferGeometry, material: Material, capacidad: number): InstancedMesh {
  const malla = new InstancedMesh(geometria, material, Math.max(capacidad, 1));
  malla.count = 0;
  escena.add(malla);
  return malla;
}

const transparente = { transparent: true, depthWrite: false };

/** Las piezas de las canchas: losa, césped, tiza, sombra, malla, arcos y las rayas de obra. */
export function crearCanchas(escena: Scene, capacidad: number) {
  return {
    losas: instancias(escena, new BoxGeometry(1, ALTO_DE_LA_LOSA, 1), new MeshLambertMaterial(), capacidad),
    cespedes: instancias(escena, planoEnElSuelo(), new MeshLambertMaterial({ map: cespedCortado() }), capacidad),
    tiza: instancias(escena, planoEnElSuelo(), new MeshBasicMaterial({ map: lineasDeLaCancha(), ...transparente }), capacidad),
    sombras: instancias(escena, planoEnElSuelo(), new MeshBasicMaterial({ map: sombraDeContacto(), opacity: 0.6, ...transparente }), capacidad),
    mallas: instancias(escena, new BoxGeometry(1, 1, 1), new MeshLambertMaterial({ color: "#0b241c", opacity: 0.38, transparent: true }), capacidad * 4),
    arcos: instancias(escena, new BoxGeometry(1, 1, 1), new MeshLambertMaterial({ color: "#f6f7f2" }), capacidad * 2),
    rayas: instancias(escena, planoEnElSuelo(), new MeshBasicMaterial({ map: rayasDeMantenimiento() }), capacidad),
  };
}

export type PiezasDeLasCanchas = ReturnType<typeof crearCanchas>;

const molde = new Object3D();
export function colocar(malla: InstancedMesh, indice: number, [x, y, z]: [number, number, number], [sx, sy, sz]: [number, number, number]) {
  molde.position.set(x, y, z);
  molde.rotation.set(0, 0, 0);
  molde.scale.set(sx, sy, sz);
  molde.updateMatrix();
  malla.setMatrixAt(indice, molde.matrix);
}

/** Lo alto de la cara de arriba de una cancha: la elegida y la que se señala se levantan. */
export const altoDeLaCancha = (cancha: CanchaEnLaEscena, levantadas: ReadonlySet<number>) => ALTO_DE_LA_LOSA + (levantadas.has(cancha.id) ? ALZADA : 0);

/** La malla alrededor de la cancha y un arco en cada punta. */
function cercar(piezas: PiezasDeLasCanchas, cancha: CanchaEnLaEscena, arriba: number, indice: number) {
  const { x, z, largo, ancho } = cancha;
  const lados: [number, number, number, number][] = [[0, -1, largo, 0.02], [0, 1, largo, 0.02], [-1, 0, 0.02, ancho], [1, 0, 0.02, ancho]];
  lados.forEach(([dx, dz, sx, sz], lado) => colocar(piezas.mallas, indice * 4 + lado, [x + (dx * largo) / 2, arriba + ALTO_DE_LA_MALLA / 2, z + (dz * ancho) / 2], [sx, ALTO_DE_LA_MALLA, sz]));
  [-1, 1].forEach((punta, i) => colocar(piezas.arcos, indice * 2 + i, [x + punta * (largo / 2 - 0.05), arriba + 0.05, z], [0.06, 0.1, ancho * 0.22]));
}

function avisarCambios(...mallas: InstancedMesh[]) {
  for (const malla of mallas) {
    malla.instanceMatrix.needsUpdate = true;
    if (malla.instanceColor) malla.instanceColor.needsUpdate = true;
  }
}

/** Cada cancha con el color de su estado; la elegida y la señalada, levantadas y con los cantos de capitán. */
export function colocarCanchas(piezas: PiezasDeLasCanchas, canchas: CanchaEnLaEscena[], levantadas: ReadonlySet<number>) {
  let rayas = 0;
  canchas.forEach((cancha, i) => {
    const { x, z, largo, ancho } = cancha;
    const arriba = altoDeLaCancha(cancha, levantadas);
    const color = new Color(COLOR[cancha.estado]);
    colocar(piezas.losas, i, [x, arriba - ALTO_DE_LA_LOSA / 2, z], [largo, ALTO_DE_LA_LOSA, ancho]);
    piezas.losas.setColorAt(i, levantadas.has(cancha.id) ? CANTO_LEVANTADO : color.clone().multiplyScalar(0.55));
    colocar(piezas.cespedes, i, [x, arriba + 0.001, z], [largo, 1, ancho]);
    piezas.cespedes.setColorAt(i, color);
    colocar(piezas.tiza, i, [x, arriba + 0.002, z], [largo * 0.97, 1, ancho * 0.95]);
    piezas.tiza.setColorAt(i, new Color().setScalar(TIZA[cancha.estado] ?? 0.3));
    const alzada = arriba - ALTO_DE_LA_LOSA;
    colocar(piezas.sombras, i, [x + 0.12, 0.002, z + 0.16], [largo * 1.12 + alzada, 1, ancho * 1.25 + alzada]);
    cercar(piezas, cancha, arriba, i);
    if (cancha.estado === "MANTENIMIENTO") colocar(piezas.rayas, rayas++, [x, arriba + 0.0015, z], [largo, 1, ancho]);
  });
  piezas.losas.count = piezas.cespedes.count = piezas.tiza.count = piezas.sombras.count = canchas.length;
  piezas.mallas.count = canchas.length * 4;
  piezas.arcos.count = canchas.length * 2;
  piezas.rayas.count = rayas;
  avisarCambios(...Object.values(piezas));
}
