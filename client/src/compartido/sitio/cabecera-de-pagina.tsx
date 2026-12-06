/** Encabezado de una página del sitio sobre la cancha oscura: su título y qué se encuentra en ella. */
export function CabeceraDePagina({ titulo, bajada }: { titulo: string; bajada: string }) {
  return (
    <header className="cabecera-de-cancha">
      <div className="envoltura-del-sitio flex flex-col gap-3 pt-(--espacio-de-la-marca) pb-24 md:pt-28">
        <h1 className="font-titular text-[clamp(3rem,8vw,5rem)] leading-[0.9] font-black text-balance text-papel">{titulo}</h1>
        <p className="max-w-xl text-lg text-pretty text-tiza/85">{bajada}</p>
      </div>
    </header>
  );
}
