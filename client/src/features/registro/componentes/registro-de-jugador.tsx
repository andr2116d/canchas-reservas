"use client";

import { FormProvider } from "react-hook-form";
import { RUTA_DE_ACCESO } from "@/compartido/sesion/destino-de-sesion";
import { EnlaceConElTurno } from "@/compartido/sesion/enlace-con-el-turno";
import { TransicionDeAcceso } from "@/compartido/ui/transicion-de-acceso";
import { useRegistrarJugador } from "../hooks/use-registrar-jugador";
import { FormularioRegistro } from "./formulario-registro";
import { PanelDeLaFicha } from "./panel-de-la-ficha";

/** Pantalla de registro: la ficha en vivo a un lado y el formulario al otro. */
export function RegistroDeJugador({ dominioCorporativo }: { dominioCorporativo: string }) {
  const { formulario, enviarRegistro, errorGeneral, paso, continuar, atras } = useRegistrarJugador(dominioCorporativo);

  return (
    <FormProvider {...formulario}>
      <div className="grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <PanelDeLaFicha />
        <TransicionDeAcceso parte="formulario">
          <main className="px-4 py-3 sm:px-8 sm:py-5 lg:flex lg:min-h-dvh lg:flex-col lg:justify-center lg:py-8">
            <div className="mx-auto w-full max-w-xl">
              <p className="mb-1 flex flex-wrap items-center gap-x-2 text-sm text-grava">
                ¿Ya tienes cuenta?
                <EnlaceConElTurno
                  href={RUTA_DE_ACCESO}
                  completo
                  className="inline-flex min-h-11 items-center rounded-sm font-bold text-botella underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-botella"
                >
                  Inicia sesión
                </EnlaceConElTurno>
              </p>
              <h1 className="mb-3 font-titular text-3xl leading-none font-black text-balance text-tinta sm:text-4xl lg:mb-5 lg:text-5xl">
                Crea tu cuenta de jugador
              </h1>
              <FormularioRegistro
                paso={paso}
                alContinuar={(bloqueado) => void continuar(bloqueado)}
                alVolver={atras}
                alEnviarRegistro={enviarRegistro}
                errorGeneral={errorGeneral}
              />
            </div>
          </main>
        </TransicionDeAcceso>
      </div>
    </FormProvider>
  );
}
