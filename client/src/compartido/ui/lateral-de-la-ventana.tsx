import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";

/** El costado oscuro de una ventana: una foto del club bajo un velo verde y, encima, `children`. */
export function LateralDeLaVentana({ foto, children }: { foto: StaticImageData; children: ReactNode }) {
  return (
    <aside className="ventana-en-dos__lateral">
      <Image src={foto} alt="" fill sizes="(min-width: 768px) 22rem, 100vw" placeholder="blur" className="ventana-en-dos__foto" />
      {children}
    </aside>
  );
}
