"use client";

import { BOTON_PRINCIPAL, BOTON_SECUNDARIO } from "@/compartido/ui/estilos";
import { CargaDeContenido } from "@/compartido/ui/carga-de-contenido";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { TextoDeEnvio } from "@/compartido/ui/texto-de-envio";
import { usePagoEnLinea } from "../hooks/use-pago-en-linea";
import type { MiReserva } from "../servicios/reservas";
import { CondicionesDelPago } from "./condiciones-del-pago";
import { AvisoDelQr } from "./pago/aviso-del-qr";
import { CamposDeTarjeta } from "./pago/campos-de-tarjeta";
import { CamposDeYape } from "./pago/campos-de-yape";
import { ComprobanteDelPago } from "./pago/comprobante-del-pago";
import { CorreoDelPago } from "./pago/correo-del-pago";
import { FormularioDeCulqi } from "./pago/formulario-de-culqi";
import { PlanDelPago } from "./pago/plan-del-pago";
import { ProgresoDelPago } from "./pago/progreso-del-pago";
import { QrPorPagar } from "./pago/qr-por-pagar";

// Las respuestas que reconoce la pasarela de demostración; nunca cobran dinero.
const APROBADO = "demostracion-aprobado";
const RECHAZADO = "demostracion-rechazado";

type Pago = ReturnType<typeof usePagoEnLinea>;

/** El botón que cobra todo el plan; en demostración, los que simulan la respuesta sin cobrar dinero. */
function BotonDePagar({ pago }: { pago: Pago }) {
  const { vista, falta, enviando, verificando, repartoValido } = pago;
  const deshabilitado = enviando || !repartoValido || !!pago.boletaSinDocumento.error;
  const texto = falta === "0.00" ? "Confirmar con mi crédito" : `Pagar ${enSoles(falta)}`;
  const espera = verificando ? "Esperando a tu banco…" : "Pagando…";
  if (vista?.credenciales || falta === "0.00")
    return (
      <button type="button" onClick={() => void pago.pagar()} disabled={deshabilitado} className={BOTON_PRINCIPAL}>
        <TextoDeEnvio enviando={enviando} texto={texto} textoAlEnviar={espera} />
      </button>
    );
  return (
    <div className="flex flex-col gap-3">
      <p className="rounded-xl bg-capitan/35 px-4 py-3 text-sm font-bold">Modo de prueba: no se cobra dinero.</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" onClick={() => void pago.pagar(APROBADO)} disabled={deshabilitado} className={BOTON_PRINCIPAL}>
          <TextoDeEnvio enviando={enviando} texto={`Simular pago aprobado de ${enSoles(falta)}`} textoAlEnviar={espera} />
        </button>
        <button type="button" onClick={() => void pago.pagar(RECHAZADO)} disabled={deshabilitado} className={BOTON_SECUNDARIO}>
          Simular pago rechazado
        </button>
      </div>
    </div>
  );
}

/** Los datos de cada medio elegido que van directo a la pasarela; en demostración no se piden. */
function DatosDeLosMedios({ pago }: { pago: Pago }) {
  const { vista, plan, datos, errores, partes, checkout } = pago;
  const custom = vista?.credenciales?.formulario === "CHECKOUT_CUSTOM";
  const conCheckout = Boolean(checkout.parte) || plan.medios.some((medio) => medio !== "BILLETERA");
  return (
    <>
      {custom && conCheckout && <FormularioDeCulqi id={checkout.id} parte={checkout.parte} cerrar={checkout.cancelar} />}
      {vista?.credenciales && !custom && plan.medios.includes("YAPE") && <CamposDeYape valor={datos.yape} errores={errores} alCambiar={(yape) => pago.cambiarDatos({ yape })} />}
      {vista?.credenciales && !custom && plan.medios.includes("TARJETA") && <CamposDeTarjeta valor={datos.tarjeta} errores={errores} monto={partes.find(({ medio }) => medio === "TARJETA")?.monto} alCambiar={(tarjeta) => pago.cambiarDatos({ tarjeta })} />}
      {Boolean(vista?.conQr) && plan.medios.includes("BILLETERA") && <AvisoDelQr />}
    </>
  );
}

/**
 * Pagar la reserva en línea con un solo botón: el adelanto o el total, repartido entre tarjeta, Yape
 * y QR, después de aceptar su regla de cancelación. Mientras un QR espera, se muestra solo el QR.
 */
export function PagoEnLinea({ reserva, alActualizar }: { reserva: MiReserva; alActualizar?: () => void }) {
  const pago = usePagoEnLinea(reserva.codigo, alActualizar);
  const { vista, plan, errores, error } = pago;
  if (!vista) return error ? <p role="alert" className="text-sm font-semibold text-error">{error}</p> : <CargaDeContenido texto="Calculando lo que falta pagar…" />;
  if (vista.estado === "PENDIENTE_DE_VALIDACION" && !vista.qrEnCurso && !pago.enviando)
    return <p className="rounded-xl bg-tiza px-4 py-3 text-sm">Hay un pago en curso: espera su resultado y vuelve a cargar la página.</p>;
  if (vista.qrEnCurso)
    return (
      <div className="flex flex-col gap-4">
        <ProgresoDelPago cobradas={pago.cobradas} estados={pago.estados} />
        <QrPorPagar codigo={reserva.codigo} qr={vista.qrEnCurso} vez={pago.vuelta} />
      </div>
    );
  return (
    <form className="flex flex-col gap-5" onSubmit={(evento) => evento.preventDefault()} noValidate>
      <PlanDelPago vista={vista} plan={plan} partes={pago.partes} restantes={pago.restantes} repartoValido={pago.repartoValido} errores={{ ...errores, ...pago.erroresDelReparto }} alCambiar={pago.cambiar} />
      {pago.falta !== "0.00" && <DatosDeLosMedios pago={pago} />}
      {pago.falta !== "0.00" && <ComprobanteDelPago
        comprobante={plan.comprobante}
        topeSinDocumento={vista.boletaSinDocumentoHasta}
        permiteSinDocumento={pago.boletaSinDocumento.disponible}
        invitada={vista.invitada}
        codigoReserva={reserva.codigo}
        errores={{ ...errores, boletaSinDocumento: pago.boletaSinDocumento.error ?? errores.boletaSinDocumento }}
        alCambiar={(comprobante) => pago.cambiar({ comprobante })}
      />}
      <CondicionesDelPago adelanto={reserva.adelanto} plazos={reserva.plazos} turnos={reserva.turnos} aceptarTerminos={vista.condiciones.aceptarTerminos} acepta={plan.acepta} error={errores.aceptaCondiciones} alCambiar={(acepta) => pago.cambiar({ acepta })} />
      {pago.otroCorreo && pago.falta !== "0.00" && <CorreoDelPago valor={plan.correo} maximo={vista.largoMaximoDelCorreo ?? 0} error={errores.correo} alCambiar={(correo) => pago.cambiar({ correo })} />}
      <ProgresoDelPago cobradas={pago.cobradas} estados={pago.estados} />
      <p role="alert" className="text-sm font-semibold text-error empty:hidden">{error}</p>
      <p aria-live="polite" className="text-sm font-semibold text-botella empty:hidden">
        {pago.verificando ? "Tu banco pide confirmar la compra: sigue los pasos en su ventana." : ""}
      </p>
      <BotonDePagar pago={pago} />
    </form>
  );
}
