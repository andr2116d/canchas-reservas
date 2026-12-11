import { expect, type Page, test } from "@playwright/test";
import { DOMINIO_DE_PRUEBA } from "../../soporte/personal-de-prueba";
import {
  escribirElDni,
  type JugadorDePrueba,
  llenarRegistro,
  pasarAlContacto,
  registrarPorApi,
  unDniQueSeEncuentra,
  unJugadorNuevo,
} from "../../soporte/jugador-de-prueba";

// La etiqueta visible termina en asterisco; se busca por su comienzo.
const campo = (pagina: Page, nombre: string) => pagina.getByLabel(new RegExp(`^${nombre}`));
const aceptacionLegal = (pagina: Page) => pagina.getByRole("checkbox", { name: /acepto los términos/i });
const crearCuenta = (pagina: Page) => pagina.getByRole("button", { name: "Crear mi cuenta" });

/** Abre el registro con el paso 1 lleno y pasa al paso 2. */
async function abrirElPasoDelContacto(pagina: Page) {
  const jugador = unJugadorNuevo();
  await abrirRegistro(pagina);
  await escribirElDni(pagina, jugador.numeroDocumento);
  await campo(pagina, "Nombres").fill(jugador.nombres);
  await campo(pagina, "Apellidos").fill(jugador.apellidos);
  await campo(pagina, "Fecha de nacimiento").fill(jugador.fechaNacimiento);
  await pasarAlContacto(pagina);
}

/**
 * Abre el registro y espera a que el formulario esté activo, como haría una
 * persona: mientras la página se activa, los campos esperan deshabilitados.
 */
async function abrirRegistro(pagina: Page, ruta = "/registro") {
  await pagina.goto(ruta);
  await expect(campo(pagina, "Nombres")).toBeEnabled();
}

async function registrar(pagina: Page, jugador: JugadorDePrueba) {
  await abrirRegistro(pagina);
  await llenarRegistro(pagina, jugador);
  await aceptacionLegal(pagina).check();
  await crearCuenta(pagina).click();
}

test.describe("Registro de jugador", () => {
  test("el primer paso del registro cabe en la ventana habitual", async ({ page, isMobile }) => {
    if (!isMobile) await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/registro");
    const continuar = page.getByRole("button", { name: "Continuar" });
    await expect(continuar).toBeInViewport();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollHeight <= innerHeight)).toBe(true);
  });

  test("con un DNI que se encuentra llena los nombres bloqueados, deja corregirlos y la cuenta queda por validar", async ({ page }) => {
    const jugador = { ...unJugadorNuevo(), numeroDocumento: unDniQueSeEncuentra() };
    await abrirRegistro(page);

    await campo(page, "Número de documento").fill(jugador.numeroDocumento);

    await expect(campo(page, "Nombres")).toHaveValue("Valeria");
    await expect(campo(page, "Apellidos")).toHaveValue("Leon Paredes");
    await expect(campo(page, "Apellidos")).not.toBeEditable();
    await page.getByRole("checkbox", { name: /mis nombres no son estos/i }).check();
    await campo(page, "Apellidos").fill("León Paredes");
    await campo(page, "Fecha de nacimiento").fill(jugador.fechaNacimiento);
    await pasarAlContacto(page);
    await campo(page, "Celular").fill(jugador.celular);
    await campo(page, "Correo").fill(jugador.correo);
    await campo(page, "Contraseña").fill(jugador.contrasena);
    await aceptacionLegal(page).check();
    await crearCuenta(page).click();

    await expect(page).toHaveURL("/inicio");
    await page.goto("/inicio/cuenta");
    await expect(page.getByText("Valeria León Paredes")).toBeVisible();
    await expect(page.getByText("Por validar")).toBeVisible();
  });

  test("si no encuentra el DNI, los nombres se escriben a mano", async ({ page }) => {
    await abrirRegistro(page);

    await escribirElDni(page, unJugadorNuevo().numeroDocumento);

    await expect(page.getByText(/no encontramos tu dni/i)).toBeVisible();
    await expect(campo(page, "Nombres")).toHaveValue("");
  });

  test("crea la cuenta, deja la sesión iniciada y lleva al inicio", async ({ page }) => {
    await registrar(page, unJugadorNuevo());

    await expect(page).toHaveURL("/inicio");
    await expect(page.getByRole("heading", { name: "Hola, Valeria." })).toBeVisible();
  });

  test("ignora un destino puesto en la dirección y lleva al inicio", async ({ page }) => {
    await abrirRegistro(page, "/registro?siguiente=/reservar/la-popular");
    await llenarRegistro(page, unJugadorNuevo());

    await aceptacionLegal(page).check();
    await crearCuenta(page).click();

    await expect(page).toHaveURL("/inicio");
    await expect(page.getByRole("heading", { name: "Hola, Valeria." })).toBeVisible();
  });

  test("deja revisar los documentos y exige la aceptación antes de crear la cuenta", async ({ page }) => {
    await abrirRegistro(page);
    await llenarRegistro(page, unJugadorNuevo());
    const leerDocumentos = page.getByText("Leer términos y privacidad", { exact: true });
    const terminos = page.getByText(/el titular de la reserva debe tener 18 años/i);
    await expect(terminos).toBeHidden();
    await leerDocumentos.click();
    await expect(terminos).toBeVisible();
    await expect(page.getByText(/usamos tus nombres, apellidos y documento/i)).toBeVisible();
    await leerDocumentos.click();
    await expect(terminos).toBeHidden();
    await expect(aceptacionLegal(page)).not.toBeChecked();

    await crearCuenta(page).click();

    await expect(aceptacionLegal(page)).toHaveAccessibleDescription(/acepta los términos/i);
    await expect(page).toHaveURL("/registro");
    await aceptacionLegal(page).check();
    await crearCuenta(page).click();
    await expect(page).toHaveURL("/inicio");
  });

  test("avisa mientras se escribe, sin presionar el botón", async ({ page }) => {
    await abrirRegistro(page);

    await campo(page, "Número de documento").pressSequentially("4567");

    await expect(campo(page, "Número de documento")).toHaveAccessibleDescription(
      "El DNI debe tener 8 dígitos.",
    );
  });

  test("en el paso 2 avisa mientras se escribe que el celular empieza con 9", async ({ page }) => {
    await abrirElPasoDelContacto(page);

    await campo(page, "Celular").pressSequentially("044123456");

    await expect(campo(page, "Celular")).toHaveAccessibleDescription(
      "El celular debe empezar con 9.",
    );
  });

  test("no pasa al paso 2 con el paso 1 incompleto y vuelve atrás sin perder nada", async ({ page }) => {
    await abrirRegistro(page);
    await escribirElDni(page, unJugadorNuevo().numeroDocumento);

    await page.getByRole("button", { name: "Continuar" }).click();

    await expect(campo(page, "Nombres")).toHaveAccessibleDescription("Ingresa tus nombres.");
    await expect(campo(page, "Celular")).toBeHidden();
    await campo(page, "Nombres").fill("Valeria");
    await campo(page, "Apellidos").fill("León Paredes");
    await campo(page, "Fecha de nacimiento").fill("1998-05-14");
    await pasarAlContacto(page);
    await page.getByRole("button", { name: "Atrás" }).click();
    await expect(campo(page, "Nombres")).toHaveValue("Valeria");
  });

  test("avisa al escribir que el correo del personal del local no sirve para un jugador", async ({ page }) => {
    await abrirElPasoDelContacto(page);

    await campo(page, "Correo").pressSequentially(`valeria@${DOMINIO_DE_PRUEBA}`);
    await campo(page, "Celular").click();

    await expect(campo(page, "Correo")).toHaveAccessibleDescription(
      `Usa un correo personal: @${DOMINIO_DE_PRUEBA} es solo para el personal del local.`,
    );
  });

  test("con DNI y en el dorsal solo entran números, hasta 8 y 2", async ({ page }) => {
    await abrirRegistro(page);

    await campo(page, "Número de documento").pressSequentially("45A67B891234");
    await campo(page, "Dorsal").pressSequentially("1O a 234");

    await expect(campo(page, "Número de documento")).toHaveValue("45678912");
    await expect(campo(page, "Dorsal")).toHaveValue("12");
  });

  test("en el celular solo entran números, hasta 9", async ({ page }) => {
    await abrirElPasoDelContacto(page);

    await campo(page, "Celular").pressSequentially("98a76 54-3210");

    await expect(campo(page, "Celular")).toHaveValue("987654321");
  });

  test("con carné entran hasta 12 letras o números, y al volver a DNI se vacía", async ({ page }) => {
    await abrirRegistro(page);
    await page.getByText("Carné de extranjería").click();

    await campo(page, "Número de documento").pressSequentially("ab-1234567890123");
    await expect(campo(page, "Número de documento")).toHaveValue("AB1234567890");

    await page.getByText("DNI", { exact: true }).click();
    await expect(campo(page, "Número de documento")).toHaveValue("");
  });

  test("no deja crear la cuenta a un menor de 18 años", async ({ page }) => {
    await abrirRegistro(page);
    await escribirElDni(page, unJugadorNuevo().numeroDocumento);
    await campo(page, "Nombres").fill("Valeria");
    await campo(page, "Apellidos").fill("León Paredes");
    await campo(page, "Fecha de nacimiento").fill("2012-03-10");

    await page.getByRole("button", { name: "Continuar" }).click();

    await expect(campo(page, "Celular")).toBeHidden();
    await expect(campo(page, "Fecha de nacimiento")).toHaveAccessibleDescription(
      /Debes tener al menos 18 años para crear tu cuenta\./,
    );
    await expect(page).toHaveURL("/registro");
  });

  test("informa junto al campo que el documento ya tiene cuenta apenas se escribe", async ({ page, browser }) => {
    const titular = unJugadorNuevo();
    await registrar(page, titular);
    await expect(page).toHaveURL("/inicio");
    const otraPersona = await (await browser.newContext()).newPage();
    await abrirRegistro(otraPersona);

    await campo(otraPersona, "Número de documento").fill(titular.numeroDocumento);

    await expect(campo(otraPersona, "Número de documento")).toHaveAccessibleDescription(
      "Ya existe una cuenta con este documento.",
    );
    await expect(campo(otraPersona, "Nombres")).not.toBeEditable();
  });

  test("informa junto al campo que el correo ya tiene cuenta", async ({ page, browser }) => {
    const titular = unJugadorNuevo();
    await registrar(page, titular);
    await expect(page).toHaveURL("/inicio");
    const otraPersona = await (await browser.newContext()).newPage();

    await registrar(otraPersona, { ...unJugadorNuevo(), correo: titular.correo.toUpperCase() });

    await expect(campo(otraPersona, "Correo")).toHaveAccessibleDescription(
      "Ya existe una cuenta con este correo.",
    );
  });

  test("indica qué tan segura es la contraseña mientras se escribe", async ({ page }) => {
    await abrirElPasoDelContacto(page);

    await campo(page, "Contraseña").fill("123456789a");
    await expect(page.getByRole("status")).toContainText("Seguridad de la contraseña: Débil");

    await campo(page, "Contraseña").fill("Tq7#vR2!mZp9$Lw4");
    await expect(page.getByRole("status")).toContainText("Seguridad de la contraseña: Muy buena");
  });

  test("no aparece scroll horizontal, ni durante la animación ni en reposo", async ({ page }) => {
    const desbordeHorizontal = () =>
      page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

    for (const ruta of ["/registro", "/iniciar-sesion"]) {
      await page.goto(ruta);
      expect(await desbordeHorizontal()).toBe(0);
      await page.waitForTimeout(1000);
      expect(await desbordeHorizontal()).toBe(0);
    }
  });

  test("con la sesión abierta, el registro lleva al panel en vez de crear otra cuenta", async ({ page }) => {
    await registrarPorApi(page.request);

    await page.goto("/registro");

    await expect(page).toHaveURL("/inicio");
  });

  test("sin sesión, el inicio lleva a iniciar sesión", async ({ page }) => {
    await page.goto("/inicio");

    await expect(page).toHaveURL("/iniciar-sesion");
  });

  test("la sesión no es accesible desde JavaScript", async ({ page, context }) => {
    await registrar(page, unJugadorNuevo());
    await expect(page).toHaveURL("/inicio");

    const [cookie] = (await context.cookies()).filter(({ name }) => name === "sesion");

    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe("Lax");
    expect(await page.evaluate(() => document.cookie)).not.toContain("sesion=");
  });
});
