import { horaEnLima } from "@/compartido/ui/fecha-en-lima";
import { enSoles } from "@/compartido/ui/textos-del-local";
import { rutaDelQr, type VistaDelPago } from "../../servicios/pago.api";

/** El QR por escanear, servido por nuestro server, con su monto y hasta cuándo se puede pagar. */
export function QrPorPagar({ codigo, qr, vez }: { codigo: string; qr: NonNullable<VistaDelPago["qrEnCurso"]>; vez: number }) {
  return (
    <section aria-labelledby="titulo-del-qr" className="flex flex-col items-center gap-3 rounded-2xl border-2 border-botella bg-papel p-5 text-center">
      <h3 id="titulo-del-qr" className="font-titular text-2xl font-black text-cancha">{`Escanea y paga ${enSoles(qr.monto)}`}</h3>
      {/* eslint-disable-next-line @next/next/no-img-element -- la imagen la da la pasarela por nuestro server, sin optimizar */}
      <img src={rutaDelQr(codigo, vez)} alt={`QR para pagar ${enSoles(qr.monto)}`} width={240} height={240} className="size-60 rounded-lg" />
      <p className="text-sm">Ábrelo con Yape, Plin u otra app de tu banco. Te avisamos aquí apenas se pague.</p>
      {qr.venceEn && <p className="text-sm font-semibold text-grava">{`Vence a las ${horaEnLima(qr.venceEn)}, con tu reserva.`}</p>}
    </section>
  );
}
