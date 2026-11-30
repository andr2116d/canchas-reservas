import type { Metadata } from "next";
import { PantallaDeRecuperacion } from "@/features/acceso/componentes/pantalla-de-recuperacion";

export const metadata: Metadata = { title: "Recupera tu contraseña · La Previa" };

export default function PaginaDeRecuperacion() {
  return <PantallaDeRecuperacion />;
}
