import Link from "next/link";
import type { ReactNode } from "react";

export type RutaLegal = "/legal/terminos" | "/legal/cancelaciones" | "/legal/privacidad" | "/legal/cookies";

const DOCUMENTOS_LEGALES: { ruta: RutaLegal; titulo: string }[] = [
  { ruta: "/legal/terminos", titulo: "Términos y condiciones" },
  { ruta: "/legal/cancelaciones", titulo: "Cancelaciones y devoluciones" },
  { ruta: "/legal/privacidad", titulo: "Privacidad" },
  { ruta: "/legal/cookies", titulo: "Cookies" },
];

export interface ApartadoLegal {
  id: string;
  /** Pregunta que responde el apartado, como «¿Puedo cancelar?». */
  titulo: string;
  contenido: ReactNode;
}

interface DocumentoLegalProps {
  rutaActual?: RutaLegal;
  titulo: string;
  resumen: string;
  /** Fecha desde la que rige, ya escrita: «11 de diciembre de 2026». */
  vigenteDesde: string;
  apartados: ApartadoLegal[];
}

const numeroDeApartado = (indice: number) => String(indice + 1).padStart(2, "0");

/** Encabezado compacto con fecha de vigencia y accesos directos a los otros documentos legales. */
function CabeceraLegal({ rutaActual, titulo, resumen, vigenteDesde }: Omit<DocumentoLegalProps, "apartados">) {
  return (
    <header className="cabecera-de-cancha">
      <div className="envoltura-del-sitio flex flex-col gap-3.5 pt-(--espacio-de-la-marca) pb-24 md:pt-28">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <p className="text-xs font-extrabold tracking-[0.14em] text-capitan uppercase">Legal</p>
          <p className="documento-legal__vigencia">Vigente desde el <time>{vigenteDesde}</time>.</p>
        </div>
        <h1 id="documento-titulo" className="font-titular text-[clamp(2.5rem,5.5vw,4.1rem)] leading-[0.95] font-black text-balance text-papel">{titulo}</h1>
        <p className="max-w-2xl text-base text-pretty text-tiza/85 md:text-lg">{resumen}</p>
        <nav aria-label="Documentos legales" className="documento-legal__rutas">
          {DOCUMENTOS_LEGALES.map((doc) => (
            <Link key={doc.ruta} href={doc.ruta} aria-current={rutaActual === doc.ruta ? "page" : undefined} className="documento-legal__ruta">
              {doc.titulo}
            </Link>
          ))}
        </nav>
      </div>
    </header>
  );
}

/** Índice lateral fijo en pantallas anchas y carril compacto en celular. */
function IndiceLegal({ apartados }: { apartados: ApartadoLegal[] }) {
  return (
    <nav aria-labelledby="indice-titulo" className="documento-legal__indice">
      <h2 id="indice-titulo" className="mb-2.5 text-xs font-extrabold tracking-[0.12em] text-botella uppercase">En esta página</h2>
      <ol className="documento-legal__lista-indice">
        {apartados.map((apartado, indice) => (
          <li key={apartado.id}>
            <a href={`#${apartado.id}`} className="documento-legal__enlace-indice">
              <span aria-hidden="true" className="documento-legal__numero-indice">{numeroDeApartado(indice)}</span>
              <span>{apartado.titulo}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

/**
 * Página legal en lenguaje simple: encabezado compacto con acceso a los demás documentos,
 * índice lateral fijo y apartados numerados que responden una pregunta cada uno. Marco legal §8.
 */
export function DocumentoLegal({ rutaActual, titulo, resumen, vigenteDesde, apartados }: DocumentoLegalProps) {
  return (
    <article aria-labelledby="documento-titulo" className="documento-legal">
      <CabeceraLegal rutaActual={rutaActual} titulo={titulo} resumen={resumen} vigenteDesde={vigenteDesde} />
      <div className="envoltura-del-sitio -mt-14 pb-16">
        <div className="tarjeta-del-sitio documento-legal__cuerpo">
          <IndiceLegal apartados={apartados} />
          <div className="documento-legal__contenido">
            {apartados.map((apartado, indice) => (
              <section key={apartado.id} id={apartado.id} aria-labelledby={`${apartado.id}-titulo`} className="documento-legal__apartado">
                <div className="documento-legal__cabecera-apartado">
                  <span aria-hidden="true" className="documento-legal__numero">{numeroDeApartado(indice)}</span>
                  <h2 id={`${apartado.id}-titulo`} className="font-titular text-[1.7rem] leading-[1.02] font-black text-cancha md:text-[2rem]">{apartado.titulo}</h2>
                </div>
                <div className="documento-legal__texto">{apartado.contenido}</div>
              </section>
            ))}
            <aside className="documento-legal__pie">
              <p>¿Te quedó alguna duda? Escríbenos desde <Link href="/contacto">Contacto</Link> o registra un caso en el <Link href="/libro-de-reclamaciones">Libro de Reclamaciones</Link>.</p>
            </aside>
          </div>
        </div>
      </div>
    </article>
  );
}
