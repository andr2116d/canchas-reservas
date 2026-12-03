"use client";

import Link from "next/link";
import { CamposHastaActivar } from "@/compartido/formulario/campos-hasta-activar";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { RUTA_DE_ACCESO } from "@/compartido/sesion/destino-de-sesion";
import { usePedirRecuperacion } from "../hooks/use-pedir-recuperacion";
import { BotonDeAcceso } from "./boton-de-acceso";
import { CampoDeAcceso } from "./campo-de-acceso";

const ENLACE = "inline-flex min-h-11 items-center rounded-sm font-bold text-botella underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-botella";

/** Pide el correo y confirma con el mismo mensaje exista o no la cuenta. */
export function FormularioDeRecuperacion() {
  const { enviar, enviando, error, respuesta } = usePedirRecuperacion();

  return (
    <div className="grid gap-5">
      {respuesta ? (
        <p role="status" className="rounded-lg bg-tiza px-4 py-3 text-sm font-semibold text-botella">
          {respuesta}
        </p>
      ) : (
        <form onSubmit={enviar}>
          <CamposHastaActivar className="grid gap-4 sm:gap-5">
            <p className="text-sm text-grava">Escribe el correo de tu cuenta y te enviaremos un enlace para cambiar tu contraseña.</p>
            <CampoDeAcceso id="correo" name="correo" etiqueta="Correo" type="email" autoComplete="username" maxLength={254} />
            <ErrorGeneral mensaje={error} />
            <BotonDeAcceso enviando={enviando} texto="Enviar enlace" textoAlEnviar="Enviando…" />
          </CamposHastaActivar>
        </form>
      )}
      <p className="text-sm text-grava">
        ¿Ya no usas ese correo? Acércate a recepción con tu documento: comprobamos que eres el titular y te damos una contraseña temporal, que cambiarás al entrar.
      </p>
      <p className="text-center text-sm">
        <Link href={RUTA_DE_ACCESO} className={ENLACE}>
          Volver a iniciar sesión
        </Link>
      </p>
    </div>
  );
}
