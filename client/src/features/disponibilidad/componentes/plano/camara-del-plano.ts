import { MathUtils, type OrthographicCamera, Vector3 } from "three";
import type { Enfoque } from "../../utilidades/plano-del-local";

/** Un rectángulo en píxeles, medido desde la esquina de arriba a la izquierda del lienzo. */
export interface Zona {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/** Lo que ve la cámara ortográfica: sus bordes, en unidades de la escena vistas por ella. */
export interface Marco {
  izquierda: number;
  derecha: number;
  arriba: number;
  abajo: number;
}

const DISTANCIA = 60;
// Un poco girada: se ve el canto de cada cancha sin perder las filas derechas.
const GIRO = MathUtils.degToRad(-6);
const HOLGURA = 1.06;
// Lo que suben los nombres sobre la fila de atrás; la zona lo deja libre arriba.
const AIRE_PARA_LOS_NOMBRES = 40;

/** Pone la cámara de maqueta mirando al centro del local con la inclinación pedida. */
export function orientar(camara: OrthographicCamera, elevacion: number) {
  const direccion = new Vector3(Math.sin(GIRO) * Math.cos(elevacion), Math.sin(elevacion), Math.cos(GIRO) * Math.cos(elevacion));
  camara.position.copy(direccion.multiplyScalar(DISTANCIA));
  camara.lookAt(0, 0, 0);
  camara.updateMatrixWorld();
}

/** Las ocho esquinas del bloque elegido, con su alto, vistas desde la cámara. */
function esquinasVistas(camara: OrthographicCamera, enfoque: Enfoque) {
  const vistas: Vector3[] = [];
  for (const x of [enfoque.minX, enfoque.maxX])
    for (const z of [enfoque.minZ, enfoque.maxZ]) for (const y of [0, 0.5]) vistas.push(new Vector3(x, y, z).applyMatrix4(camara.matrixWorldInverse));
  const xs = vistas.map((v) => v.x);
  const ys = vistas.map((v) => v.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

/**
 * El marco que deja el bloque elegido dentro de la zona libre del lienzo, centrado a lo ancho y apoyado
 * en el pie: lo que sobra arriba lo ocupa el otro tamaño, que se apaga en la neblina.
 */
export function marcoPara(camara: OrthographicCamera, enfoque: Enfoque, lienzo: { ancho: number; alto: number }, zona: Zona): Marco {
  const bloque = esquinasVistas(camara, enfoque);
  const altoLibre = Math.max(zona.alto - AIRE_PARA_LOS_NOMBRES, 1);
  const unidadesPorPixel = Math.max((bloque.maxX - bloque.minX) / Math.max(zona.ancho, 1), (bloque.maxY - bloque.minY) / altoLibre) * HOLGURA;
  const izquierda = (bloque.minX + bloque.maxX) / 2 - (zona.x + zona.ancho / 2) * unidadesPorPixel;
  const sobra = (altoLibre - (bloque.maxY - bloque.minY) / unidadesPorPixel) / 2;
  const arriba = bloque.minY + (zona.y + zona.alto - Math.min(sobra, zona.alto * 0.04)) * unidadesPorPixel;
  return { izquierda, derecha: izquierda + lienzo.ancho * unidadesPorPixel, arriba, abajo: arriba - lienzo.alto * unidadesPorPixel };
}

/** Desde qué distancia de la cámara empieza la neblina: justo detrás del bloque elegido. */
export function nieblaPara(camara: OrthographicCamera, enfoque: Enfoque): { cerca: number; lejos: number } {
  const fondo = new Vector3(0, 0, enfoque.minZ - 0.3).applyMatrix4(camara.matrixWorldInverse);
  const cerca = -fondo.z;
  return { cerca, lejos: cerca + 2.5 };
}

/** Aplica un marco a la cámara. */
export function encuadrar(camara: OrthographicCamera, marco: Marco) {
  camara.left = marco.izquierda;
  camara.right = marco.derecha;
  camara.top = marco.arriba;
  camara.bottom = marco.abajo;
  camara.updateProjectionMatrix();
}
