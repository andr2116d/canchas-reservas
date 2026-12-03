import type { Metadata } from "next";
import { ReservarEnElSitio } from "@/features/disponibilidad/componentes/eleccion/reservar-en-el-sitio";

export const metadata: Metadata = { title: "Reservar · La Previa" };

export default function PaginaDeReservar({ searchParams }: PageProps<"/reservar">) {
  return <ReservarEnElSitio parametros={searchParams} />;
}
