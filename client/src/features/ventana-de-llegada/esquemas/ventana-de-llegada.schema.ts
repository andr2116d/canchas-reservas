import { z } from "zod";
import { campoCon, type Regla } from "@/compartido/formulario/reglas-de-datos-personales";

export const MAXIMO_DE_MINUTOS = 120;

const reglaDeLosMinutos: Regla = (valor) => {
  const limpio = valor.trim();
  if (limpio === "") return "Ingresa los minutos.";
  if (!/^\d{1,3}$/.test(limpio) || Number(limpio) > MAXIMO_DE_MINUTOS) return `Usa de 0 a ${MAXIMO_DE_MINUTOS} minutos.`;
};

export const esquemaDeVentana = z.object({ minutosAntes: campoCon(reglaDeLosMinutos), minutosDespues: campoCon(reglaDeLosMinutos) });

export type DatosDeVentana = z.infer<typeof esquemaDeVentana>;
