import type { Metadata } from "next";
import { Suspense } from "react";
import { dominioCorporativo } from "@/compartido/formulario/dominio-corporativo";
import { RedirigirSiHaySesion } from "@/compartido/sesion/redirigir-si-hay-sesion";
import { RegistroDeJugador } from "@/features/registro/componentes/registro-de-jugador";

export const metadata: Metadata = { title: "Crea tu cuenta · La Previa" };

// Quien ya tiene sesión va a su panel o al turno que eligió: no crea otra cuenta encima.
export default function PaginaRegistro({ searchParams }: PageProps<"/registro">) {
  return (
    <>
      <Suspense fallback={null}>
        <RedirigirSiHaySesion parametros={searchParams} />
      </Suspense>
      <RegistroDeJugador dominioCorporativo={dominioCorporativo()} />
    </>
  );
}
