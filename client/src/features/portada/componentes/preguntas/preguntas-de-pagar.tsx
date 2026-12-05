import type { ClubPublico } from "@/compartido/club/servicios/club";
import { Pregunta } from "./pregunta";

/** Medios de pago, adelanto o total, pago en partes, topes, crédito y la seguridad de la tarjeta. */
export function PreguntasDePagar({ adelanto }: Pick<ClubPublico, "adelanto">) {
  return (
    <>
      <Pregunta titulo="¿Cómo pago?">
        <p>En línea, con tarjeta, Yape o QR desde Yape, Plin u otra app de tu banco. Pagas {adelanto ? `el adelanto (el ${adelanto} % del turno)` : "el adelanto"} o el total; si queda saldo, lo pagas en el local.</p>
      </Pregunta>
      <Pregunta titulo="¿Puedo repartir el pago entre varios medios?">
        <p>Sí, en hasta 3 partes entre tarjeta, Yape y QR. Un solo botón las cobra en orden: primero Yape, después la tarjeta y al final el QR. Si una parte falla, lo cobrado queda y pagas solo lo que falta.</p>
      </Pregunta>
      <Pregunta titulo="¿Hay montos mínimos o máximos?">
        <p>Con Yape, hasta S/ 2000 por cobro. El QR completa lo que falta, entre S/ 6 y S/ 500, y necesita al menos 2 minutos del plazo para pagar.</p>
      </Pregunta>
      <Pregunta titulo="¿Puedo pagar con mi crédito?">
        <p>Sí. Si tienes crédito de una cancelación, se descuenta primero, hasta cubrir el adelanto. Lo ves en «Mis reservas» y no vence.</p>
      </Pregunta>
      <Pregunta titulo="¿Es seguro pagar con tarjeta?">
        <p>Los datos de tu tarjeta van directo a Culqi, la pasarela de pagos: nuestro servidor nunca los ve. Si tu banco lo pide, verificas el pago en su ventana.</p>
      </Pregunta>
    </>
  );
}
