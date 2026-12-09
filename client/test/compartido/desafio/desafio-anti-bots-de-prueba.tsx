import { useEffect, useState } from "react";

/** Cuánto tarda el desafío simulado en resolverse; 0 lo resuelve al aparecer. */
export const desafioDePrueba = { tardaMs: 0 };

/**
 * El widget anti-bots corre en el navegador real; en las pruebas deja la solución en su campo
 * oculto, al aparecer o `desafioDePrueba.tardaMs` después. Se usa con `vi.mock`.
 */
export function DesafioAntiBots() {
  const [solucion, setSolucion] = useState(desafioDePrueba.tardaMs ? "" : "desafio-resuelto");
  useEffect(() => {
    if (!desafioDePrueba.tardaMs) return;
    const espera = setTimeout(() => setSolucion("desafio-resuelto"), desafioDePrueba.tardaMs);
    return () => clearTimeout(espera);
  }, []);
  return (
    <>
      <p>Verificación anti-bots</p>
      <input type="hidden" name="altcha" value={solucion} />
    </>
  );
}
