import Link from "next/link";
import { MonogramaLaPrevia } from "@/compartido/ui/monograma-la-previa";

/** La marca de La Previa en acceso y registro: es también el enlace a la página principal. */
export function RetornoAPortada({ className = "" }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label="La Previa, ir a la página principal"
      className={`group flex w-fit items-center gap-3 rounded-sm text-capitan transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-capitan ${className}`.trim()}
    >
      <MonogramaLaPrevia className="h-9 w-auto shrink-0" aria-hidden="true" />
      <span className="font-titular text-2xl font-black tracking-wide">La Previa</span>
    </Link>
  );
}
