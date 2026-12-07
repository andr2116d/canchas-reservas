const MES = new Intl.DateTimeFormat("es-PE", { month: "long", timeZone: "UTC" });
const DIA = new Intl.DateTimeFormat("es-PE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const SEMANA_CORTA = new Intl.DateTimeFormat("es-PE", { weekday: "short", timeZone: "UTC" });
const SEMANA_LARGA = new Intl.DateTimeFormat("es-PE", { weekday: "long", timeZone: "UTC" });

const mediodia = (fecha: string) => new Date(`${fecha}T12:00:00.000Z`);
const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** «Mayo», con `mes` de 1 a 12. */
export function nombreDelMes(mes: number): string {
  return conMayuscula(MES.format(Date.UTC(2026, mes - 1, 15)));
}

/** «10 de diciembre de 2026», como lo lee un lector de pantalla. */
export function nombreDelDia(fecha: string): string {
  return DIA.format(mediodia(fecha));
}

/** Los días de la semana desde `primerDia` (0 es domingo), cortos para la vista y largos para leer. */
export function diasDeLaSemana(primerDia: number): { corto: string; largo: string }[] {
  // El 6 de diciembre de 2026 fue domingo: de ahí se cuentan los demás.
  return Array.from({ length: 7 }, (_, indice) => {
    const dia = mediodia(`2026-12-${String(6 + ((primerDia + indice) % 7)).padStart(2, "0")}`);
    return { corto: conMayuscula(SEMANA_CORTA.format(dia).replace(".", "")), largo: SEMANA_LARGA.format(dia) };
  });
}
