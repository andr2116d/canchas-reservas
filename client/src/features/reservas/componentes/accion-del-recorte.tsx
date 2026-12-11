import { ElegirElResto, LineasASusMedios } from "@/compartido/reservas/devolucion-a-sus-medios";
import type { FormaDeDevolucion, FormaDeRecibir } from "@/compartido/reservas/cancelacion";
import { enSoles } from "@/compartido/ui/textos-del-local";
import type { PrevisionDeRecorte } from "../servicios/recorte.api";
import type { MetodoDelLocal } from "../servicios/reservas";
import type { ComponentProps } from "react";
import { ComprobanteDelPago } from "./pago/comprobante-del-pago";
import { SubirCapturaDePago } from "./subir-captura-de-pago";
import { ValidacionDeLaCuenta } from "./validacion-de-la-cuenta";

const ENTRADA =
  "min-h-11 rounded-xl border border-linea bg-papel px-3.5 py-2 text-sm text-tinta focus-visible:outline-2 focus-visible:outline-botella";

const ETIQUETA_FORMA: Record<FormaDeRecibir, { titulo: string; detalle: string }> = {
  A_SUS_MEDIOS: { titulo: "A los medios con que pagó", detalle: "La tarjeta y el Yape vuelven solos." },
  DINERO: { titulo: "En recepción", detalle: "En efectivo, Yape o Plin. Entrégala ahora o déjala en Por devolver." },
  CREDITO: { titulo: "Como crédito inmediato", detalle: "No vence. Queda disponible al instante para otra reserva." },
};

const METODOS: { valor: MetodoDelLocal; texto: string }[] = [
  { valor: "EFECTIVO", texto: "Efectivo" },
  { valor: "YAPE", texto: "Yape" },
  { valor: "PLIN", texto: "Plin" },
];

export interface EstadoDeAccionDeRecorte {
  forma: FormaDeRecibir | undefined;
  restoEn: FormaDeDevolucion | undefined;
  entregarAhora: boolean;
  metodoEntrega: MetodoDelLocal;
  operacionEntrega: string;
  cobrarAhora: boolean;
  montoCobro: string;
  metodoCobro: MetodoDelLocal;
  operacionCobro: string;
  evidenciaCobroId?: number;
}

interface AccionProps {
  prevision: PrevisionDeRecorte;
  estado: EstadoDeAccionDeRecorte;
  alCambiar: (parcial: Partial<EstadoDeAccionDeRecorte>) => void;
  comprobante: ComponentProps<typeof ComprobanteDelPago>;
}

function SelectorDeMetodo({
  nombre,
  metodo,
  operacion,
  alCambiarMetodo,
  alCambiarOperacion,
}: {
  nombre: string;
  metodo: MetodoDelLocal;
  operacion: string;
  alCambiarMetodo: (m: MetodoDelLocal) => void;
  alCambiarOperacion: (v: string) => void;
}) {
  return (
    <div className="grid gap-2.5">
      <div className="flex flex-wrap gap-2">
        {METODOS.map(({ valor, texto }) => (
          <label key={valor} className="flex cursor-pointer items-center gap-2 rounded-xl border border-linea bg-papel px-3 py-2 text-sm font-semibold has-checked:border-botella">
            <input type="radio" name={nombre} value={valor} checked={metodo === valor} onChange={() => alCambiarMetodo(valor)} className="accent-botella" />
            {texto}
          </label>
        ))}
      </div>
      {metodo !== "EFECTIVO" && (
        <label className="grid gap-1 text-sm">
          <span className="font-semibold text-tinta">Número de operación</span>
          <input type="text" value={operacion} onChange={(e) => alCambiarOperacion(e.target.value)} placeholder="Ej. 01234567" className={ENTRADA} required />
        </label>
      )}
    </div>
  );
}

function EntregaDeDinero({ prevision, estado, alCambiar }: Omit<AccionProps, "comprobante">) {
  const validado = prevision.reserva.titular.identidadValidada;
  return (
    <div className="grid gap-3 rounded-xl border border-linea bg-white/80 p-3.5 text-sm">
      <p className="font-semibold text-tinta">¿Cuándo se entrega el dinero?</p>
      <label className="flex cursor-pointer items-start gap-2.5">
        <input type="radio" name="momento-entrega" checked={!estado.entregarAhora} onChange={() => alCambiar({ entregarAhora: false })} className="mt-1 accent-botella" />
        <span><strong className="block text-tinta">Dejar pendiente en Por devolver</strong><span className="text-xs text-grava">Se registra luego en Cancelaciones → Por devolver.</span></span>
      </label>
      <label className="flex cursor-pointer items-start gap-2.5">
        <input type="radio" name="momento-entrega" checked={estado.entregarAhora} onChange={() => alCambiar({ entregarAhora: true })} className="mt-1 accent-botella" />
        <span><strong className="block text-tinta">Entregar ahora en recepción</strong><span className="text-xs text-grava">Sale de tu caja en este momento. Requiere titular validado con documento.</span></span>
      </label>
      {estado.entregarAhora && !validado && (
        <div className="grid gap-2">
          <p className="text-xs font-semibold text-amber-900">Valida primero el documento del titular para entregar en el acto, o elige dejarla pendiente.</p>
          <ValidacionDeLaCuenta titularId={prevision.reserva.titular.id} />
        </div>
      )}
      {estado.entregarAhora && validado && (
        <SelectorDeMetodo nombre="metodo-entrega" metodo={estado.metodoEntrega} operacion={estado.operacionEntrega} alCambiarMetodo={(metodoEntrega) => alCambiar({ metodoEntrega })} alCambiarOperacion={(operacionEntrega) => alCambiar({ operacionEntrega })} />
      )}
    </div>
  );
}

function OpcionesDeDevolucion({ prevision, estado, alCambiar }: AccionProps) {
  const tocaDinero = estado.forma === "DINERO" || (estado.forma === "A_SUS_MEDIOS" && estado.restoEn === "DINERO");
  return (
    <div className="grid gap-3">
      <fieldset className="grid gap-2">
        <legend className="mb-1 text-sm font-bold text-tinta">¿Cómo se devuelve la diferencia?</legend>
        {prevision.formas.map((opcion) => (
          <label key={opcion} className="flex cursor-pointer gap-3 rounded-xl border border-linea bg-papel px-3.5 py-2.5 text-sm has-checked:border-botella">
            <input type="radio" name="forma-recorte" value={opcion} checked={estado.forma === opcion} onChange={() => alCambiar({ forma: opcion })} className="mt-1 accent-botella" />
            <span>
              <span className="block font-bold text-tinta">{ETIQUETA_FORMA[opcion].titulo}</span>
              <span className="text-xs text-grava">{ETIQUETA_FORMA[opcion].detalle}</span>
              {opcion === "A_SUS_MEDIOS" && prevision.aSusMedios && <LineasASusMedios lineas={prevision.aSusMedios} voz="personal" />}
            </span>
          </label>
        ))}
      </fieldset>
      {estado.forma === "A_SUS_MEDIOS" && (
        <ElegirElResto prevision={{ formas: prevision.formas, aSusMedios: prevision.aSusMedios }} restoEn={estado.restoEn} alElegir={(restoEn) => alCambiar({ restoEn })} voz="personal" />
      )}
      {tocaDinero && <EntregaDeDinero prevision={prevision} estado={estado} alCambiar={alCambiar} />}
    </div>
  );
}

function CobroDelRecorte({ prevision, estado, alCambiar, comprobante }: AccionProps) {
  const obligatorio = prevision.aCobrarAhora !== "0.00";
  const maximo = obligatorio ? prevision.aCobrarAhora : prevision.saldoRestante;
  if (!obligatorio && prevision.saldoRestante === "0.00") return null;
  const esBilletera = estado.metodoCobro === "YAPE" || estado.metodoCobro === "PLIN";
  return (
    <div className="grid gap-3 rounded-xl border border-linea bg-white/80 p-3.5 text-sm">
      {!obligatorio && (
        <label className="flex cursor-pointer items-center gap-2 font-semibold text-tinta">
          <input type="checkbox" checked={estado.cobrarAhora} onChange={(e) => alCambiar({ cobrarAhora: e.target.checked, montoCobro: maximo })} className="accent-botella" />
          Cobrar el saldo ahora (opcional, hasta {enSoles(maximo)})
        </label>
      )}
      {(obligatorio || estado.cobrarAhora) && (
        <div className="grid gap-3">
          <label className="grid gap-1">
            <span className="font-semibold text-tinta">Monto a cobrar (S/)</span>
            <input type="text" inputMode="decimal" value={estado.montoCobro || maximo} onChange={(e) => alCambiar({ montoCobro: e.target.value })} className={ENTRADA} required />
          </label>
          <SelectorDeMetodo nombre="metodo-cobro" metodo={estado.metodoCobro} operacion={estado.operacionCobro} alCambiarMetodo={(metodoCobro) => alCambiar({ metodoCobro })} alCambiarOperacion={(operacionCobro) => alCambiar({ operacionCobro })} />
          {esBilletera && (
            <SubirCapturaDePago
              evidenciaId={estado.evidenciaCobroId}
              alCambiar={(evidenciaCobroId) => alCambiar({ evidenciaCobroId })}
            />
          )}
          <ComprobanteDelPago {...comprobante} />
        </div>
      )}
    </div>
  );
}

/** Opciones de devolución o cobro según el saldo que resulta del recorte. */
export function AccionDelRecorte(props: AccionProps) {
  return props.prevision.aDevolver !== "0.00" ? <OpcionesDeDevolucion {...props} /> : <CobroDelRecorte {...props} />;
}
