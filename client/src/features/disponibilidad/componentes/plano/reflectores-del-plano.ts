import { AdditiveBlending, BoxGeometry, ConeGeometry, CylinderGeometry, DoubleSide, type Matrix4, MeshBasicMaterial, MeshLambertMaterial, Object3D, type Scene } from "three";
import type { Momento } from "../../utilidades/plano-del-local";
import { type CanchaEnLaEscena, colocar, instancias, planoEnElSuelo } from "./piezas-del-plano";
import { charcoDeLuz, hazDeLuz } from "./texturas-del-plano";

const ESQUINAS = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
const FUERZA_DEL_HAZ = 0.32;
const FUERZA_DEL_CHARCO = 0.6;

/** Postes, lámparas, haces y charcos de luz de las canchas con luz; la luz se suma, sin «bloom». */
export function crearReflectores(escena: Scene, capacidad: number) {
  const luz = { transparent: true, depthWrite: false, blending: AdditiveBlending };
  return {
    postes: instancias(escena, new CylinderGeometry(0.02, 0.028, 1, 6), new MeshLambertMaterial({ color: "#7d8a84" }), capacidad * 4),
    lamparas: instancias(escena, new BoxGeometry(0.14, 0.04, 0.07), new MeshBasicMaterial({ color: "#fff7d6" }), capacidad * 4),
    haces: instancias(escena, new ConeGeometry(0.55, 1.15, 18, 1, true).translate(0, -0.575, 0), new MeshBasicMaterial({ map: hazDeLuz(), side: DoubleSide, ...luz }), capacidad * 4),
    charcos: instancias(escena, planoEnElSuelo(), new MeshBasicMaterial({ map: charcoDeLuz(), ...luz }), capacidad),
  };
}

export type Reflectores = ReturnType<typeof crearReflectores>;

const molde = new Object3D();

/** Un poste en la esquina de la cancha con su lámpara; si es del tamaño elegido, devuelve dónde va su haz. */
function ponerPoste(reflectores: Reflectores, cancha: CanchaEnLaEscena, [dx, dz]: readonly [number, number], indice: number): Matrix4 | undefined {
  const alto = cancha.tipo === "FUTBOL_7" ? 1.05 : 0.9;
  const x = cancha.x + dx * (cancha.largo / 2 + 0.06);
  const z = cancha.z + dz * (cancha.ancho / 2 + 0.06);
  colocar(reflectores.postes, indice, [x, alto / 2, z], [1, alto, 1]);
  molde.position.set(x - dx * 0.05, alto, z - dz * 0.05);
  molde.scale.set(1, 1, 1);
  molde.rotation.set(0, Math.atan2(dx, dz), 0);
  molde.updateMatrix();
  reflectores.lamparas.setMatrixAt(indice, molde.matrix);
  if (cancha.estado === "OTRO_TIPO") return undefined;
  molde.lookAt(cancha.x - dx * cancha.largo * 0.12, 0, cancha.z - dz * cancha.ancho * 0.12);
  molde.rotateX(-Math.PI / 2);
  molde.updateMatrix();
  return molde.matrix;
}

/**
 * De día no hay reflectores. Al atardecer y de noche, las canchas con luz los tienen; los haces van
 * solo en el tamaño elegido, para no tapar el fondo. Una cancha sin luz a esa hora queda apagada.
 */
export function colocarReflectores(reflectores: Reflectores, canchas: CanchaEnLaEscena[], momento: Momento) {
  const encendidas = momento === "DIA" ? [] : canchas.filter((c) => c.tieneIluminacion && c.estado !== "SIN_LUZ");
  let postes = 0;
  let haces = 0;
  encendidas.forEach((cancha, i) => {
    for (const esquina of ESQUINAS) {
      const haz = ponerPoste(reflectores, cancha, esquina, postes++);
      if (haz) reflectores.haces.setMatrixAt(haces++, haz);
    }
    const escala = cancha.tipo === "FUTBOL_5" ? [1.5, 1.7] : [1.1, 1.2];
    colocar(reflectores.charcos, i, [cancha.x, 0.2, cancha.z], [cancha.largo * escala[0], 1, cancha.ancho * escala[1]]);
  });
  reflectores.postes.count = reflectores.lamparas.count = postes;
  reflectores.haces.count = haces;
  reflectores.charcos.count = encendidas.length;
  for (const malla of Object.values(reflectores)) malla.instanceMatrix.needsUpdate = true;
}

/** Qué tan encendidos se ven los haces y los charcos, de 0 a 1. */
export function encender(reflectores: Reflectores, fuerza: number) {
  (reflectores.haces.material as MeshBasicMaterial).opacity = fuerza * FUERZA_DEL_HAZ;
  (reflectores.charcos.material as MeshBasicMaterial).opacity = fuerza * FUERZA_DEL_CHARCO;
}
