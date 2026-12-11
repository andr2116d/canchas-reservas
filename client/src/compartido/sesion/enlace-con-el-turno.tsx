"use client";

import Link from "next/link";
import type { ComponentProps, MouseEvent } from "react";
import { conElTurno } from "./turno-elegido";
import { useTurnoDeLaDireccion } from "./use-turno-de-la-direccion";
import { useCambioDeVista } from "./ventana-de-acceso";

type EnlaceConElTurnoProps = ComponentProps<typeof Link> & {
  href: string;
  /**
   * Carga la página completa en vez de navegar dentro de la web. Desde las páginas completas de
   * ingresar y crear la cuenta: si no, la web abriría la ventana sin ninguna página detrás.
   */
  completo?: boolean;
};

/** Un enlace entre ingresar y crear la cuenta que lleva consigo el turno elegido, si lo hay. */
export function EnlaceConElTurno({ href, completo = false, ...resto }: EnlaceConElTurnoProps) {
  const destino = conElTurno(href, useTurnoDeLaDireccion());
  const cambiarDeVista = useCambioDeVista(href);
  if (completo) return <a href={destino} className={resto.className}>{resto.children}</a>;
  if (cambiarDeVista) {
    const alHacerClic = (evento: MouseEvent<HTMLAnchorElement>) => {
      // Con Ctrl, Cmd, Mayúsculas o la rueda, el navegador lo abre aparte, como cualquier enlace.
      if (evento.button !== 0 || evento.ctrlKey || evento.metaKey || evento.shiftKey || evento.altKey) return;
      evento.preventDefault();
      cambiarDeVista(destino);
    };
    return <a href={destino} className={resto.className} onClick={alHacerClic}>{resto.children}</a>;
  }
  return <Link href={destino} {...resto} />;
}
