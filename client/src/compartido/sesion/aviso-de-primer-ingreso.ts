export const AVISO_DE_PRIMER_INGRESO = "la-previa:nueva-cuenta";

export function avisarPrimerIngreso() {
  try {
    sessionStorage.setItem(AVISO_DE_PRIMER_INGRESO, "1");
  } catch {
    // El registro puede continuar si el navegador bloquea el almacenamiento.
  }
}
