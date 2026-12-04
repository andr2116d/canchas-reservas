import type { ReactNode } from "react";
import { MarcoDelSitio } from "@/compartido/sitio/marco-del-sitio";

/** `modal` abre ingresar o crear la cuenta encima de la página, sin salir de ella. */
export default function LayoutDelSitio({ children, modal }: { children: ReactNode; modal: ReactNode }) {
  return (
    <MarcoDelSitio>
      {children}
      {modal}
    </MarcoDelSitio>
  );
}
