import { z } from "zod";
import { campoCon, type Regla } from "@/compartido/formulario/reglas-de-datos-personales";

// Las mismas reglas que el server: un entero de 1 a 24, sin ceros a la izquierda.
const reglaDeLosTurnos: Regla = (valor) => {
  const limpio = valor.trim();
  if (limpio === "") return "Ingresa cuántos turnos seguidos.";
  if (!/^[1-9]\d?$/.test(limpio) || Number(limpio) > 24) return "Usa un número entero de turnos, de 1 a 24.";
};

export const esquemaDelTope = z.object({ turnos: campoCon(reglaDeLosTurnos) });

export type DatosDelTope = z.infer<typeof esquemaDelTope>;
