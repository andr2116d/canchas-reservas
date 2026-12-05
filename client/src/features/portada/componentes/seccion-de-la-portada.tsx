import type { ReactNode } from "react";

interface SeccionDeLaPortadaProps {
  id: string;
  antetitulo: string;
  titulo: string;
  bajada?: string;
  /** Sobre la cancha oscura, para alternar con las secciones de tiza. */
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

/** Sección de la portada con su antetítulo, su título, una bajada, su contenido y, al pie, su «Ver más». */
export function SeccionDeLaPortada({ id, antetitulo, titulo, bajada, oscura, accion, children }: SeccionDeLaPortadaProps) {
  return (
    <section id={id} aria-labelledby={`${id}-titulo`} className={`seccion-de-la-portada ${oscura ? "seccion-de-la-portada--cancha" : ""}`}>
      <div className="envoltura-del-sitio flex flex-col gap-9">
        <header>
          <EncabezadoDeLaPortada id={id} antetitulo={antetitulo} titulo={titulo} bajada={bajada} oscura={oscura} />
        </header>
        {children}
        {accion}
      </div>
    </section>
  );
}
