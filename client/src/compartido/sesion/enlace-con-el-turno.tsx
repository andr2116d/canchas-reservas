"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { conElTurno } from "./turno-elegido";
import { useTurnoDeLaDireccion } from "./use-turno-de-la-direccion";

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
  if (completo) return <a href={destino} className={resto.className}>{resto.children}</a>;
  return <Link href={destino} {...resto} />;
}
