import type { ComponentProps } from "react";

/**
 * Ingresar o crear la cuenta fuera del flujo de reservar: carga la página completa, que sirve a
 * jugadores y personal. Next intercepta la navegación interna y abriría la ventana, que es solo
 * de «Tu turno» cuando se reserva sin haber entrado.
 */
export function EnlaceDePaginaCompleta(props: ComponentProps<"a"> & { href: string }) {
  return <a {...props} />;
}
