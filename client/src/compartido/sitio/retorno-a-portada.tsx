import Link from "next/link";
import { MonogramaLaPrevia } from "@/compartido/ui/monograma-la-previa";

const FOCO_CAPITAN = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-capitan";

/**
 * Marca de La Previa y un botón redondo de vidrio para salir a la página principal desde acceso
 * y registro, como quien cierra una ventana: el nombre accesible dice a dónde lleva.
 */
export function RetornoAPortada({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center justify-between gap-4 ${className}`.trim()}>
      <Link href="/" aria-label="La Previa, ir a la página principal" className={`flex items-center gap-3 rounded-sm text-capitan ${FOCO_CAPITAN}`}>
        <MonogramaLaPrevia className="h-9 w-auto shrink-0" aria-hidden="true" />
        <span className="font-titular text-2xl font-black tracking-wide">La Previa</span>
      </Link>
      <Link
        href="/"
        aria-label="Volver a la página principal"
        title="Volver a la página principal"
        className={`grid size-11 shrink-0 place-items-center rounded-full bg-papel/10 text-papel ring-1 ring-papel/25 backdrop-blur-md transition-colors hover:bg-papel/20 hover:text-capitan ${FOCO_CAPITAN}`}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="size-5">
          <path d="M6 6l12 12M18 6 6 18" />
        </svg>
      </Link>
    </div>
  );
}
