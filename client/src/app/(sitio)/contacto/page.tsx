import type { Metadata } from "next";
import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { CabeceraDePagina } from "@/compartido/sitio/cabecera-de-pagina";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { PaginaDeContacto } from "@/features/portada/componentes/pagina-de-contacto";

export const metadata: Metadata = { title: "Contacto · La Previa" };

async function ContactoCargado() {
  return <PaginaDeContacto club={await consultarElClub()} />;
}

/** Dónde está el local, cómo comunicarse y cuándo atiende. */
export default function PaginaDeContactoDelClub() {
  return (
    <>
      <CabeceraDePagina titulo="Contacto" bajada="Dónde estamos, cómo llamarnos, a quién acudir según el caso y quién presta el servicio." />
      <div className="envoltura-del-sitio -mt-16 pb-16">
        <Suspense fallback={<CargaDeContenido texto="Cargando contacto…" />}>
          <ContactoCargado />
        </Suspense>
      </div>
    </>
  );
}
