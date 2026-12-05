import Link from "next/link";

/**
 * Lleva de un resumen de la portada a su página completa, a todo el ancho al pie de la sección. El texto
 * dice qué hay allá: «Ver precios, cancelación y material que prestamos».
 */
export function VerMas({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="ver-mas">
      {children}
      <span aria-hidden="true" className="ver-mas__flecha">
        <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
      </span>
    </Link>
  );
}
