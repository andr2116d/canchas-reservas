import Link from "next/link";
import { Suspense } from "react";
import { MonogramaLaPrevia } from "@/compartido/ui/monograma-la-previa";
import { MenuYAccesoSegunLaSesion } from "./acceso-del-sitio";
import { MenuDelSitio } from "./menu-del-sitio";
import { SECCIONES_SIN_CUENTA } from "./rutas-del-sitio";

/** Barra de vidrio de la web: la marca, las secciones y el acceso o la cuenta de quien visita. */
export function BarraDelSitio() {
  return (
    <header className="barra-del-sitio">
      <div className="barra-del-sitio__vidrio">
        <Link href="/" className="flex items-center gap-2.5" aria-label="La Previa, inicio">
          <MonogramaLaPrevia className="h-9 w-auto" aria-hidden="true" />
          <span className="font-titular text-2xl leading-none font-black text-papel max-[339px]:hidden">La Previa</span>
        </Link>
        <Suspense
          fallback={
            <>
              <MenuDelSitio secciones={SECCIONES_SIN_CUENTA} />
              <span className="boton-del-sitio invisible">Ingresar</span>
            </>
          }
        >
          <MenuYAccesoSegunLaSesion />
        </Suspense>
      </div>
    </header>
  );
}
