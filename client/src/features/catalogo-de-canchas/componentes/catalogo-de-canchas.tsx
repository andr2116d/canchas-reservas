import Image from "next/image";
import Link from "next/link";
import type { ClubPublico } from "@/compartido/club/servicios/club";
import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import { BOTON_PRINCIPAL } from "@/compartido/ui/estilos";
import fotoDeFutbol5 from "../../../../public/imagenes/fulbito-dia.jpg";
import fotoDeFutbol7 from "../../../../public/imagenes/reflectores.jpg";
import { type FichaDeLaCancha, fichasDeLasCanchas } from "../utilidades/fichas-de-las-canchas";

const FOTO = { FUTBOL_5: fotoDeFutbol5, FUTBOL_7: fotoDeFutbol7 };

// La primera fila (3 fichas en pantallas anchas) se ve al abrir la página: su foto no espera.
const FICHAS_DE_LA_PRIMERA_FILA = 3;

/** Una cancha como en una vitrina: foto, qué es, sus detalles, su precio y el botón para reservarla. */
function Ficha({ ficha, aLaVista }: { ficha: FichaDeLaCancha; aLaVista: boolean }) {
  const titulo = `ficha-${ficha.id}`;
  return (
    <article aria-labelledby={titulo} className="flex flex-col overflow-hidden rounded-2xl border border-white/80 bg-papel shadow-sm">
      <figure className="relative">
        <Image src={FOTO[ficha.tipo]} alt={`Foto referencial de una cancha de ${NOMBRE_DEL_TIPO[ficha.tipo].toLowerCase()}`} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" loading={aLaVista ? "eager" : undefined} className="aspect-[3/2] w-full object-cover" />
        <figcaption className="absolute bottom-2 left-2 rounded-full bg-tinta/70 px-2.5 py-0.5 text-xs font-medium text-papel">Foto referencial</figcaption>
      </figure>
      <div className="flex flex-1 flex-col gap-4 p-5">
        <header className="flex items-baseline justify-between gap-3">
          <h2 id={titulo} className="font-titular text-2xl leading-none font-black text-tinta">{ficha.nombre}</h2>
          <span className="rounded-full bg-tiza px-2.5 py-0.5 text-sm font-bold text-botella">{NOMBRE_DEL_TIPO[ficha.tipo]}</span>
        </header>
        <p className="text-grava">{ficha.descripcion}</p>
        {ficha.detalles.length > 0 && (
          <ul aria-label="Detalles" className="flex flex-wrap gap-2">
            {ficha.detalles.map((detalle) => <li key={detalle} className="rounded-full border border-linea px-2.5 py-0.5 text-sm text-tinta">{detalle}</li>)}
          </ul>
        )}
        <div className="mt-auto flex flex-col gap-4">
          {ficha.precios.length > 0 ? (
            <div>
              <dl className="flex gap-6">
                {ficha.precios.map(({ franja, monto }) => (
                  <div key={franja}>
                    <dt className="text-sm text-grava">{franja}</dt>
                    <dd className="font-titular text-2xl font-black text-tinta tabular-nums">S/ {monto}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-sm text-grava">{ficha.turno}</p>
            </div>
          ) : (
            <p className="font-bold text-grava">Precio por publicar</p>
          )}
          {ficha.enlace && <Link href={ficha.enlace} className={BOTON_PRINCIPAL}>Reservar {ficha.nombre}</Link>}
        </div>
      </div>
    </article>
  );
}

/** Todas las canchas del local con su precio por turno, cada una con su botón para reservarla. */
export function CatalogoDeCanchas({ club }: { club: Pick<ClubPublico, "canchas" | "tarifas"> }) {
  const fichas = fichasDeLasCanchas(club);
  if (fichas.length === 0) return <p className="text-grava">Pronto publicaremos nuestras canchas.</p>;
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {fichas.map((ficha, indice) => <Ficha key={ficha.id} ficha={ficha} aLaVista={indice < FICHAS_DE_LA_PRIMERA_FILA} />)}
    </div>
  );
}
