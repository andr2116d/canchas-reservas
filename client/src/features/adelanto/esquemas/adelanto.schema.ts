import { z } from "zod";
import { campoCon, type Regla } from "@/compartido/formulario/reglas-de-datos-personales";

const reglaDelPorcentaje: Regla = (valor) => {
  const limpio = valor.trim();
  if (limpio === "") return "Ingresa el porcentaje del adelanto.";
  const porcentaje = Number(limpio);
  if (!/^\d{1,3}$/.test(limpio) || porcentaje < 1 || porcentaje > 100) return "Usa un número entero de 1 a 100.";
};

export const esquemaDelAdelanto = z.object({ porcentaje: campoCon(reglaDelPorcentaje) });

export type DatosDelAdelanto = z.infer<typeof esquemaDelAdelanto>;
