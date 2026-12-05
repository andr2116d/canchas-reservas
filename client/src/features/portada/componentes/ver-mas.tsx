import Link from "next/link";

/** Lleva de un resumen de la portada a su página completa: «Ver precios», «Ver contacto»… */
export function VerMas({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="boton-del-sitio boton-del-sitio--claro">
      {children}
      <span aria-hidden="true">→</span>
    </Link>
  );
}
