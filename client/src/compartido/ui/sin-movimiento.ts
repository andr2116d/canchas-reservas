/** Si quien visita pidió menos movimiento: las animaciones se saltan y el cambio se ve de una vez. */
export const sinMovimiento = () => typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
