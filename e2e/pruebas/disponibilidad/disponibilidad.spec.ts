import { type Browser, expect, type Page, test } from "@playwright/test";
import { guardarReserva } from "../../soporte/base-de-pruebas";
import { registrarPorApi } from "../../soporte/jugador-de-prueba";
import { type CanchasDelLocal, fechaDeLima, prepararElLocal } from "../../soporte/local-de-prueba";
import { abrirLaHora, cancha, canchasALaHora, diaLargo, elegirCancha, horaDeInicio, tuTurno } from "../../soporte/mapa-de-prueba";
import { entrarComoAdministrador } from "../../soporte/sesiones-de-prueba";

// Esta prueba es dueña del horario, las tarifas y las canchas «Disp»: corre al final y en orden.
test.describe.configure({ mode: "serial" });

const MANANA = fechaDeLima(1);
let canchas: CanchasDelLocal;

async function comoAdministrador(navegador: Browser, trabajo: (admin: Page) => Promise<void>) {
  const contexto = await navegador.newContext();
  const admin = await contexto.newPage();
  await entrarComoAdministrador(admin);
  await trabajo(admin);
  await contexto.close();
}

async function bloquear(admin: Page, canchaId: number, desde: string, hasta: string) {
  const respuesta = await admin.request.post("/api/bloqueos", {
    data: { canchaIds: [canchaId], tipo: "PROGRAMADO", desdeAhora: false, desdeFecha: MANANA, desdeHora: desde, hastaFecha: MANANA, hastaHora: hasta, motivo: "Cambio de redes" },
  });
  // Al repetir la prueba en otro proyecto, el bloqueo ya existe.
  expect([201, 409]).toContain(respuesta.status());
}

test.beforeAll(async ({ browser }) => {
  canchas = await prepararElLocal(browser);
  await guardarReserva(canchas["Disp Uno"], MANANA, "08:30", "pendiente_de_validacion");
  await guardarReserva(canchas["Disp Uno"], MANANA, "09:30", "confirmada");
  await comoAdministrador(browser, (admin) => bloquear(admin, canchas["Disp Uno"], "10:30", "11:30"));
});


/** Abre «Reservar» mañana a esa hora. */
const abrirManana = (pagina: Page, desde: string) => abrirLaHora(pagina, MANANA, desde);
const cambiarHorario = (pagina: Page) => pagina.getByRole("button", { name: "Cambiar horario" });

test("cualquiera, sin iniciar sesión, elige una fecha y ve las canchas activas con los turnos del día", async ({ page }) => {
  await page.goto(`/reservar?fecha=${MANANA}&tipo=FUTBOL_5`);
  await expect(horaDeInicio(page, "22:30")).toBeVisible();
  await expect(horaDeInicio(page, "00:30")).toBeVisible();
  await expect(tuTurno(page)).toHaveCount(0);
  await horaDeInicio(page, "19:30").click();

  await expect(cancha(page, "Disp Uno", "19:30")).toHaveAccessibleName("Disp Uno, libre");
  await expect(cancha(page, "Disp Dos", "19:30")).toHaveAccessibleName("Disp Dos, sin luz");
  await expect(page.getByRole("heading", { name: "Elige la cancha" })).toBeFocused();
  await expect(horaDeInicio(page, "19:30")).toHaveCount(0);
  await cambiarHorario(page).click();
  await expect(horaDeInicio(page, "19:30")).toHaveAttribute("aria-pressed", "true");
  await horaDeInicio(page, "12:30").click();
  await expect(canchasALaHora(page, "12:30")).toBeVisible();
  await expect(tuTurno(page)).toContainText("12:30–13:30");
});

test("cada turno se ve libre, pendiente, ocupado o en mantenimiento, sin decir de quién ni por qué", async ({ page }) => {
  for (const [desde, estado] of [["08:30", "pendiente"], ["09:30", "ocupado"], ["10:30", "mantenimiento"], ["11:30", "libre"]]) {
    await abrirManana(page, desde);
    await expect(cancha(page, "Disp Uno", desde)).toHaveAccessibleName(`Disp Uno, ${estado}`);
  }
  await expect(page.getByText(/validación|Cambio de redes|Valeria/)).toHaveCount(0);
});

test("cada turno libre muestra su precio y el adelanto mínimo", async ({ page }) => {
  await abrirManana(page, "19:30");

  await cambiarHorario(page).click();
  await expect(horaDeInicio(page, "19:30")).toHaveAccessibleName(/· S\/ 80\.00 ·/);
  await horaDeInicio(page, "19:30").click();
  await elegirCancha(page, "Disp Uno", "19:30");
  await expect(tuTurno(page)).toContainText("S/ 80.00 precio final, con IGV");
  await expect(tuTurno(page)).toContainText("Separas con S/ 40.00");
});

test("no muestra canchas desactivadas ni turnos fuera del horario", async ({ page }) => {
  await abrirManana(page, "08:30");

  await expect(canchasALaHora(page, "08:30").getByRole("button", { name: /^Disp Apagada/ })).toHaveCount(0);
  await cambiarHorario(page).click();
  await expect(horaDeInicio(page, "08:30")).toBeVisible();
  await expect(horaDeInicio(page, "00:00")).toHaveCount(0);
  await expect(horaDeInicio(page, "23:30")).toHaveCount(0);
});

test("un tipo de cancha sin tarifa no deja elegir sus turnos y dice por qué", async ({ page }) => {
  await page.goto(`/reservar?fecha=${MANANA}&tipo=FUTBOL_5`);

  await page.getByRole("button", { name: /^Fútbol 7,/ }).click();

  await expect(page.getByText("Fútbol 7 todavía no tiene precio: sus turnos aún no se pueden reservar.")).toBeVisible();
});

test("no deja elegir turnos que ya empezaron ni fechas anteriores a hoy", async ({ page }) => {
  const [hora, minuto] = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Lima", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(new Date()).split(":").map(Number);
  const minutosEnLima = hora * 60 + minuto;
  test.skip(minutosEnLima < 60, "Antes de la 1:00 todavía no empezó ningún turno del día.");
  test.skip(minutosEnLima >= 22 * 60 + 30, "Desde las 22:30 ya empezaron todos los turnos del día y no quedan horas.");
  await page.goto("/reservar");

  await expect(page.getByText(/^Ya (empezó 1 turno|empezaron \d+ turnos) de hoy\.$/)).toBeVisible({ timeout: 15_000 });
  await expect(horaDeInicio(page, "00:30")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Días anteriores" })).toBeDisabled();
  expect((await page.request.get(`/api/disponibilidad?fecha=${fechaDeLima(-1)}`)).status()).toBe(400);
});

test("solo se pueden consultar fechas hasta 30 días hacia adelante", async ({ page }) => {
  await page.goto("/reservar");
  const siguientes = page.getByRole("button", { name: "Días siguientes" });

  while (await siguientes.isEnabled()) await siguientes.click();

  await expect(page.getByRole("group", { name: "Fecha" }).getByRole("button").filter({ hasText: String(Number(fechaDeLima(30).slice(8))) }).last()).toBeVisible();
  const lejos = await page.request.get(`/api/disponibilidad?fecha=${fechaDeLima(31)}`);
  expect(lejos.status()).toBe(400);
  expect((await lejos.json()).errores.fecha).toBe("Solo se pueden consultar los próximos 30 días.");
});

test("reservar se actualiza sin recargar en menos de 10 segundos", async ({ page, browser, isMobile }) => {
  test.skip(isMobile, "El cambio lo hace administración una sola vez.");
  await abrirManana(page, "14:30");
  await expect(cancha(page, "Disp Dos", "14:30")).toHaveAccessibleName("Disp Dos, libre");

  await comoAdministrador(browser, (admin) => bloquear(admin, canchas["Disp Dos"], "14:30", "15:30"));

  await expect(cancha(page, "Disp Dos", "14:30")).toHaveAccessibleName("Disp Dos, mantenimiento", { timeout: 10_000 });
});

test("en el celular se ve y se usa sin salirse de la pantalla", async ({ page, isMobile }) => {
  test.skip(!isMobile, "Solo en celular.");
  await abrirManana(page, "12:30");

  const [ancho, visible] = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(ancho).toBeLessThanOrEqual(visible);
  await elegirCancha(page, "Disp Uno", "12:30");
  await expect(tuTurno(page)).toBeInViewport();
  const ingresar = tuTurno(page).getByRole("link", { name: "Ingresar para reservar" });
  const crear = tuTurno(page).getByRole("link", { name: "Crear cuenta", exact: true });
  await expect(ingresar).toBeInViewport();
  await expect(crear).toBeInViewport();
  const [primario, secundario] = await Promise.all([ingresar.boundingBox(), crear.boundingBox()]);
  expect(primario?.y).toBe(secundario?.y);
  expect(primario?.height).toBe(secundario?.height);
});

test("el jugador ve los turnos dentro de la misma web, con su cuenta en la barra", async ({ page }) => {
  await registrarPorApi(page.request);

  await page.goto("/");
  await expect(page.getByRole("link", { name: "Ir a mi panel" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Mi cuenta" })).toBeVisible();
  await abrirManana(page, "19:30");
  await elegirCancha(page, "Disp Uno", "19:30");

  await expect(tuTurno(page).getByRole("link", { name: "Reservar Disp Uno · 19:30–20:30" })).toBeVisible();
  await expect(tuTurno(page).getByRole("link", { name: "Ingresar para reservar" })).toHaveCount(0);
});

/** Usa la hora de la página principal y comprueba la selección que muestra el paso 1. */
async function pasarDesdeArmaTuPartido(pagina: Page, fecha: string, desde: string) {
  const panel = pagina.getByRole("form", { name: "Arma tu partido" });
  await panel.getByRole("group", { name: "Día" }).getByRole("button", { name: diaLargo(fecha) }).click();
  await panel.getByRole("button", { name: /^De día/ }).click();
  await panel.getByRole("button", { name: new RegExp(`^${desde}, \\d+ libres?$`) }).click();
  await panel.getByRole("link", { name: "Elegir cancha" }).click();

  await expect(pagina).toHaveURL(new RegExp(`/reservar\\?fecha=${fecha}&tipo=FUTBOL_5&desde=${encodeURIComponent(desde)}`));
  await expect(canchasALaHora(pagina, desde)).toBeVisible();
  await expect(cambiarHorario(pagina)).toBeVisible();
  await expect(horaDeInicio(pagina, desde)).toHaveCount(0);
}

async function cambiarLaHora(pagina: Page, fecha: string, anterior: string, nueva: string) {
  await cambiarHorario(pagina).click();
  await expect(pagina.getByRole("group", { name: "Fecha" }).getByRole("button", { name: diaLargo(fecha) })).toHaveAttribute("aria-pressed", "true");
  await expect(horaDeInicio(pagina, anterior)).toHaveAttribute("aria-pressed", "true");
  await horaDeInicio(pagina, nueva).click();
  await expect(canchasALaHora(pagina, nueva)).toBeVisible();
}

test("Arma tu partido conserva el día y la hora al volver a una página de reservas ya visitada", async ({ page }) => {
  await page.goto("/");
  await pasarDesdeArmaTuPartido(page, MANANA, "11:30");
  await cambiarLaHora(page, MANANA, "11:30", "13:30");
  const inicio = page.getByRole("banner").getByRole("link", { name: /La Previa/ }).first();

  await inicio.click();
  await pasarDesdeArmaTuPartido(page, fechaDeLima(2), "12:30");
  await cambiarLaHora(page, fechaDeLima(2), "12:30", "14:30");
  await inicio.click();
  await pasarDesdeArmaTuPartido(page, fechaDeLima(2), "12:30");
});

test("Arma tu partido espera los horarios del nuevo día antes de dejar avanzar", async ({ page }) => {
  const nuevoDia = fechaDeLima(2);
  const dejarPasar = Promise.withResolvers<void>();
  await page.route(`**/api/disponibilidad?fecha=${nuevoDia}`, async (ruta) => {
    await dejarPasar.promise;
    await ruta.continue();
  });
  try {
    await page.goto("/");
    const panel = page.getByRole("form", { name: "Arma tu partido" });
    const dias = panel.getByRole("group", { name: "Día" });
    await dias.getByRole("button", { name: diaLargo(MANANA) }).click();
    await panel.getByRole("button", { name: /^De día/ }).click();
    const hora = panel.getByRole("button", { name: /^11:30, \d+ libres?$/ });
    await expect(hora).toBeEnabled();

    const dia = dias.getByRole("button", { name: diaLargo(nuevoDia) });
    await dia.click();
    await expect(dia).toHaveAttribute("aria-pressed", "true");
    await expect(hora).toBeDisabled();
    await expect(panel.getByRole("link", { name: "Elegir cancha" })).toHaveCount(0);
  } finally {
    dejarPasar.resolve();
  }
  await pasarDesdeArmaTuPartido(page, nuevoDia, "11:30");
});

test("sin sesión, la tarjeta abre el ingreso sobre la página principal y lleva al mismo turno al entrar", async ({ page, browser }) => {
  const contexto = await browser.newContext();
  const jugador = await registrarPorApi(contexto.request);
  await contexto.close();
  await page.goto("/");
  const panel = page.getByRole("form", { name: "Arma tu partido" });
  await panel.getByRole("group", { name: "Día" }).getByRole("button", { name: diaLargo(MANANA) }).click();
  await panel.getByRole("button", { name: /^De noche/ }).click();
  await panel.getByRole("button", { name: /^20:30, \d+ libres?$/ }).click();

  await expect(panel).toContainText("a las 20:30");
  const plano = page.getByRole("list", { name: "Canchas de fútbol 5 a las 20:30" });
  await plano.getByRole("button", { name: "Disp Uno: libre a las 20:30" }).click();
  await page.getByRole("article", { name: "Disp Uno" }).getByRole("link", { name: "Reservar Disp Uno" }).click();

  const ventana = page.getByRole("dialog", { name: "Inicia sesión" });
  await expect(ventana).toBeVisible();
  await expect(page.getByRole("heading", { name: "El local, desde arriba." })).toBeAttached();
  await expect(ventana.getByRole("region", { name: "Tu turno te espera" })).toContainText("Disp Uno");
  await ventana.getByLabel("Correo").fill(jugador.correo);
  await ventana.getByLabel("Contraseña", { exact: true }).fill(jugador.contrasena);
  await ventana.getByRole("button", { name: "Iniciar sesión" }).click();
  await expect(page.getByRole("button", { name: "Separar Disp Uno · 20:30–21:30" })).toBeVisible({ timeout: 20_000 });
});

test("con sesión, la tarjeta abre el paso 2 y volver deja la misma cancha libre y elegida", async ({ page, browser }) => {
  await registrarPorApi(page.request);
  await page.goto("/");
  const panel = page.getByRole("form", { name: "Arma tu partido" });
  await panel.getByRole("group", { name: "Día" }).getByRole("button", { name: diaLargo(MANANA) }).click();
  await panel.getByRole("button", { name: /^De día/ }).click();
  await panel.getByRole("button", { name: /^11:30, \d+ libres?$/ }).click();
  await page.getByRole("button", { name: "Disp Dos, solo de día: libre a las 11:30" }).click();
  await page.getByRole("article", { name: "Disp Dos" }).getByRole("link", { name: "Reservar Disp Dos" }).click();

  await expect(page.getByRole("heading", { name: "Tu pase al partido" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Separar Disp Dos · 11:30–12:30" })).toBeVisible();
  const visitante = await browser.newPage();
  await abrirManana(visitante, "11:30");
  await expect(cancha(visitante, "Disp Dos", "11:30")).toHaveAccessibleName("Disp Dos, libre");
  await visitante.close();

  await page.getByRole("link", { name: /Cambiar turno/ }).click();
  await expect(page).toHaveURL(`/reservar?fecha=${MANANA}&tipo=FUTBOL_5&desde=11%3A30&cancha=${canchas["Disp Dos"]}`);
  await expect(cancha(page, "Disp Dos", "11:30")).toHaveAttribute("aria-pressed", "true");
  await expect(tuTurno(page).getByRole("link", { name: "Reservar Disp Dos · 11:30–12:30" })).toBeVisible();
  await cambiarLaHora(page, MANANA, "11:30", "11:30");
  await expect(cancha(page, "Disp Dos", "11:30")).toHaveAttribute("aria-pressed", "true");
});

test("las flechas del plano cambian la hora también en el panel", async ({ page }) => {
  await page.goto("/");
  const panel = page.getByRole("form", { name: "Arma tu partido" });
  await panel.getByRole("group", { name: "Día" }).getByRole("button", { name: diaLargo(MANANA) }).click();
  await panel.getByRole("button", { name: /^De noche/ }).click();
  await panel.getByRole("button", { name: /^20:30, \d+ libres?$/ }).click();

  await page.getByRole("button", { name: "Hora siguiente" }).click();

  await expect(page.getByRole("status", { name: "Hora que se ve en el plano" })).toContainText("21:30");
  await expect(panel).toContainText("a las 21:30");
  await expect(page.getByRole("list", { name: "Canchas de fútbol 5 a las 21:30" })).toBeVisible();
});

test("una cancha sin luz no se reserva de noche en el plano y su tarjeta dice por qué", async ({ page }) => {
  await page.goto("/");
  const panel = page.getByRole("form", { name: "Arma tu partido" });
  await panel.getByRole("group", { name: "Día" }).getByRole("button", { name: diaLargo(MANANA) }).click();
  await panel.getByRole("button", { name: /^De noche/ }).click();
  await panel.getByRole("button", { name: /^20:30, \d+ libres?$/ }).click();

  const plano = page.getByRole("list", { name: "Canchas de fútbol 5 a las 20:30" });
  await plano.getByRole("button", { name: "Disp Dos, solo de día: sin luz a las 20:30" }).click();

  const tarjeta = page.getByRole("article", { name: "Disp Dos" });
  await expect(tarjeta).toContainText("No tiene luz para jugar de noche: se reserva solo de día.");
  await expect(tarjeta.getByRole("link")).toHaveCount(0);
});
