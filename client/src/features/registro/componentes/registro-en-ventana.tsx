"use client";

import { type ReactNode, useId, useState } from "react";
import { FormProvider } from "react-hook-form";
import { RUTA_DE_ACCESO } from "@/compartido/sesion/destino-de-sesion";
import { EnlaceConElTurno } from "@/compartido/sesion/enlace-con-el-turno";
import { LateralDeLaVentana } from "@/compartido/ui/lateral-de-la-ventana";
import foto from "../../../../public/imagenes/equipo.jpg";
import { useRegistrarJugador } from "../hooks/use-registrar-jugador";
import { FichaJugador } from "./ficha-jugador";
import { FormularioRegistro } from "./formulario-registro";

const ENLACE = "inline-flex min-h-11 items-center rounded-sm font-bold text-botella underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-botella";

/** La ficha queda a la vista al costado y se puede desplegar cuando el formulario va debajo. */
function VistaDeLaFicha() {
  const id = useId();
  const [abierta, setAbierta] = useState(false);
  return (
    <div className="ventana-en-dos__vista-ficha" data-abierta={abierta ? "" : undefined}>
      <button type="button" aria-expanded={abierta} aria-controls={id} onClick={() => setAbierta(!abierta)} className="ventana-en-dos__mostrar-ficha rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-capitan">
        {abierta ? "Ocultar mi ficha" : "Ver mi ficha"}
      </button>
      <div id={id} className="ventana-en-dos__ficha"><FichaJugador /></div>
    </div>
  );
}

/**
 * Crear la cuenta dentro de una ventana sobre la página: al costado, `lateral` (el turno elegido)
 * y la ficha que se llena mientras se escribe, con el dorsal grande.
 */
export function RegistroEnVentana({ lateral, dominioCorporativo }: { lateral: ReactNode; dominioCorporativo: string }) {
  const { formulario, enviarRegistro, errorGeneral, paso, continuar, atras } = useRegistrarJugador(dominioCorporativo);
  return (
    <FormProvider {...formulario}>
      <div className="ventana-en-dos">
        <LateralDeLaVentana foto={foto}>
          {lateral}
          <VistaDeLaFicha />
        </LateralDeLaVentana>
        <div className="ventana-en-dos__principal">
          <p className="flex flex-wrap items-center gap-x-2 text-sm text-grava">
            ¿Ya tienes cuenta? <EnlaceConElTurno href={RUTA_DE_ACCESO} replace className={ENLACE}>Inicia sesión</EnlaceConElTurno>
          </p>
          <h1 className="mb-3 font-titular text-3xl leading-none font-black text-balance text-tinta lg:text-4xl">Crea tu cuenta de jugador</h1>
          <FormularioRegistro paso={paso} alContinuar={(bloqueado) => void continuar(bloqueado)} alVolver={atras} alEnviarRegistro={enviarRegistro} errorGeneral={errorGeneral} />
        </div>
      </div>
    </FormProvider>
  );
}
