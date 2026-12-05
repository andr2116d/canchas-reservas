const PASOS = [
  { titulo: "Elige el día y la hora", texto: "Ves al momento cuántas canchas quedan libres, hasta 30 días adelante, con su precio final." },
  { titulo: "Entra con tu cuenta sin salir", texto: "Se abre aquí mismo, con tu turno a la vista. La crea quien reserva y paga, con 18 años cumplidos." },
  { titulo: "Paga el adelanto o el total", texto: "Con tarjeta, Yape o QR. El turno queda tuyo cuando se confirma el pago." },
  { titulo: "Llega y juega", texto: "Muestra tu reserva en recepción. Si queda saldo, lo pagas ahí." },
];

/** Los pasos para reservar, en orden, sobre una línea de banda; en la portada, en fila desde tableta. */
export function ComoReservar({ enFila = false }: { enFila?: boolean }) {
  return (
    <ol className={`pasos-para-reservar ${enFila ? "pasos-para-reservar--en-fila" : ""}`}>
      {PASOS.map((paso) => (
        <li key={paso.titulo}>
          <h3 className="text-lg font-extrabold text-tinta">{paso.titulo}</h3>
          <p className="text-grava">{paso.texto}</p>
        </li>
      ))}
    </ol>
  );
}
