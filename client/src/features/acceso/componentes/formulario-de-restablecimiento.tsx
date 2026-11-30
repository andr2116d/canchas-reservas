"use client";

import Link from "next/link";
import { FormProvider } from "react-hook-form";
import { CampoDeTexto } from "@/compartido/formulario/campo-de-texto";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { IndicadorDeSeguridad } from "@/compartido/formulario/indicador-de-seguridad";
import { LARGOS } from "@/compartido/formulario/reglas-de-datos-personales";
import { RUTA_DE_ACCESO } from "@/compartido/sesion/destino-de-sesion";
import { BOTON_PRINCIPAL } from "@/compartido/ui/estilos";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { useRestablecerContrasena } from "../hooks/use-restablecer-contrasena";

const ENLACE = "inline-flex min-h-11 items-center rounded-sm font-bold text-botella underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-botella";

/** El enlace venció, ya se usó o lo reemplazó otro: no deja cambiar nada y ofrece pedir uno nuevo. */
function EnlaceQueNoSirve() {
  return (
    <div className="grid gap-4">
      <p role="alert" className="rounded-lg bg-error-fondo px-4 py-3 text-sm text-error">
        Este enlace ya no sirve. Pide uno nuevo.
      </p>
      <Link href="/recuperar-contrasena" className={`${BOTON_PRINCIPAL} text-center`}>
        Pedir un enlace nuevo
      </Link>
    </div>
  );
}

function ContrasenaCambiada() {
  return (
    <div className="grid gap-4">
      <p role="status" className="rounded-lg bg-tiza px-4 py-3 text-sm font-semibold text-botella">
        Cambiaste tu contraseña. Cerramos tus sesiones abiertas: entra con la nueva.
      </p>
      <Link href={RUTA_DE_ACCESO} className={`${BOTON_PRINCIPAL} text-center`}>
        Iniciar sesión
      </Link>
    </div>
  );
}

/** Pide la contraseña nueva con las mismas reglas y el mismo indicador que el registro. */
export function FormularioDeRestablecimiento() {
  const { estado, formulario, enviar, errorGeneral } = useRestablecerContrasena();
  const { isSubmitting } = formulario.formState;

  if (estado === "cargando") return null;
  if (estado === "invalido") return <EnlaceQueNoSirve />;
  if (estado === "cambiada") return <ContrasenaCambiada />;

  return (
    <FormProvider {...formulario}>
      <form noValidate onSubmit={enviar} className="flex flex-col gap-5">
        <CampoDeTexto
          nombre="contrasena"
          etiqueta="Contraseña nueva"
          type="password"
          autoComplete="new-password"
          ayuda="De 8 a 64 caracteres, con al menos un número."
          maxLength={LARGOS.contrasenaMaxima}
        />
        <IndicadorDeSeguridad />
        <CampoDeTexto nombre="confirmacion" etiqueta="Confirma la contraseña nueva" type="password" autoComplete="new-password" maxLength={LARGOS.contrasenaMaxima} />
        <ErrorGeneral mensaje={errorGeneral} />
        <button type="submit" disabled={isSubmitting} aria-busy={isSubmitting} className={BOTON_PRINCIPAL}>
          <TextoDeEnvio enviando={isSubmitting} texto="Cambiar contraseña" textoAlEnviar="Cambiando…" />
        </button>
        <p className="text-center text-sm">
          <Link href={RUTA_DE_ACCESO} className={ENLACE}>
            Volver a iniciar sesión
          </Link>
        </p>
      </form>
    </FormProvider>
  );
}
