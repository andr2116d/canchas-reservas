import type { Metadata } from "next";
import { EncabezadoDeSeccion } from "@/compartido/marco/encabezado-de-seccion";
import { SeccionDeCancelaciones } from "@/features/reservas/componentes/cancelaciones/seccion-de-cancelaciones";

export const metadata: Metadata = { title: "Cancelaciones · La Previa" };

export default function PaginaDeCancelaciones() {
  return (
    <>
      <EncabezadoDeSeccion titulo="Cancelaciones" descripcion="Lo que falta devolver o acreditar, las reservas afectadas por una emergencia y las de cada cliente." />
      <SeccionDeCancelaciones panel="/administracion" />
    </>
  );
}
