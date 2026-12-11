import type { Metadata } from "next";
import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { DocumentoLegal } from "@/features/legal/componentes/documento-legal";
import { apartadosDeLaPrivacidad, VIGENCIA_DE_LA_PRIVACIDAD } from "@/features/legal/documentos/privacidad";

export const metadata: Metadata = { title: "Política de privacidad · La Previa" };

/** La política nombra al responsable con los datos del local que guardó administración. */
async function PoliticaDePrivacidad() {
  const { local } = await consultarElClub();
  return <DocumentoLegal rutaActual="/legal/privacidad" titulo="Política de privacidad" resumen="Qué datos pedimos, para qué, cómo los cuidamos y cómo ejerces tus derechos." vigenteDesde={VIGENCIA_DE_LA_PRIVACIDAD} apartados={apartadosDeLaPrivacidad(local)} />;
}

export default function PaginaDePrivacidad() {
  return (
    <Suspense fallback={<CargaDeContenido texto="Cargando la política…" />}>
      <PoliticaDePrivacidad />
    </Suspense>
  );
}
