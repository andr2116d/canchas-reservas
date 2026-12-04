/** Lo que se avisa antes de pagar con QR: va al final, vence con la reserva y no se devuelve al QR. */
export function AvisoDelQr() {
  return (
    <div role="note" className="flex flex-col gap-1 rounded-xl border-2 border-capitan bg-capitan/25 px-4 py-3 text-sm">
      <p className="font-bold text-tinta">Antes de pagar con QR</p>
      <p>El QR se muestra al final, cuando los demás medios ya se cobraron, y lo pagas desde Yape, Plin u otra app de tu banco. Vence con tu reserva.</p>
      <p className="font-semibold text-tinta">Lo pagado con QR no se devuelve al QR: si cancelas, se devuelve como crédito o en recepción.</p>
    </div>
  );
}
