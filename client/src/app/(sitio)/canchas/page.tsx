import type { Metadata } from "next";
import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { CabeceraDePagina } from "@/compartido/sitio/cabecera-de-pagina";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { CatalogoDeCanchas } from "@/features/catalogo-de-canchas/componentes/catalogo-de-canchas";

export const metadata: Metadata = { title: "Nuestras canchas · La Previa" };

async function CanchasDelClub() {
  return <CatalogoDeCanchas club={await consultarElClub()} />;
}

/** Las canchas del local con su precio por turno; cada una lleva a reservarla. */
export default function PaginaDeLasCanchas() {
  return (
    <>
      <CabeceraDePagina titulo="Nuestras canchas" bajada="Precio de un turno completo por cancha, con IGV incluido. Elige una y luego el día y la hora." />
      <div className="envoltura-del-sitio -mt-16 pb-16">
        <Suspense fallback={<CargaDeContenido texto="Cargando canchas…" />}>
          <CanchasDelClub />
        </Suspense>
      </div>
    </>
  );
}
