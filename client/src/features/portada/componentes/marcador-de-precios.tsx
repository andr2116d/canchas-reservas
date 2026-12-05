import { NOMBRE_DEL_TIPO } from "@/compartido/canchas/tipo-de-cancha";
import type { ClubPublico } from "@/compartido/club/servicios/club";

/** Un monto como en un tablero: «S/» y los céntimos chicos, los soles grandes. */
function Monto({ monto }: { monto: string }) {
  const [soles, centimos] = monto.split(".");
  return (
    <>
      <span className="marcador-de-precios__moneda">S/ </span>
      {soles}
      <span className="marcador-de-precios__centimos">.{centimos}</span>
    </>
  );
}

const horas = (n: number) => (n === 1 ? "turno de 1 h" : `turno de ${n} h`);

function Sol() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>;
}

function Luna() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" /></svg>;
}

/** Cuándo empieza la noche: una hora para todos los días o la de cada día. */
function inicioDeLaNoche(horario: ClubPublico["horario"]): string {
  const noches = [...new Set(horario?.dias.map((d) => d.inicioDeLaNoche))];
  return noches.length === 1 ? `desde las ${noches[0]}` : "desde la hora de noche de cada día";
}

/** Los precios como el marcador de un estadio: un turno de cada tipo, de día y bajo los reflectores. */
export function MarcadorDePrecios({ tarifas, horario }: Pick<ClubPublico, "tarifas" | "horario">) {
  return (
    <table className="marcador-de-precios">
      <caption className="sr-only">Precio de un turno por cancha, con IGV</caption>
      <thead>
        <tr>
          <td />
          <th scope="col"><span className="flex items-center gap-2"><Sol />De día</span></th>
          <th scope="col"><span className="flex items-center gap-2"><Luna />Bajo los reflectores</span><span className="block text-xs font-medium text-tiza/70">{inicioDeLaNoche(horario)}</span></th>
        </tr>
      </thead>
      <tbody>
        {tarifas.map((t) => (
          <tr key={t.tipo}>
            <th scope="row">{NOMBRE_DEL_TIPO[t.tipo]}<span className="block text-xs font-medium text-tiza/70">{horas(t.duracionDelTurnoHoras)}</span></th>
            <td><Monto monto={t.precioDia} /></td>
            <td><Monto monto={t.precioNoche} /></td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
