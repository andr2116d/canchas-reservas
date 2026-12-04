import { CampoDePago } from "./campo-de-pago";

/** Otro correo solo para este pago, cuando el de la cuenta es más largo de lo que acepta la pasarela. */
export function CorreoDelPago({ valor, maximo, error, alCambiar }: { valor: string; maximo: number; error?: string; alCambiar: (correo: string) => void }) {
  return (
    <CampoDePago
      id="correo-del-pago"
      etiqueta="Correo para este pago"
      ayuda={`El correo de tu cuenta tiene más de ${maximo} caracteres y la pasarela de pagos no lo acepta. Usamos este solo para el pago.`}
      type="email"
      inputMode="email"
      autoComplete="email"
      maxLength={254}
      value={valor}
      error={error}
      alCambiar={alCambiar}
    />
  );
}
