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

/** Lo que se suele preguntar, por temas, respondido con las reglas vigentes del local. */
export default function PaginaDeLasPreguntas() {
  return (
    <>
      <CabeceraDePagina titulo="Preguntas frecuentes" bajada="Reservar, pagar, cancelar, el día del partido y más, con las reglas que rigen hoy." />
      <div className="envoltura-del-sitio -mt-16 pb-16">
        <Suspense fallback={<CargaDeContenido texto="Cargando preguntas…" />}>
          <PreguntasCargadas />
        </Suspense>
      </div>
    </>
  );
}
