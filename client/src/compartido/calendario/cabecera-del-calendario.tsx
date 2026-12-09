interface Paso {
  nombre: string;
  alTocar: () => void;
  deshabilitado: boolean;
}

interface CabeceraDelCalendarioProps {
  titulo: string;
  /** Qué hace tocar el título; sin esto, el título no se toca. */
  accionDelTitulo?: { nombre: string; alTocar: () => void };
  anterior: Paso;
  siguiente: Paso;
}

const FLECHA = "grid size-10 place-items-center rounded-full text-papel transition-colors hover:bg-papel/15 focus-visible:outline-2 focus-visible:outline-capitan disabled:opacity-30 disabled:hover:bg-transparent";

function Flecha({ paso, hacia }: { paso: Paso; hacia: "anterior" | "siguiente" }) {
  return (
    <button type="button" aria-label={paso.nombre} title={paso.nombre} disabled={paso.deshabilitado} onClick={paso.alTocar} className={FLECHA}>
      <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="size-5">
        <path d={hacia === "anterior" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
      </svg>
    </button>
  );
}

/**
 * Franja de cancha arriba del calendario, como un marcador: el mes o los años a la vista entre
 * dos flechas. El título se anuncia al cambiar; si se toca, lleva a elegir el mes y el año.
 */
export function CabeceraDelCalendario({ titulo, accionDelTitulo, anterior, siguiente }: CabeceraDelCalendarioProps) {
  return (
    <div className="flex items-center justify-between gap-1 bg-cancha bg-[repeating-linear-gradient(90deg,transparent_0_2.5rem,rgb(255_255_255/0.04)_2.5rem_5rem)] px-2 py-2.5">
      <Flecha paso={anterior} hacia="anterior" />
      <h2 aria-live="polite" className="sr-only">
        {titulo}
      </h2>
      {accionDelTitulo ? (
        <button
          type="button"
          aria-label={`${titulo}: ${accionDelTitulo.nombre.toLowerCase()}`}
          onClick={accionDelTitulo.alTocar}
          className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-titular text-2xl leading-none font-black text-papel transition-colors hover:bg-papel/15 focus-visible:outline-2 focus-visible:outline-capitan"
        >
          {titulo}
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" className="size-4 text-capitan">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      ) : (
        <span aria-hidden="true" className="px-3 py-1.5 font-titular text-2xl leading-none font-black text-papel">
          {titulo}
        </span>
      )}
      <Flecha paso={siguiente} hacia="siguiente" />
    </div>
  );
}
