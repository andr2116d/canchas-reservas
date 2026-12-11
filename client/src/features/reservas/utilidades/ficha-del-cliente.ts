/** Distingue la ficha que anotó recepción de la cuenta web cuando comparten documento. */
export function tipoDeFicha(tieneCuenta: boolean): "Cuenta web" | "Sin cuenta" {
  return tieneCuenta ? "Cuenta web" : "Sin cuenta";
}
