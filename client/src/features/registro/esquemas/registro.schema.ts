import { z } from "zod";
import {
  camposDeDatosPersonales,
  campoCon,
  reglaDeContrasena,
  reglaDeCorreoDeJugador,
  reglaDeDorsal,
  validarDocumento,
} from "@/compartido/formulario/reglas-de-datos-personales";
import { VERSION_DE_LOS_DOCUMENTOS } from "@/compartido/legal/version-de-los-documentos";

/**
 * Formato de cada dato del registro, validado mientras la persona escribe. El correo del
 * dominio corporativo es del personal. El server vuelve a validar todo.
 */
export const esquemaDeRegistro = (dominioCorporativo: string) => z
  .object({
    ...camposDeDatosPersonales("propia"),
    correo: campoCon(reglaDeCorreoDeJugador(dominioCorporativo)),
    contrasena: campoCon(reglaDeContrasena),
    dorsal: campoCon(reglaDeDorsal),
    versionLegalAceptada: campoCon((version) =>
      version === VERSION_DE_LOS_DOCUMENTOS
        ? undefined
        : "Acepta los términos y la política de privacidad para crear tu cuenta.",
    ),
  })
  .superRefine(validarDocumento("propia"));

export type DatosRegistro = z.infer<ReturnType<typeof esquemaDeRegistro>>;
