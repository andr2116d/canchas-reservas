import type { Metadata } from "next";
import { PaginaDeReubicacionDelPersonal } from "@/features/reservas/componentes/pagina-de-reubicacion";

export const metadata: Metadata = { title: "Reubicar reserva · La Previa" };

export default function PaginaDeReubicacion(props: { params: Promise<{ codigo: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return <PaginaDeReubicacionDelPersonal panel="/administracion" {...props} />;
}
