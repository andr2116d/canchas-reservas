import {
  AdditiveBlending,
  BoxGeometry,
  Color,
  CylinderGeometry,
  InstancedMesh,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  type Scene,
} from "three";
import type { CanchaEnElTablero, EstadoEnElPlano } from "../../utilidades/plano-del-local";
import { franjasDelTerreno, haloDeReflector, lineasDeLaCancha, rayasDeMantenimiento } from "./texturas-del-plano";

export type CanchaEnLaEscena = CanchaEnElTablero & { estado: EstadoEnElPlano };

const ALTO_DE_LA_LOSA = 0.12;
const ELEVACION_LIBRE = 0.1;
const ALTO_DEL_POSTE = 1.1;

/** El color de cada losa según su estado: las libres brillan, las demás se apagan. */
const COLOR: Record<EstadoEnElPlano, string> = {
  DISPONIBLE: "#33a06d",
  PENDIENTE: "#7c7534",
  OCUPADO: "#163f32",
  MANTENIMIENTO: "#2a2f2c",
  SIN_LUZ: "#1a2420",
  YA_EMPEZO: "#1a2420",
  SIN_HORA: "#25684e",
  OTRO_TIPO: "#1b4135",
};

/** Con qué fuerza se ven las líneas de tiza en cada estado. */
const TIZA: Partial<Record<EstadoEnElPlano, number>> = { DISPONIBLE: 1, SIN_HORA: 0.75, PENDIENTE: 0.6 };

const plano = () => new PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

function instancias(geometria: BoxGeometry | PlaneGeometry | CylinderGeometry, material: Material, capacidad: number): InstancedMesh {
  const malla = new InstancedMesh(geometria, material, Math.max(capacidad, 1));
  malla.count = 0;
  return malla;
}

/** Todas las piezas de la escena; cada una es una sola malla de instancias: un dibujo por pieza. */
export function crearPiezas(escena: Scene, capacidad: number) {
  const franjas = franjasDelTerreno();
  franjas.repeat.set(12, 1);
  const terreno = new Mesh(plano(), new MeshLambertMaterial({ map: franjas }));
  terreno.position.set(0, -0.01, -6);
  terreno.scale.set(70, 1, 50);
  const piezas = {
    terreno,
    losas: instancias(new BoxGeometry(1, ALTO_DE_LA_LOSA, 1), new MeshLambertMaterial(), capacidad),
    lineas: instancias(plano(), new MeshBasicMaterial({ map: lineasDeLaCancha(), transparent: true, depthWrite: false }), capacidad),
    bordes: instancias(plano(), new MeshBasicMaterial({ color: "#dceb7b" }), capacidad),
    rayas: instancias(plano(), new MeshBasicMaterial({ map: rayasDeMantenimiento() }), capacidad),
    halos: instancias(plano(), new MeshBasicMaterial({ map: haloDeReflector(), transparent: true, depthWrite: false, blending: AdditiveBlending }), capacidad),
    postes: instancias(new CylinderGeometry(0.035, 0.045, ALTO_DEL_POSTE, 6), new MeshLambertMaterial({ color: "#c9d3cd" }), capacidad * 4),
  };
  escena.add(...Object.values(piezas));
  return piezas;
}

export type Piezas = ReturnType<typeof crearPiezas>;

const molde = new Object3D();
function colocar(malla: InstancedMesh, indice: number, [x, y, z]: [number, number, number], [sx, sy, sz]: [number, number, number]) {
  molde.position.set(x, y, z);
  molde.scale.set(sx, sy, sz);
  molde.updateMatrix();
  malla.setMatrixAt(indice, molde.matrix);
}

/** Lo alto de la cara de arriba de una losa: las libres se levantan, y más la que se señala. */
export const altoDeLaLosa = (cancha: CanchaEnLaEscena, resaltada?: number) =>
  ALTO_DE_LA_LOSA + (cancha.estado === "DISPONIBLE" ? ELEVACION_LIBRE : 0) + (cancha.id === resaltada ? ELEVACION_LIBRE : 0);

/** Las losas con su color y sus líneas de tiza; el borde de capitán solo bajo las libres. */
export function colocarCanchas(piezas: Piezas, canchas: CanchaEnLaEscena[], resaltada?: number) {
  const { losas, lineas, bordes } = piezas;
  let conBorde = 0;
  canchas.forEach((cancha, i) => {
    const arriba = altoDeLaLosa(cancha, resaltada);
    colocar(losas, i, [cancha.x, arriba - ALTO_DE_LA_LOSA / 2, cancha.z], [cancha.largo, ALTO_DE_LA_LOSA, cancha.ancho]);
    losas.setColorAt(i, new Color(COLOR[cancha.estado]));
    colocar(lineas, i, [cancha.x, arriba + 0.002, cancha.z], [cancha.largo * 0.94, 1, cancha.ancho * 0.9]);
    lineas.setColorAt(i, new Color().setScalar(TIZA[cancha.estado] ?? 0.22));
    if (cancha.estado === "DISPONIBLE") colocar(bordes, conBorde++, [cancha.x, 0.004, cancha.z], [cancha.largo + (cancha.id === resaltada ? 0.3 : 0.18), 1, cancha.ancho + (cancha.id === resaltada ? 0.3 : 0.18)]);
  });
  losas.count = lineas.count = canchas.length;
  bordes.count = conBorde;
  for (const malla of [losas, lineas, bordes]) {
    malla.instanceMatrix.needsUpdate = true;
    if (malla.instanceColor) malla.instanceColor.needsUpdate = true;
  }
}

/** Las rayas de obra sobre las canchas en mantenimiento. */
export function colocarRayas(piezas: Piezas, canchas: CanchaEnLaEscena[]) {
  const enObra = canchas.filter((c) => c.estado === "MANTENIMIENTO");
  enObra.forEach((cancha, i) => colocar(piezas.rayas, i, [cancha.x, ALTO_DE_LA_LOSA + 0.003, cancha.z], [cancha.largo * 0.94, 1, cancha.ancho * 0.9]));
  piezas.rayas.count = enObra.length;
  piezas.rayas.instanceMatrix.needsUpdate = true;
}

/** De noche, los postes de las canchas con luz del tamaño elegido y el halo de sus reflectores; de día, nada. */
export function colocarReflectores(piezas: Piezas, canchas: CanchaEnLaEscena[], noche: boolean) {
  const conLuz = noche ? canchas.filter((c) => c.tieneIluminacion && c.estado !== "OTRO_TIPO") : [];
  let poste = 0;
  conLuz.forEach((cancha) => {
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const)
      colocar(piezas.postes, poste++, [cancha.x + (dx * (cancha.largo + 0.3)) / 2, ALTO_DEL_POSTE / 2, cancha.z + (dz * (cancha.ancho + 0.3)) / 2], [1, 1, 1]);
  });
  const encendidas = conLuz.filter((c) => c.estado !== "SIN_LUZ");
  encendidas.forEach((cancha, i) => colocar(piezas.halos, i, [cancha.x, 0.35, cancha.z], [cancha.largo * 1.5, 1, cancha.ancho * 1.7]));
  piezas.postes.count = poste;
  piezas.halos.count = encendidas.length;
  piezas.postes.instanceMatrix.needsUpdate = piezas.halos.instanceMatrix.needsUpdate = true;
}

/** El terreno del local: un césped grande bajo todas las canchas, más oscuro de noche. */
export function pintarTerreno(piezas: Piezas, noche: boolean) {
  (piezas.terreno.material as MeshLambertMaterial).color.set(noche ? "#0d2e24" : "#1e4d3c");
}
