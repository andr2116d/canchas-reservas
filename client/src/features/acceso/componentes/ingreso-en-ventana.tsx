import type { ReactNode } from "react";
import { EnlaceConElTurno } from "@/compartido/sesion/enlace-con-el-turno";
import { EnlaceSinCuenta } from "@/compartido/sesion/enlace-sin-cuenta";
import { LateralDeLaVentana } from "@/compartido/ui/lateral-de-la-ventana";
import foto from "../../../../public/imagenes/futbol-de-barrio.webp";
import { FormularioDeAcceso } from "./formulario-de-acceso";

const ENLACE = "inline-flex min-h-11 items-center rounded-sm font-bold text-botella underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-botella";

/** Iniciar sesión dentro de una ventana sobre la página, con `lateral` (el turno elegido) al costado. */
export function IngresoEnVentana({ lateral }: { lateral: ReactNode }) {
  return (
    <div className="ventana-en-dos">
      <LateralDeLaVentana foto={foto}>{lateral}</LateralDeLaVentana>
      <div className="ventana-en-dos__principal md:flex md:flex-col">
        <div className="w-full md:m-auto md:max-w-md">
          <h1 className="mb-6 font-titular text-4xl leading-none font-black text-tinta sm:text-5xl">Inicia sesión</h1>
          {/* La ventana es solo del flujo de reservar: el personal no reserva. */}
          <FormularioDeAcceso soloJugador />
          <p className="mt-4 text-sm text-grava">
            ¿Primera vez en La Previa? <EnlaceConElTurno href="/registro" className={ENLACE}>Crea tu cuenta de jugador</EnlaceConElTurno>
          </p>
          <EnlaceSinCuenta />
        </div>
      </div>
    </div>
  );
}
