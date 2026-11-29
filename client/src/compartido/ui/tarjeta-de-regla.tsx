import type { ReactNode } from "react";
import { TARJETA } from "./estilos";

interface TarjetaDeReglaProps {
  /** Prefijo de los ids; el título queda en `${id}-titulo`. */
  id: string;
  titulo: string;
  descripcion: string;
  /** Debajo de la descripción, como desde cuándo rige. */
  vigencia?: ReactNode;
  children: ReactNode;
}

/** Tarjeta de una regla del local: título, qué decide y su contenido. */
export function TarjetaDeRegla({ id, titulo, descripcion, vigencia, children }: TarjetaDeReglaProps) {
  return (
    <section aria-labelledby={`${id}-titulo`} className={`${TARJETA} flex flex-col gap-6`}>
      <header className="flex flex-col gap-1">
        <h2 id={`${id}-titulo`} className="font-titular text-3xl font-black text-tinta">{titulo}</h2>
        <p className="max-w-[62ch] text-sm text-grava">{descripcion}</p>
        {vigencia}
      </header>
      {children}
    </section>
  );
}

/** Ajustes de una misma tarjeta: lado a lado y separados por una línea; en el celular, uno bajo otro. */
export function ColumnasDeAjustes({ children }: { children: ReactNode }) {
  return (
    <div className="grid divide-y divide-linea *:py-6 *:first:pt-0 *:last:pb-0 md:grid-cols-2 md:divide-x md:divide-y-0 md:*:py-0 md:*:first:pr-7 md:*:last:pl-7">
      {children}
    </div>
  );
}
