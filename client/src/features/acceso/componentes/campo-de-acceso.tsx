import type { ComponentPropsWithRef } from "react";
import { EntradaDeContrasena } from "@/compartido/formulario/entrada-de-contrasena";

type CampoDeAccesoProps = ComponentPropsWithRef<"input"> & { etiqueta: string; id: string };

/** Campo del formulario de acceso con etiqueta visible. */
export function CampoDeAcceso({ etiqueta, id, ...propiedades }: CampoDeAccesoProps) {
  const Entrada = propiedades.type === "password" ? EntradaDeContrasena : "input";
  return (
    <div className="grid gap-2 text-sm font-bold text-tinta">
      <label htmlFor={id}>{etiqueta}</label>
      <Entrada id={id} required {...propiedades} className="min-h-12 w-full rounded-lg border border-linea bg-papel px-3 text-base font-normal outline-none focus-visible:border-botella focus-visible:ring-2 focus-visible:ring-botella/30" />
    </div>
  );
}
