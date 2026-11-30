import type { Metadata } from "next";
import { PantallaDeRestablecimiento } from "@/features/acceso/componentes/pantalla-de-restablecimiento";

export const metadata: Metadata = {
  title: "Elige tu nueva contraseña · La Previa",
  // El código del enlace va en la dirección: que ningún sitio la reciba como origen de una visita.
  referrer: "no-referrer",
  robots: { index: false },
};

export default function PaginaDeRestablecimiento() {
  return <PantallaDeRestablecimiento />;
}
