import type { ClubPublico } from "@/compartido/club/servicios/club";
import { Pregunta } from "./pregunta";

/** Medios de pago, adelanto o total, pago en partes, topes, redondeo, comprobantes, crédito y seguridad. */
export function PreguntasDePagar({ adelanto, pagoConQr = true }: Pick<ClubPublico, "adelanto"> & { pagoConQr?: boolean }) {
  return (
    <>
      <Pregunta titulo="¿Cómo pago?">
        <p>
          {pagoConQr
            ? "En línea, con tarjeta, Yape o QR desde Yape, Plin u otra app de tu banco."
            : "En línea, con tarjeta o Yape (pronto también con QR)."}{" "}
          Pagas {adelanto ? `el adelanto (el ${adelanto} % del total)` : "el adelanto"} o el total; si queda saldo, lo pagas en el local.
        </p>
      </Pregunta>
      <Pregunta titulo="¿Puedo repartir el pago entre varios medios?">
        <p>
          {pagoConQr
            ? "Sí, en hasta 3 partes entre tarjeta, Yape y QR. Un solo botón las cobra en orden: primero Yape, después la tarjeta y al final el QR. Si una parte falla, lo cobrado queda y pagas solo lo que falta."
            : "Sí, en hasta 2 partes entre tarjeta y Yape. Un solo botón las cobra en orden: primero Yape y después la tarjeta. Si una parte falla, lo cobrado queda y pagas solo lo que falta."}
        </p>
      </Pregunta>
      <Pregunta titulo="¿Hay montos mínimos o máximos?">
        <p>
          {pagoConQr
            ? "Con Yape, hasta S/ 2000 por cobro. El QR completa lo que falta, entre S/ 6 y S/ 500, y necesita al menos 2 minutos del plazo para pagar."
            : "Con Yape, hasta S/ 2000 por cobro. Con tarjeta no hay un tope propio del local."}
        </p>
      </Pregunta>
      <Pregunta titulo="¿Qué comprobante recibo?">
        <p>Con cuenta se propone una boleta a tu nombre y puedes elegir boleta sin documento hasta S/ 700.00 por boleta; sin cuenta se propone la boleta sin documento hasta ese importe y solo pedimos tu documento si la quieres a tu nombre o pasa de S/ 700.00. En ambos casos puedes pedir factura con RUC antes de pagar.</p>
        <p>Si pagas el saldo o reservas en recepción, puedes pedir una impresión. También puedes descargar los comprobantes desde el detalle de la reserva. Para pagar con Yape o Plin en el local, presenta el número de operación y una foto del comprobante para que se revise el abono.</p>
      </Pregunta>
      <Pregunta titulo="¿Por qué los montos terminan en 0?">
        <p>Porque no hay monedas de 1 ni de 5 céntimos. Los montos van en múltiplos de 10 céntimos y se redondean a tu favor: lo que pagas, hacia abajo; lo que recibes, hacia arriba. {pagoConQr ? "Con tarjeta, Yape o QR" : "Con tarjeta o Yape"} se cobran los céntimos exactos; en efectivo, un saldo de S/ 29.75 se paga con S/ 29.70.</p>
      </Pregunta>
      <Pregunta titulo="¿Puedo pagar con mi crédito?">
        <p>Sí, si reservas con cuenta. Si tienes crédito de una cancelación, se descuenta primero, hasta cubrir el adelanto. Lo ves en «Mis reservas» y no vence.</p>
      </Pregunta>
      <Pregunta titulo="¿Es seguro pagar con tarjeta?">
        <p>Los datos de tu tarjeta van directo a Culqi, la pasarela de pagos: nuestro servidor nunca los ve. Si tu banco lo pide, verificas el pago en su ventana.</p>
      </Pregunta>
    </>
  );
}
