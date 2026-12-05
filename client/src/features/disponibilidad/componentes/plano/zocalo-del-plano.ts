import { type Color, ExtrudeGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial, type Scene, Shape } from "three";
import type { Enfoque } from "../../utilidades/plano-del-local";
import { type CanchaEnLaEscena, planoEnElSuelo } from "./piezas-del-plano";
import { sombraDeContacto } from "./texturas-del-plano";

const MARGEN = 0.9;
const RADIO = 0.6;
const GROSOR = 0.38;

/** Un rectángulo con las esquinas redondeadas, del ancho y el fondo del local. */
function rectanguloRedondeado(ancho: number, fondo: number): Shape {
  const forma = new Shape();
  forma.moveTo(RADIO, 0);
  forma.lineTo(ancho - RADIO, 0);
  forma.quadraticCurveTo(ancho, 0, ancho, RADIO);
  forma.lineTo(ancho, fondo - RADIO);
  forma.quadraticCurveTo(ancho, fondo, ancho - RADIO, fondo);
  forma.lineTo(RADIO, fondo);
  forma.quadraticCurveTo(0, fondo, 0, fondo - RADIO);
  forma.lineTo(0, RADIO);
  forma.quadraticCurveTo(0, 0, RADIO, 0);
  return forma;
}

/** El zócalo de la maqueta bajo todo el local, su sombra en el suelo y el paseo entre los dos tamaños. */
export function crearZocalo(escena: Scene) {
  const base = new Mesh(undefined, new MeshLambertMaterial());
  const sombra = new Mesh(planoEnElSuelo(), new MeshBasicMaterial({ map: sombraDeContacto(), transparent: true, opacity: 0.55, depthWrite: false }));
  const paseo = new Mesh(planoEnElSuelo(), new MeshLambertMaterial({ color: "#8fa597" }));
  escena.add(base, sombra, paseo);
  let medida = "";
  return {
    /** Vuelve a armar el zócalo solo si cambió lo que ocupan las canchas. */
    ajustar(canchas: CanchaEnLaEscena[], enfoque: Enfoque) {
      const minX = Math.min(...canchas.map((c) => c.x - c.largo / 2)) - MARGEN;
      const maxX = Math.max(...canchas.map((c) => c.x + c.largo / 2)) + MARGEN;
      const minZ = Math.min(...canchas.map((c) => c.z - c.ancho / 2)) - MARGEN;
      const maxZ = Math.max(...canchas.map((c) => c.z + c.ancho / 2)) + MARGEN;
      const nueva = [minX, maxX, minZ, maxZ, enfoque.minZ].join();
      if (canchas.length === 0 || nueva === medida) return;
      medida = nueva;
      const [ancho, fondo] = [maxX - minX, maxZ - minZ];
      base.geometry.dispose();
      base.geometry = new ExtrudeGeometry(rectanguloRedondeado(ancho, fondo), { depth: GROSOR, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2 }).rotateX(Math.PI / 2);
      // El bisel sube la cara de arriba: se baja para que quede justo en el suelo de las canchas.
      base.position.set(minX, -0.05, minZ);
      sombra.position.set((minX + maxX) / 2, -GROSOR - 0.12, (minZ + maxZ) / 2 + 0.5);
      sombra.scale.set(ancho * 1.18, 1, fondo * 1.3);
      paseo.visible = enfoque.minZ - MARGEN > minZ;
      paseo.position.set(0, 0.003, enfoque.minZ - 0.7);
      paseo.scale.set(ancho - 1.2, 1, 0.4);
    },
    pintar(zocalo: Color, noche: boolean) {
      (base.material as MeshLambertMaterial).color.copy(zocalo);
      (paseo.material as MeshLambertMaterial).color.set(noche ? "#24302b" : "#8fa597");
    },
  };
}
