import { Suspense, type ReactNode } from "react";
import { MediosDePago } from "@/compartido/ui/medios-de-pago";
import { AvisoDeCookies } from "./aviso-de-cookies";
import { BarraDelSitio } from "./barra-del-sitio";
import { IdentidadDelLocal, IdentidadDelLocalCargada, MediosDePagoCargados } from "./identidad-del-local";
import { PieDelSitio } from "./pie-del-sitio";

/** Barra, contenido, pie y aviso de cookies comunes a la portada y las páginas legales. */
export function MarcoDelSitio({ children }: { children: ReactNode }) {
  return (
    <div className="sitio">
      <a href="#contenido" className="saltar-al-contenido">Saltar al contenido</a>
      <div className="print:hidden">
        <BarraDelSitio />
      </div>
      <main id="contenido" tabIndex={-1} className="outline-none">{children}</main>
      <div className="print:hidden">
        <PieDelSitio
          identidad={
            <Suspense fallback={<IdentidadDelLocal local={null} />}>
              <IdentidadDelLocalCargada />
            </Suspense>
          }
          medios={
            <Suspense fallback={<MediosDePago conQr={false} />}>
              <MediosDePagoCargados />
            </Suspense>
          }
        />
        <AvisoDeCookies />
      </div>
    </div>
  );
}
