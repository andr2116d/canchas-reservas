import Link from "next/link";
import { type CSSProperties, Suspense } from "react";
import { MonogramaLaPrevia } from "@/compartido/ui/monograma-la-previa";
import { MenuYAccesoSegunLaSesion } from "./acceso-del-sitio";
import { MenuDelSitio } from "./menu-del-sitio";
import { SECCIONES_SIN_CUENTA } from "./rutas-del-sitio";

/**
 * Barra de vidrio de la web: la marca, las secciones y el acceso o la cuenta de quien visita. En el
 * celular la marca queda suelta arriba y las secciones y el acceso son una barra de pestañas abajo.
 */
export function BarraDelSitio() {
  return (
    <header className="barra-del-sitio">
      <div className="barra-del-sitio__vidrio">
        <Link href="/" className="barra-del-sitio__marca" aria-label="La Previa, inicio">
          <MonogramaLaPrevia className="h-9 w-auto shrink-0" aria-hidden="true" />
          <span className="font-titular text-2xl leading-none font-black text-papel">La Previa</span>
        </Link>
        <div className="barra-del-sitio__pestanas">
          <Suspense
            fallback={
              <>
                <MenuDelSitio secciones={SECCIONES_SIN_CUENTA} />
                <div className="barra-del-sitio__acceso" style={{ "--pestanas": 1 } as CSSProperties}>
                  <span className="boton-del-sitio pestana-del-sitio invisible">Ingresar</span>
                </div>
              </>
            }
          >
            <MenuYAccesoSegunLaSesion />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
