import Image from "next/image";
import type { ClubPublico } from "@/compartido/club/servicios/club";
import { enSoles } from "@/compartido/ui/textos-del-local";
import fotoDelBalon from "../../../../public/imagenes/balon.jpg";

/** El material que presta el local y lo que se cobra por unidad si se pierde o se rompe. */
export function MaterialQuePrestamos({ adicionales }: Pick<ClubPublico, "adicionales">) {
  if (adicionales.length === 0) return null;
  return (
    <section aria-labelledby="material-titulo" className="tarjeta-de-precios tarjeta-de-precios--con-foto">
      <figure className="relative">
        <Image src={fotoDelBalon} alt="Foto referencial de un balón gastado junto a la línea de la cancha" sizes="(min-width: 768px) 50vw, 100vw" className="aspect-[5/2] w-full object-cover" />
        <figcaption className="absolute bottom-2 left-2 rounded-full bg-tinta/70 px-2.5 py-0.5 text-xs font-medium text-papel">Foto referencial</figcaption>
      </figure>
      <div className="flex flex-col gap-3 p-6">
        <h2 id="material-titulo" className="font-titular text-3xl leading-none font-black text-tinta">Material que prestamos</h2>
        <p className="text-grava">Avísalo al reservar y recepción lo tendrá listo. No se cobra por usarlo: solo si se pierde o se rompe, por unidad.</p>
        <ul className="flex flex-col">
          {adicionales.map((adicional) => (
            <li key={adicional.nombre} className="flex items-baseline justify-between gap-4 border-b border-dashed border-linea py-2 last:border-b-0">
              <span><strong className="text-tinta">{adicional.nombre}</strong>{adicional.descripcion && <span className="text-grava"> · {adicional.descripcion}</span>}</span>
              <span className="font-bold whitespace-nowrap text-tinta tabular-nums">{enSoles(adicional.precio)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
