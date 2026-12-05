import type { Metadata } from "next";
import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { CabeceraDePagina } from "@/compartido/sitio/cabecera-de-pagina";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { PaginaDePreguntas } from "@/features/portada/componentes/pagina-de-preguntas";

export const metadata: Metadata = { title: "Preguntas frecuentes · La Previa" };

async function PreguntasCargadas() {
  return <PaginaDePreguntas club={await consultarElClub()} />;
}

/** Cómo reservar y las respuestas a lo que se suele preguntar, con las reglas del local. */
export default function PaginaDeLasPreguntas() {
  return (
    <>
      <CabeceraDePagina titulo="Preguntas frecuentes" bajada="Cómo reservar y lo que se suele preguntar antes del partido." />
      <div className="envoltura-del-sitio -mt-16 pb-16">
        <Suspense fallback={<CargaDeContenido texto="Cargando preguntas…" />}>
          <PreguntasCargadas />
        </Suspense>
      </div>
    </>
  );
}
