/** El título de un paso del registro, con cuál es de los dos y una barra que lo muestra. */
export function EncabezadoDelPaso({ paso, titulo, explicacion }: { paso: 1 | 2; titulo: string; explicacion: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-3">
        <span className="text-sm font-semibold text-botella">Paso {paso} de 2</span>
        <span aria-hidden="true" className="flex flex-1 gap-1.5">
          <span className="h-1.5 flex-1 rounded-full bg-botella" />
          <span className={`h-1.5 flex-1 rounded-full ${paso === 2 ? "bg-botella" : "bg-linea"}`} />
        </span>
      </div>
      <h2 className="font-titular text-2xl leading-none font-extrabold text-tinta sm:text-3xl">{titulo}</h2>
      <p className="text-sm text-grava">{explicacion}</p>
    </div>
  );
}
