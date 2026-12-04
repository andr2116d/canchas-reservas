import { expect, type Page } from "@playwright/test";

const DIA_LARGO = new Intl.DateTimeFormat("es-PE", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

/** Una fecha `AAAA-MM-DD` como la nombra la tira de días: «sábado, 5 de diciembre». */
export const diaLargo = (fecha: string) => DIA_LARGO.format(new Date(`${fecha}T00:00:00Z`));

export const mapa = (pagina: Page) => pagina.getByRole("table", { name: "Mapa de turnos" });
export const fila = (pagina: Page, hora: string) => mapa(pagina).getByRole("row").filter({ has: pagina.getByRole("rowheader", { name: new RegExp(`^${hora}`) }) });
export const celda = (pagina: Page, cancha: string, hora: string) => mapa(pagina).getByLabel(new RegExp(`^${cancha}, de ${hora} a`));
export const tuTurno = (pagina: Page) => pagina.getByRole("complementary", { name: "Tu turno" });

/** Abre el mapa y avanza por la tira de días hasta elegir la fecha dada. */
export async function abrirElDia(pagina: Page, fecha: string, ruta = "/") {
  await pagina.goto(ruta);
  const dia = pagina.getByRole("group", { name: "Fecha" }).getByRole("button", { name: diaLargo(fecha), exact: true });
  const siguientes = pagina.getByRole("button", { name: "Días siguientes" });
  await expect(siguientes).toBeVisible({ timeout: 15_000 });
  while (!(await dia.isVisible())) await siguientes.click();
  await dia.click();
  await expect(dia).toHaveAttribute("aria-pressed", "true");
  await expect(mapa(pagina)).toBeVisible({ timeout: 15_000 });
}

/** «Reservar» en ese día, ese tipo y esa hora, como lo deja el panel de la portada. */
export async function abrirLaHora(pagina: Page, fecha: string, desde: string, tipo = "FUTBOL_5") {
  await pagina.goto(`/reservar?fecha=${fecha}&tipo=${tipo}&desde=${encodeURIComponent(desde)}`);
  await expect(canchasALaHora(pagina, desde)).toBeVisible({ timeout: 15_000 });
}

export const canchasALaHora = (pagina: Page, desde: string) => pagina.getByRole("group", { name: `Canchas a las ${desde}` });
export const horaDeInicio = (pagina: Page, desde: string) => pagina.getByRole("group", { name: "Hora de inicio" }).getByRole("button", { name: new RegExp(`^${desde} a`) });

/** Muestra también las canchas que no están libres a esa hora, si están plegadas. */
export async function verTodasLasCanchas(pagina: Page, desde: string) {
  const verTodas = canchasALaHora(pagina, desde).getByRole("button", { name: /^Ver también/ });
  if (await verTodas.isVisible()) await verTodas.click();
}

/** La ficha de una cancha a esa hora; su nombre accesible dice su estado: «Disp Uno, pendiente». */
export const cancha = (pagina: Page, nombre: string, desde: string) => canchasALaHora(pagina, desde).getByRole("button", { name: new RegExp(`^${nombre}, `) });

/** Toca una cancha centrándola antes: en el celular, la barra fija de «Tu turno» tapa el pie de la pantalla. */
export async function elegirCancha(pagina: Page, nombre: string, desde: string) {
  const ficha = cancha(pagina, nombre, desde);
  await ficha.evaluate((elemento) => elemento.scrollIntoView({ block: "center" }));
  await ficha.click();
}
