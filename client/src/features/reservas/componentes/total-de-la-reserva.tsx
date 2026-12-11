import type { TurnoElegido } from "@/compartido/sesion/turno-elegido";
import { ErrorGeneral } from "@/compartido/formulario/error-general";
import { BOTON_PRINCIPAL } from "@/compartido/ui/estilos";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import type { OtraCanchaLibre, ResumenDeReserva } from "../servicios/reservas";
import { saldoEnElLocal } from "../utilidades/textos-de-la-reserva";
import { OtrasCanchasLibres } from "./otras-canchas-libres";

interface TotalDeLaReservaProps {
  turno: TurnoElegido;
  resumen: ResumenDeReserva;
  enviando: boolean;
  aviso?: string;
  otrasCanchas?: OtraCanchaLibre[];
  pagoConQr?: boolean;
  separar: () => void;
}

/** Cuánto cuesta, con cuánto se confirma y qué queda para el local; y el botón que separa. */
export function TotalDeLaReserva({ turno, resumen, enviando, aviso, otrasCanchas, pagoConQr = true, separar }: TotalDeLaReservaProps) {
  const { precio, adelanto, porcentajeDeAdelanto, minutosDeRetencion, cancha, desde, hasta, turnos } = resumen;
  const cantidad = turnos?.length ?? turno.turnos ?? 1;
  const medios = pagoConQr ? "con tarjeta, Yape o QR" : "con tarjeta o Yape";
  return (
    <section aria-labelledby="titulo-total" className="total-de-la-reserva flex flex-col gap-4">
      <div>
        <h2 id="titulo-total" className="text-sm font-bold text-grava">Precio final, con IGV</h2>
        <p className="font-titular text-6xl leading-none font-black text-cancha tabular-nums">{enSoles(precio)}</p>
      </div>
      <dl className="grid gap-2 text-sm">
        <div className="flex justify-between gap-4"><dt className="text-grava">Adelanto para confirmarla ({porcentajeDeAdelanto} %)</dt><dd className="font-bold whitespace-nowrap tabular-nums">{enSoles(adelanto)}</dd></div>
        <div className="flex justify-between gap-4"><dt className="text-grava">Si pagas solo el adelanto, el resto en el local</dt><dd className="font-bold whitespace-nowrap tabular-nums">{enSoles(saldoEnElLocal(precio, adelanto))}</dd></div>
      </dl>
      <p className="rounded-xl bg-tiza px-3 py-2.5 text-sm">
        {cantidad > 1
          ? <>Al separarlos, los {cantidad} turnos quedan guardados <strong>{minutosDeRetencion} minutos</strong>. En ese tiempo pagas en línea el adelanto o el total, {medios}. Todavía no se cobra nada.</>
          : <>Al separarlo, el turno queda guardado <strong>{minutosDeRetencion} minutos</strong>. En ese tiempo pagas en línea el adelanto o el total, {medios}. Todavía no se cobra nada.</>}
      </p>
      <div aria-live="polite" className="flex flex-col gap-3">
        <ErrorGeneral mensaje={aviso} />
        <OtrasCanchasLibres turno={turno} canchas={otrasCanchas} />
      </div>
      <button type="button" onClick={separar} disabled={enviando} className={BOTON_PRINCIPAL}>
        <TextoDeEnvio enviando={enviando} texto={`Separar ${cancha.nombre} · ${desde}–${hasta}`} textoAlEnviar="Separando tu turno…" />
      </button>
    </section>
  );
}
