import { TARJETA } from "@/compartido/ui/estilos";
import type { Resumen } from "../api";

const conceptos: Record<string, string> = {
  ADELANTO: "Adelantos", SALDO: "Saldos", MATERIAL: "Material", DEVOLUCION: "Devoluciones",
};
const metodos: Record<string, string> = { EFECTIVO: "Efectivo", YAPE: "Yape", PLIN: "Plin" };
const soles = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN" });
export const dinero = (centimos: number) => soles.format(centimos / 100);
export const fechaHora = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima", dateStyle: "short", timeStyle: "short",
});
const horaEnLima = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

function Importes({ cobrado, devuelto, neto }: { cobrado: number; devuelto: number; neto: number }) {
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-2 tabular-nums">
      <dt>Cobrado</dt><dd>{dinero(cobrado)}</dd>
      <dt>Devuelto</dt><dd>{dinero(devuelto)}</dd>
      <dt>Neto</dt><dd>{dinero(neto)}</dd>
    </dl>
  );
}

function ResumenPorMetodo({ etiqueta, filas }: { etiqueta: string; filas: Resumen["filas"] }) {
  const total = filas.reduce(
    (suma, fila) => ({ cobrado: suma.cobrado + fila.cobrado, devuelto: suma.devuelto + fila.devuelto, neto: suma.neto + fila.neto }),
    { cobrado: 0, devuelto: 0, neto: 0 },
  );
  return (
    <section className="space-y-2 rounded-xl border border-linea p-4">
      <h3 className="font-bold">{etiqueta}</h3>
      <div className="border-b border-linea pb-2 text-sm font-bold"><Importes {...total} /></div>
      <ul className="divide-y divide-linea">
        {filas.map((fila) => (
          <li key={fila.concepto} className="py-2 text-sm">
            <strong>{conceptos[fila.concepto]}</strong>
            <Importes {...fila} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ResumenDeCaja({ resumen }: { resumen: Resumen }) {
  return (
    <section className={`${TARJETA} space-y-4`}>
      <h2 className="text-xl font-bold">Resumen de movimientos</h2>
      <p>Efectivo esperado <strong className="tabular-nums">{dinero(resumen.efectivoEsperado)}</strong></p>
      <div className="grid gap-4 md:grid-cols-3">
        {Object.entries(metodos).map(([metodo, etiqueta]) => (
          <ResumenPorMetodo key={metodo} etiqueta={etiqueta} filas={resumen.filas.filter((fila) => fila.metodo === metodo)} />
        ))}
      </div>
      <h3 className="font-bold">Operaciones de Yape y Plin</h3>
      {resumen.operaciones.length === 0 ? <p>Sin operaciones de Yape ni Plin.</p> : (
        <ul className="divide-y divide-linea" aria-label="Operaciones de Yape y Plin">
          {resumen.operaciones.map((operacion) => (
            <li key={`${operacion.concepto}-${operacion.id}`} className="grid gap-1 py-2 tabular-nums sm:grid-cols-4">
              <span>{metodos[operacion.metodo]} · {conceptos[operacion.concepto]}</span>
              <span>Operación {operacion.numeroOperacion ?? "sin número"}</span>
              <time dateTime={operacion.hora}>{horaEnLima.format(new Date(operacion.hora))}</time>
              <strong>{dinero(operacion.concepto === "DEVOLUCION" ? -operacion.centimos : operacion.centimos)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
