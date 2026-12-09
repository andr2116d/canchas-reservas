import type { ClubPublico } from "@/compartido/club/servicios/club";
import { momentosDelPartido } from "../utilidades/momentos-del-partido";

/** Las reglas de la casa que valen para toda reserva, al pie de la línea. */
const REGLAS_DE_LA_CASA = [
  "Reserva y paga quien tiene 18 años cumplidos.",
  "Hasta 2 reservas por pagar a la vez.",
  "El precio que ves es el final, con IGV.",
];

function Silbato() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="linea-del-partido__silbato" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 13a5 5 0 1 0 10 0V9H8a5 5 0 0 0-5 4z" />
      <path d="M13 9h8v3l-8 1" />
      <circle cx="8" cy="13" r="1.3" />
    </svg>
  );
}

/**
 * De la reserva al pitazo: cada momento con la cifra que rige hoy (plazo para pagar, cancelación y
 * llegada, de lo que guardó administración) y las reglas de la casa al pie.
 */
export function LineaDelPartido({ club }: { club: Pick<ClubPublico, "minutosParaPagar" | "llegada" | "cancelacion"> }) {
  return (
    <div className="linea-del-partido">
      <ol className="linea-del-partido__momentos">
        {momentosDelPartido(club).map((momento) => (
          <li key={momento.nombre}>
            <h3 className="linea-del-partido__nombre">{momento.nombre}</h3>
            {momento.cifra && <p className="linea-del-partido__cifra">{momento.cifra}</p>}
            <p className="linea-del-partido__texto">{momento.texto}</p>
          </li>
        ))}
        <li aria-label="Pitazo" className="linea-del-partido__pitazo">
          <Silbato />
          <span aria-hidden="true">¡Pitazo!</span>
        </li>
      </ol>
      <ul aria-label="Reglas de la casa" className="linea-del-partido__reglas">
        {REGLAS_DE_LA_CASA.map((regla) => <li key={regla}>{regla}</li>)}
      </ul>
    </div>
  );
}
