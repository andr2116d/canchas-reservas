import type { Metadata } from "next";
import { PaginaDeCancelacionEnRecepcion } from "@/features/reservas/componentes/pagina-de-cancelacion-en-recepcion";

export const metadata: Metadata = { title: "Cancelar reserva · La Previa" };

export default function PaginaDeCancelacion(props: { params: Promise<{ codigo: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PaginaDeCancelacionEnRecepcion panel="/administracion" {...props} />;
}
