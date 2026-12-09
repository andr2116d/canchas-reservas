import type { Metadata } from "next";
import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { CabeceraDePagina } from "@/compartido/sitio/cabecera-de-pagina";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { PaginaDePrecios } from "@/features/portada/componentes/pagina-de-precios";

export const metadata: Metadata = { title: "Precios · La Previa" };

async function PreciosCargados() {
  return <PaginaDePrecios club={await consultarElClub()} />;
}

/** Los precios del local, cuánto pone cada uno, qué pasa si se cancela y el material que se presta. */
export default function PaginaDeLosPrecios() {
  return (
    <>
      <CabeceraDePagina titulo="Precios" bajada="Turno completo por cancha, con IGV. Toca un precio y di cuántos juegan: te decimos cuánto pone cada uno." />
      <div className="envoltura-del-sitio -mt-16 pb-16">
        <Suspense fallback={<CargaDeContenido texto="Cargando precios…" />}>
          <PreciosCargados />
        </Suspense>
      </div>
    </>
  );
}
