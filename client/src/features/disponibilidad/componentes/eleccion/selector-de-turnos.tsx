"use client";

interface SelectorDeTurnosProps {
  valor: number;
  tope: number;
  /** Cuántos turnos seguidos alcanzan desde la hora actual; por defecto igual al tope. */
  maximoDisponible?: number;
  duracionHoras?: number;
  compacto?: boolean;
  alElegir: (turnos: number) => void;
}

const LIMITE_DE_BOTONES = 6;

function etiquetaAccesible(turnos: number, duracionHoras: number, sinEspacio: boolean): string {
  const horas = turnos * duracionHoras;
  const textoHoras = horas === 1 ? "1 hora" : `${horas} horas`;
  const base = turnos === 1 ? `1 turno (${textoHoras})` : `${turnos} turnos seguidos (${textoHoras})`;
  return sinEspacio ? `${base}, no alcanza hasta el cierre` : base;
}

function textoVisible(turnos: number, duracionHoras: number): { principal: string; detalle?: string } {
  const horas = turnos * duracionHoras;
  if (duracionHoras === 1) return { principal: `${horas} h` };
  return { principal: `${turnos} ${turnos === 1 ? "turno" : "turnos"}`, detalle: `${horas} h` };
}

/**
 * Cuántos turnos seguidos se quieren separar: botones de un toque hasta 6 y un contador compacto si
 * administración fijó un tope mayor. Se oculta cuando el tope es 1.
 */
export function SelectorDeTurnos({
  valor,
  tope,
  maximoDisponible = tope,
  duracionHoras = 1,
  compacto = false,
  alElegir,
}: SelectorDeTurnosProps) {
  if (tope <= 1) return null;
  const maximo = Math.min(tope, Math.max(1, maximoDisponible));
  const clase = `selector-de-turnos${compacto ? " selector-de-turnos--compacto" : ""}`;

  if (tope > LIMITE_DE_BOTONES) {
    const horas = valor * duracionHoras;
    return (
      <div role="group" aria-label="Turnos seguidos" className={`${clase} selector-de-turnos--contador`}>
        <button type="button" aria-label="Quitar un turno" disabled={valor <= 1} onClick={() => alElegir(valor - 1)} className="selector-de-turnos__paso">−</button>
        <span aria-live="polite" className="selector-de-turnos__valor">
          <strong>{valor} {valor === 1 ? "turno" : "turnos"}</strong>
          <span>{horas} h · máx. {tope}</span>
        </span>
        <button type="button" aria-label="Sumar un turno" disabled={valor >= maximo} onClick={() => alElegir(valor + 1)} className="selector-de-turnos__paso">+</button>
      </div>
    );
  }

  return (
    <div role="group" aria-label="Turnos seguidos" className={clase}>
      {Array.from({ length: tope }, (_, i) => i + 1).map((cantidad) => {
        const sinEspacio = cantidad > maximo;
        const { principal, detalle } = textoVisible(cantidad, duracionHoras);
        return (
          <button
            key={cantidad}
            type="button"
            aria-pressed={cantidad === valor}
            aria-label={etiquetaAccesible(cantidad, duracionHoras, sinEspacio)}
            disabled={sinEspacio}
            onClick={() => alElegir(cantidad)}
            className="selector-de-turnos__opcion"
          >
            <strong>{principal}</strong>
            {detalle && <span>{detalle}</span>}
          </button>
        );
      })}
    </div>
  );
}
