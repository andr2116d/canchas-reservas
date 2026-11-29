import Link from "next/link";

const PASO = "rounded-lg px-3 py-1.5 text-sm font-semibold text-botella hover:bg-tiza aria-disabled:pointer-events-none aria-disabled:opacity-40";

interface PaginacionConEnlacesProps {
  pagina: number;
  paginas: number;
  /** La dirección de cada página, para que se pueda volver atrás y compartirla. */
  enlaceA: (pagina: number) => string;
  etiqueta?: string;
}

/** Anterior, en qué página está y siguiente, como enlaces; con una sola página no se muestra. */
export function PaginacionConEnlaces({ pagina, paginas, enlaceA, etiqueta = "Páginas" }: PaginacionConEnlacesProps) {
  if (paginas <= 1) return null;
  return (
    <nav aria-label={etiqueta} className="flex items-center gap-1 text-sm text-grava">
      <Link href={enlaceA(pagina - 1)} aria-label="Página anterior" aria-disabled={pagina <= 1} className={PASO}>‹ Anterior</Link>
      <span className="px-2 tabular-nums">{pagina} de {paginas}</span>
      <Link href={enlaceA(pagina + 1)} aria-label="Página siguiente" aria-disabled={pagina >= paginas} className={PASO}>Siguiente ›</Link>
    </nav>
  );
}
