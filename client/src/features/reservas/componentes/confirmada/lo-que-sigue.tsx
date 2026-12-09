import { horaEnLima } from "@/compartido/ui/fecha-en-lima";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { MiReserva } from "../../servicios/reservas";

/** Lo que pasa desde ahora hasta el partido: el recordatorio, el check-in y lo que se paga en el local. */
export function LoQueSigue({ llegada, saldo }: Pick<MiReserva, "llegada" | "saldo">) {
  const pagado = !saldo || saldo === "0.00";
  const pasos = [
    { cuando: "Un día antes y 2 horas antes", que: "Te lo recordamos." },
    { cuando: `De ${horaEnLima(llegada.desde)} a ${horaEnLima(llegada.hasta)}`, que: "Haces el check-in en recepción con tu código." },
    pagado ? { cuando: "Todo pagado", que: "No pagan nada en el local." } : { cuando: enSoles(saldo), que: "Pagan el resto en el local." },
  ];
  return (
    <section aria-labelledby="lo-que-sigue" className="lo-que-sigue">
      <h2 id="lo-que-sigue">Lo que sigue</h2>
      <ol>
        {pasos.map(({ cuando, que }) => (
          <li key={cuando}><strong>{cuando}</strong><span>{que}</span></li>
        ))}
      </ol>
    </section>
  );
}
