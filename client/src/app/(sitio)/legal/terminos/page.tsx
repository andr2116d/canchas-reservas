import type { Metadata } from "next";
import { Suspense } from "react";
import { consultarElClub } from "@/compartido/club/servicios/club.servidor";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { DocumentoLegal } from "@/features/legal/componentes/documento-legal";
import { apartadosDeLosTerminos, VIGENCIA_DE_LOS_TERMINOS } from "@/features/legal/documentos/terminos";

export const metadata: Metadata = { title: "Términos y condiciones · La Previa" };

/** Los términos dicen quién presta el servicio con los datos del local que guardó administración. */
async function TerminosDelServicio() {
  const { local, turnosPorReserva, pagoConQr } = await consultarElClub();
  return <DocumentoLegal rutaActual="/legal/terminos" titulo="Términos y condiciones" resumen="Cómo funciona tu cuenta o una reserva sin cuenta, cómo se reserva y qué se espera de cada uno." vigenteDesde={VIGENCIA_DE_LOS_TERMINOS} apartados={apartadosDeLosTerminos(local, turnosPorReserva, pagoConQr !== false)} />;
}

export default function PaginaDeTerminos() {
  return (
    <Suspense fallback={<CargaDeContenido texto="Cargando los términos…" />}>
      <TerminosDelServicio />
    </Suspense>
  );
}
