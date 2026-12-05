import type { ReactNode } from "react";

interface SeccionDeLaPortadaProps {
  id: string;
  antetitulo: string;
  titulo: string;
  bajada?: string;
  /** Fondo de franjas de césped claro, para alternar con las secciones de tiza. */
  conFranjas?: boolean;
  /** Sobre la cancha oscura, como el plano del local. */
  oscura?: boolean;
  accion?: ReactNode;
  children: ReactNode;
}

type EncabezadoDeLaPortadaProps = Pick<SeccionDeLaPortadaProps, "id" | "antetitulo" | "titulo" | "bajada" | "oscura">;

/** El antetítulo, el título (con el id que nombra a la sección) y la bajada de una sección. */
export function EncabezadoDeLaPortada({ id, antetitulo, titulo, bajada, oscura }: EncabezadoDeLaPortadaProps) {
  return (
    <div className="flex max-w-2xl flex-col gap-3">
      <p className="antetitulo-de-la-portada">{antetitulo}</p>
      <h2 id={`${id}-titulo`} className="titulo-de-la-portada">{titulo}</h2>
      {bajada && <p className={`text-lg text-pretty ${oscura ? "text-tiza/85" : "text-grava"}`}>{bajada}</p>}
    </div>
  );
}

/** Sección de la portada con su antetítulo, su título, una bajada y su contenido. */
export function SeccionDeLaPortada({ id, antetitulo, titulo, bajada, conFranjas, oscura, accion, children }: SeccionDeLaPortadaProps) {
  const fondo = oscura ? "seccion-de-la-portada--oscura" : conFranjas ? "seccion-de-la-portada--franjas" : "";
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className={`seccion-de-la-portada ${fondo}`}>
      <div className="envoltura-del-sitio flex flex-col gap-9">
        <header className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
          <EncabezadoDeLaPortada id={id} antetitulo={antetitulo} titulo={titulo} bajada={bajada} oscura={oscura} />
          {accion}
        </header>
        {children}
      </div>
    </section>
  );
}
