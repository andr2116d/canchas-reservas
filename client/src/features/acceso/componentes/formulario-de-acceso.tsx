"use client";

import Link from "next/link";
import { useFormularioDeAcceso } from "../hooks/use-formulario-de-acceso";
import { guardarCorreoRecordado } from "../servicios/correo-recordado";
import { BotonDeAcceso } from "./boton-de-acceso";
import { CampoDeAcceso } from "./campo-de-acceso";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { CamposHastaActivar } from "@/compartido/formulario/campos-hasta-activar";

/** Permite iniciar sesión con correo y contraseña; con `soloJugador`, solo a una cuenta de jugador. */
export function FormularioDeAcceso({ soloJugador = false }: { soloJugador?: boolean }) {
  const { enviar, campoCorreo, campoRecordar, enviando, error } = useFormularioDeAcceso(soloJugador);

  return (
    <form onSubmit={enviar}>
      <CamposHastaActivar className="grid gap-3 sm:gap-4">
        <CampoDeAcceso id="correo" name="correo" etiqueta="Correo" type="email" autoComplete="username" maxLength={254} ref={campoCorreo} />
        <div className="grid gap-1">
          <CampoDeAcceso id="contrasena" name="contrasena" etiqueta="Contraseña" type="password" autoComplete="current-password" maxLength={64} />
          <div className="min-h-10">
            <ErrorGeneral mensaje={error} compacto />
          </div>
        </div>
        <div>
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-3 text-sm font-bold">
            <input ref={campoRecordar} type="checkbox" name="recordar" aria-describedby="detalle-recordar" className="size-5 accent-botella" onChange={(evento) => {
              if (!evento.currentTarget.checked) guardarCorreoRecordado();
            }} />
            Recordarme
          </label>
          <p id="detalle-recordar" className="text-sm text-grava">Recuerda tu correo en este dispositivo.</p>
        </div>
        <BotonDeAcceso enviando={enviando} texto="Iniciar sesión" textoAlEnviar="Iniciando sesión…" />
        {/* Debajo del botón: arriba empujaba "Iniciar sesión" fuera de una pantalla de 320×568. */}
        <Link
          href="/recuperar-contrasena"
          className="inline-flex min-h-11 items-center justify-self-start rounded-sm text-sm font-bold text-botella underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-botella"
        >
          Olvidé mi contraseña
        </Link>
      </CamposHastaActivar>
    </form>
  );
}
