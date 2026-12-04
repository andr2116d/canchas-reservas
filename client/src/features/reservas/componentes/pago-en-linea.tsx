"use client";

import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { usePagoEnLinea } from "../hooks/use-pago-en-linea";
import type { MiReserva } from "../servicios/reservas";
import { CondicionesDelPago } from "./condiciones-del-pago";
import { FormularioDeTarjeta } from "./pago/formulario-de-tarjeta";
import { FormularioDeYape } from "./pago/formulario-de-yape";
import { CorreoDelPago } from "./pago/correo-del-pago";
import { ParteDelPago } from "./parte-del-pago";

// Las respuestas que reconoce la pasarela de demostración; nunca cobran dinero.
const APROBADO = "demostracion-aprobado";
const RECHAZADO = "demostracion-rechazado";

function BotonesDeDemostracion({ texto, enviando, alPagar }: { texto: string; enviando: boolean; alPagar: (token: string) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-xl bg-capitan/35 px-4 py-3 text-sm font-bold">Modo de prueba: no se cobra dinero.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => alPagar(APROBADO)} disabled={enviando} className={BOTON_PRINCIPAL}>
          <TextoDeEnvio enviando={enviando} texto={`Simular pago aprobado de ${texto}`} textoAlEnviar="Pagando…" />
        </button>
        <button type="button" onClick={() => alPagar(RECHAZADO)} disabled={enviando} className={BOTON_SECUNDARIO}>
          Simular pago rechazado
        </button>
      </div>
    </div>
  );
}

/** Con Culqi, el formulario del medio elegido; en demostración, los botones que simulan la respuesta. */
function MedioDelPago({ pago }: { pago: ReturnType<typeof usePagoEnLinea> }) {
  const { vista, eleccion, monto, enviando, verificando, pagar } = pago;
  if (!vista?.credenciales)
    return <BotonesDeDemostracion texto={enSoles(monto || "0.00")} enviando={enviando} alPagar={(token) => void pagar(async () => ({ tipo: "token", token }))} />;
  const { llavePublica } = vista.credenciales;
  if (eleccion.medio === "YAPE") return <FormularioDeYape llavePublica={llavePublica} monto={monto} enviando={enviando} alPagar={pagar} />;
  return <FormularioDeTarjeta llavePublica={llavePublica} correo={pago.correoDelPago} monto={monto} enviando={enviando} verificando={verificando} alPagar={pagar} />;
}

/** Pagar la reserva en línea: adelanto o total, en partes con tarjeta o Yape, después de aceptar su regla de cancelación. */
export function PagoEnLinea({ reserva }: { reserva: MiReserva }) {
  const pago = usePagoEnLinea(reserva.codigo);
  const { vista, eleccion, monto, errores, error, enviando } = pago;
  if (!vista) return error ? <p role="alert" className="text-sm font-semibold text-error">{error}</p> : <CargaDeContenido texto="Calculando lo que falta pagar…" />;
  const soloCredito = pago.falta === "0.00";
  return (
    <form className="flex flex-col gap-5" onSubmit={(evento) => evento.preventDefault()} noValidate>
      <ParteDelPago vista={vista} eleccion={eleccion} monto={monto} fijo={pago.fijo} error={errores.monto} alCambiar={pago.cambiar} />
      <CondicionesDelPago
        adelanto={reserva.adelanto}
        plazos={reserva.plazos}
        aceptarTerminos={vista.condiciones.aceptarTerminos}
        acepta={eleccion.acepta}
        error={errores.aceptaCondiciones}
        alCambiar={(acepta) => pago.cambiar({ acepta })}
      />
      <p role="alert" className="text-sm font-semibold text-error empty:hidden">{error}</p>
      {soloCredito ? (
        <button type="button" onClick={() => void pago.pagar(async () => ({ tipo: "token", token: "" }))} disabled={enviando} className={BOTON_PRINCIPAL}>
          <TextoDeEnvio enviando={enviando} texto="Confirmar con mi crédito" textoAlEnviar="Confirmando…" />
        </button>
      ) : (
        <>
          {pago.otroCorreo && <CorreoDelPago valor={eleccion.correo} maximo={vista.largoMaximoDelCorreo ?? 0} error={errores.correo} alCambiar={(correo) => pago.cambiar({ correo })} />}
          <MedioDelPago pago={pago} />
        </>
      )}
    </form>
  );
}
