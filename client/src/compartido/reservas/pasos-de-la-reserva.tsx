/** Los tres pasos de reservar, en el orden en que se hacen. */
const PASOS = ["Tu turno", "Confirmar", "Pagar"] as const;

/**
 * En qué paso de la reserva se está: «Paso 2 de 3 · Confirmar» y una raya por paso, encendidas
 * las hechas y la actual. Va en el encabezado oscuro de cada paso.
 */
export function PasosDeLaReserva({ paso }: { paso: 1 | 2 | 3 }) {
  return (
    <div className="pasos-de-la-reserva">
      <p className="pasos-de-la-reserva__texto">Paso {paso} de 3 · {PASOS[paso - 1]}</p>
      <ol className="pasos-de-la-reserva__rayas">
        {PASOS.map((nombre, indice) => (
          <li
            key={nombre}
            aria-label={indice + 1 < paso ? `${nombre}, hecho` : nombre}
            aria-current={indice + 1 === paso ? "step" : undefined}
            data-encendido={indice + 1 <= paso ? "" : undefined}
          />
        ))}
      </ol>
    </div>
  );
}
