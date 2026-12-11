"use client";

import { LARGOS } from "@/compartido/formulario/reglas-de-datos-personales";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { IndicadorDeSeguridad } from "@/compartido/formulario/indicador-de-seguridad";

// Los datos de la persona con los que la contraseña no debería parecerse.
const DATOS_PERSONALES = ["nombres", "apellidos", "correo", "numeroDocumento", "celular", "fechaNacimiento"] as const;

/** Contraseña nueva con un botón para mostrarla y un indicador de qué tan segura es. */
export function CampoContrasena() {
  return (
    <div className="flex flex-col gap-3">
      <CampoDeTexto
        nombre="contrasena"
        etiqueta="Contraseña"
        type="password"
        autoComplete="new-password"
        maxLength={LARGOS.contrasenaMaxima}
        ayuda="De 8 a 64 caracteres, con al menos un número."
      />
      <IndicadorDeSeguridad relacionados={DATOS_PERSONALES} />
    </div>
  );
}
