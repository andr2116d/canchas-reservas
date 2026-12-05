import { Color, DirectionalLight, Fog, HemisphereLight, type Scene, Vector3 } from "three";
import type { Momento } from "../../utilidades/plano-del-local";

/** Todo lo que cambia con la hora: el cielo, el sol, la neblina del fondo y la fuerza de los reflectores. */
export interface Luz {
  cielo: Color;
  suelo: Color;
  fuerzaDelCielo: number;
  sol: Color;
  fuerzaDelSol: number;
  desdeDondeDaElSol: Vector3;
  /** Del color del fondo de la sección: el tamaño que no se eligió se apaga detrás. */
  neblina: Color;
  zocalo: Color;
  /** De 0 (apagados) a 1 (de noche). */
  reflectores: number;
}

function luz(valores: { cielo: [string, string, number]; sol: [string, number, [number, number, number]]; neblina: string; zocalo: string; reflectores: number }): Luz {
  const [cielo, suelo, fuerzaDelCielo] = valores.cielo;
  const [sol, fuerzaDelSol, [x, y, z]] = valores.sol;
  return {
    cielo: new Color(cielo),
    suelo: new Color(suelo),
    fuerzaDelCielo,
    sol: new Color(sol),
    fuerzaDelSol,
    desdeDondeDaElSol: new Vector3(x, y, z),
    neblina: new Color(valores.neblina),
    zocalo: new Color(valores.zocalo),
    reflectores: valores.reflectores,
  };
}

/** La luz de cada momento; el sol del atardecer viene bajo y de costado, y de noche casi no hay. */
export const LUZ: Record<Momento, Luz> = {
  DIA: luz({ cielo: ["#ffffff", "#2f5a44", 1.25], sol: ["#fff1d6", 1.7, [-6, 11, 7]], neblina: "#1b5240", zocalo: "#1b4334", reflectores: 0 }),
  ATARDECER: luz({ cielo: ["#ffd0a8", "#24343c", 0.85], sol: ["#ff9b5c", 1.9, [-12, 4.5, 3]], neblina: "#3a4549", zocalo: "#1a3a31", reflectores: 0.45 }),
  NOCHE: luz({ cielo: ["#a8c8d0", "#0a140f", 0.95], sol: ["#a9bcff", 0.18, [6, 10, 4]], neblina: "#071810", zocalo: "#10261f", reflectores: 1 }),
};

/** La luz a medio camino entre dos momentos, para que el cambio de hora se vea como pasa el día. */
export function mezclarLuz(desde: Luz, hasta: Luz, avance: number): Luz {
  const mezcla = (a: number, b: number) => a + (b - a) * avance;
  return {
    cielo: desde.cielo.clone().lerp(hasta.cielo, avance),
    suelo: desde.suelo.clone().lerp(hasta.suelo, avance),
    fuerzaDelCielo: mezcla(desde.fuerzaDelCielo, hasta.fuerzaDelCielo),
    sol: desde.sol.clone().lerp(hasta.sol, avance),
    fuerzaDelSol: mezcla(desde.fuerzaDelSol, hasta.fuerzaDelSol),
    desdeDondeDaElSol: desde.desdeDondeDaElSol.clone().lerp(hasta.desdeDondeDaElSol, avance),
    neblina: desde.neblina.clone().lerp(hasta.neblina, avance),
    zocalo: desde.zocalo.clone().lerp(hasta.zocalo, avance),
    reflectores: mezcla(desde.reflectores, hasta.reflectores),
  };
}

/** Pone en la escena un cielo, un sol y la neblina; devuelve cómo aplicarles una luz. */
export function iluminar(escena: Scene) {
  const cielo = new HemisphereLight();
  const sol = new DirectionalLight();
  const neblina = new Fog("#000000", 1, 2);
  escena.add(cielo, sol);
  escena.fog = neblina;
  return {
    neblina,
    aplicar(nueva: Luz) {
      cielo.color.copy(nueva.cielo);
      cielo.groundColor.copy(nueva.suelo);
      cielo.intensity = nueva.fuerzaDelCielo;
      sol.color.copy(nueva.sol);
      sol.intensity = nueva.fuerzaDelSol;
      sol.position.copy(nueva.desdeDondeDaElSol);
      neblina.color.copy(nueva.neblina);
    },
  };
}
