import Link from "next/link";
import type { ComponentProps } from "react";

/**
 * Enlace que abre la ventana de ingresar o crear la cuenta sobre la página. Sin precarga: Next
 * guardaba la ventana precargada sin la búsqueda de la dirección, no le cuadraba con la respuesta
 * y pedía todo otra vez; con dos desajustes seguidos recargaba la página entera.
 */
export function EnlaceQueAbreLaVentana(props: Omit<ComponentProps<typeof Link>, "prefetch">) {
  return <Link {...props} prefetch={false} />;
}
