import { z } from "zod";
import { camposDeDatosPersonales, validarDocumento } from "@/compartido/formulario/reglas-de-datos-personales";

const { nombres, apellidos, fechaNacimiento, tipoDocumento, numeroDocumento } = camposDeDatosPersonales("ajena");

/** Formato de lo que recepción copia del documento físico; si es el de la cuenta lo decide el server. */
export const esquemaDeValidacion = z
  .object({ nombres, apellidos, fechaNacimiento, tipoDocumento, numeroDocumento })
  .superRefine(validarDocumento("ajena"));

export type DatosDeValidacion = z.infer<typeof esquemaDeValidacion>;
