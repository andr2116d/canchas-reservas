import { z } from "zod";
import { campoCon } from "@/compartido/formulario/reglas-de-datos-personales";

export const LARGO_DEL_MOTIVO = { minimo: 10, maximo: 300 } as const;

/** Por qué administración corrige una ausencia: de 10 a 300 caracteres, como exige el server. */
export const esquemaDeCorreccion = z.object({
  motivo: campoCon((motivo) => {
    const largo = motivo.trim().length;
    return largo < LARGO_DEL_MOTIVO.minimo || largo > LARGO_DEL_MOTIVO.maximo ? `Escribe un motivo de ${LARGO_DEL_MOTIVO.minimo} a ${LARGO_DEL_MOTIVO.maximo} caracteres.` : undefined;
  }),
});

export type DatosDeCorreccion = z.infer<typeof esquemaDeCorreccion>;
