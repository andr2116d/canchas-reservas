import type { Metadata } from "next";
import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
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
      <header className="cabecera-de-cancha">
        <div className="envoltura-del-sitio flex flex-col gap-3 pt-28 pb-24">
          <h1 className="font-titular text-[clamp(3rem,8vw,5rem)] leading-[0.9] font-black text-balance text-papel">Nuestras canchas</h1>
          <p className="max-w-xl text-lg text-tiza/85">Precio de un turno completo por cancha, con IGV incluido. Elige una y luego el día y la hora.</p>
        </div>
      </header>
      <div className="envoltura-del-sitio -mt-16 pb-16">
        <Suspense fallback={<CargaDeContenido texto="Cargando canchas…" />}>
          <CanchasDelClub />
        </Suspense>
      </div>
    </>
  );
}
