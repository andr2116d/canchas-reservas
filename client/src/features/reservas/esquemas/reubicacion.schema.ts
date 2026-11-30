import { z } from "zod";
import { campoCon } from "@/compartido/formulario/reglas-de-datos-personales";
import { LARGO_DEL_MOTIVO } from "./ausencia.schema";

export { LARGO_DEL_MOTIVO };

/** La cancha a la que pasa la reserva y por qué: el motivo de 10 a 300 caracteres, como exige el server. */
export const esquemaDeReubicacion = z.object({
  canchaId: campoCon((canchaId) => (canchaId ? undefined : "Elige la cancha a la que pasa la reserva.")),
  motivo: campoCon((motivo) => {
    const largo = motivo.trim().length;
    return largo < LARGO_DEL_MOTIVO.minimo || largo > LARGO_DEL_MOTIVO.maximo ? `Escribe un motivo de ${LARGO_DEL_MOTIVO.minimo} a ${LARGO_DEL_MOTIVO.maximo} caracteres.` : undefined;
  }),
});

export type DatosDeReubicacion = z.infer<typeof esquemaDeReubicacion>;
