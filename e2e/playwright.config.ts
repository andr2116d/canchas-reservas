import { defineConfig, devices } from "@playwright/test";
import { config as cargarEntorno } from "dotenv";
import { DOMINIO_DE_PRUEBA } from "./soporte/personal-de-prueba";

// La API y la web de pruebas usan puertos propios y la base `_pruebas`,
// para no chocar con el entorno de desarrollo ni tocar sus datos. Para correr dos
// tandas a la vez, la otra usa `E2E_PUERTO_WEB` (y los dos siguientes) y otra base en `DATABASE_URL`.
cargarEntorno({ path: "../server/.env", quiet: true });
const PUERTO_WEB = Number(process.env.E2E_PUERTO_WEB ?? 3100);
const PUERTO_API = PUERTO_WEB + 1;
const PUERTO_APISPERU = PUERTO_WEB + 2;
const TOKEN_DE_APISPERU = "token-e2e";
const baseDePruebas = new URL(process.env.DATABASE_URL ?? "");
baseDePruebas.pathname = `${baseDePruebas.pathname.replace(/_pruebas$/, "")}_pruebas`;

const DISPONIBILIDAD = /pruebas\/disponibilidad\/.*\.spec\.ts/;
const RESERVAS = /pruebas\/reservas\/.*\.spec\.ts/;
const AGENDA = /pruebas\/agenda\/.*\.spec\.ts/;
const RECEPCION = /pruebas\/recepcion\/.*\.spec\.ts/;
const VENCIMIENTOS = /pruebas\/vencimientos\/.*\.spec\.ts/;
const HORARIO_CON_RESERVAS = /pruebas\/horario-con-reservas\/.*\.spec\.ts/;
const DASHBOARD = /pruebas\/reportes\/dashboard\.spec\.ts/;
// Contra el sandbox de Culqi solo si se pide: E2E_CULQI=1 npx playwright test --project culqi.
const CULQI = /pruebas\/pasarela-culqi\/.*\.spec\.ts/;
const SIN_QR = /pruebas\/sin-qr\/.*\.spec\.ts/;
const CONTRA_CULQI = Boolean(process.env.E2E_CULQI);
const MODO_SIN_QR = process.env.PAGO_CON_QR_E2E === "desactivado";
if (CONTRA_CULQI && (!process.env.CULQI_LLAVE_PUBLICA?.startsWith("pk_test_") || !process.env.CULQI_LLAVE_PRIVADA?.startsWith("sk_test_")))
  throw new Error("Las pruebas de Culqi requieren llaves de integración, nunca llaves de producción.");
const FORMULARIO_DE_CULQI = process.env.CULQI_FORMULARIO_E2E ?? "checkout-custom";

export default defineConfig({
  testDir: "./pruebas",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${PUERTO_WEB}`,
    // Con la preferencia de cookies ya elegida el aviso no tapa la pantalla; la prueba del aviso la quita.
    storageState: {
      cookies: [{ name: "preferencia_de_cookies", value: "necesarias", domain: "localhost", path: "/", expires: -1, httpOnly: false, secure: false, sameSite: "Lax" }],
      origins: [],
    },
    locale: "es-PE",
    trace: "retain-on-failure",
  },
  // Los proyectos que cambian reglas del local corren en serie, después de escritorio y celular.
  projects: [
    { name: "escritorio", use: { ...devices["Desktop Chrome"] }, testIgnore: [DISPONIBILIDAD, RESERVAS, AGENDA, RECEPCION, VENCIMIENTOS, HORARIO_CON_RESERVAS, DASHBOARD, CULQI, SIN_QR] },
    { name: "celular", use: { ...devices["Pixel 7"] }, testIgnore: [DISPONIBILIDAD, RESERVAS, AGENDA, RECEPCION, VENCIMIENTOS, HORARIO_CON_RESERVAS, DASHBOARD, CULQI, SIN_QR] },
    {
      name: "disponibilidad-escritorio",
      use: { ...devices["Desktop Chrome"] },
      testMatch: DISPONIBILIDAD,
      dependencies: ["escritorio", "celular"],
    },
    {
      name: "disponibilidad-celular",
      use: { ...devices["Pixel 7"] },
      testMatch: DISPONIBILIDAD,
      dependencies: ["disponibilidad-escritorio"],
    },
    {
      name: "reservas-escritorio",
      use: { ...devices["Desktop Chrome"] },
      testMatch: RESERVAS,
      dependencies: ["disponibilidad-celular"],
    },
    {
      name: "reservas-celular",
      use: { ...devices["Pixel 7"] },
      testMatch: RESERVAS,
      dependencies: ["reservas-escritorio"],
    },
    {
      name: "agenda-escritorio",
      use: { ...devices["Desktop Chrome"] },
      testMatch: AGENDA,
      dependencies: ["reservas-celular"],
    },
    {
      name: "agenda-celular",
      use: { ...devices["Pixel 7"] },
      testMatch: AGENDA,
      dependencies: ["agenda-escritorio"],
    },
    {
      name: "recepcion-escritorio",
      use: { ...devices["Desktop Chrome"] },
      testMatch: RECEPCION,
      fullyParallel: false,
      workers: 1,
      dependencies: ["agenda-celular"],
    },
    {
      name: "recepcion-celular",
      use: { ...devices["Pixel 7"] },
      testMatch: RECEPCION,
      fullyParallel: false,
      workers: 1,
      dependencies: ["recepcion-escritorio"],
    },
    {
      name: "vencimientos-escritorio",
      use: { ...devices["Desktop Chrome"] },
      testMatch: VENCIMIENTOS,
      dependencies: ["recepcion-celular"],
    },
    {
      name: "vencimientos-celular",
      use: { ...devices["Pixel 7"] },
      testMatch: VENCIMIENTOS,
      dependencies: ["vencimientos-escritorio"],
    },
    // Cambiar el horario con reservas es de administración y corre una sola vez en escritorio.
    {
      name: "horario-con-reservas",
      use: { ...devices["Desktop Chrome"] },
      testMatch: HORARIO_CON_RESERVAS,
      dependencies: ["vencimientos-celular"],
    },
    {
      // El fixture del dashboard configura la regla global de cancelación.
      name: "dashboard-escritorio",
      use: { ...devices["Desktop Chrome"] },
      testMatch: DASHBOARD,
      dependencies: ["horario-con-reservas"],
    },
    {
      name: "dashboard-celular",
      use: { ...devices["Pixel 7"] },
      testMatch: DASHBOARD,
      dependencies: ["dashboard-escritorio"],
    },
    ...(CONTRA_CULQI ? [{ name: "culqi", use: { ...devices["Desktop Chrome"] }, testMatch: CULQI, fullyParallel: false, workers: 1 }] : []),
    ...(MODO_SIN_QR
      ? [
          { name: "sin-qr-escritorio", use: { ...devices["Desktop Chrome"] }, testMatch: SIN_QR, fullyParallel: false, workers: 1 },
          { name: "sin-qr-celular", use: { ...devices["Pixel 7"] }, testMatch: SIN_QR, fullyParallel: false, workers: 1, dependencies: ["sin-qr-escritorio"] },
        ]
      : []),
  ],
  webServer: [
    {
      command: "node soporte/apisperu-de-prueba.mjs",
      url: `http://localhost:${PUERTO_APISPERU}/salud`,
      env: { PUERTO_APISPERU: String(PUERTO_APISPERU), APISPERU_TOKEN: TOKEN_DE_APISPERU },
      reuseExistingServer: false,
    },
    {
      command: "npm run db:preparar-pruebas -w server && npm run start -w server",
      cwd: "..",
      url: `http://localhost:${PUERTO_API}/api/cuenta`,
      env: {
        PORT: String(PUERTO_API),
        DATABASE_URL: baseDePruebas.toString(),
        NODE_ENV: "test",
        EVIDENCIAS_S3_BUCKET: "laprevia-evidencias-pruebas",
        DOMINIO_CORPORATIVO: DOMINIO_DE_PRUEBA,
        // Todas las pruebas registran desde la misma IP.
        LIMITE_REGISTROS_POR_HORA: "1000",
        LIMITE_INICIOS_POR_IP: "1000",
        LIMITE_GENERAL_POR_MINUTO: "100000",
        LIMITE_HOJAS_POR_HORA: "1000",
        LIMITE_HOJAS_POR_DIA: "1000",
        LIMITE_DESAFIOS_POR_MINUTO: "1000",
        // El desafío anti-bots se resuelve al instante en las pruebas.
        COSTO_DEL_DESAFIO: "1",
        // Los nombres de un DNI salen del servidor que hace de APIs Perú.
        CONSULTA_DE_DNI: "apisperu",
        APISPERU_URL: `http://localhost:${PUERTO_APISPERU}/api/v1`,
        APISPERU_TOKEN: TOKEN_DE_APISPERU,
        LIMITE_CONSULTAS_DE_DNI_POR_HORA: "1000",
        LIMITE_CONSULTAS_DE_DNI_POR_DIA: "100000",
        LIMITE_CONSULTAS_DE_RUC_POR_HORA: "1000",
        LIMITE_CONSULTAS_DE_RUC_POR_DIA: "100000",
        LIMITE_RECUPERACIONES_POR_HORA: "1000",
        LIMITE_COBROS_POR_IP: "1000",
        // Las demás pruebas usan la pasarela de demostración.
        PASARELA_DE_PAGOS: CONTRA_CULQI ? "culqi" : "demostracion",
        CULQI_FORMULARIO: CONTRA_CULQI ? FORMULARIO_DE_CULQI : "propio",
        PAGO_CON_QR: MODO_SIN_QR ? "desactivado" : "activado",
        // Los enlaces de los correos apuntan a la web de pruebas.
        URL_PUBLICA: `http://localhost:${PUERTO_WEB}`,
        // WhatsApp nunca sale de las pruebas: se registra sin enviar.
        WHATSAPP_MODO: "registro",
        WHATSAPP_DESTINO_DE_PRUEBA: "",
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      command: `npm run build -w client && npm run start -w client -- --port ${PUERTO_WEB}`,
      cwd: "..",
      url: `http://localhost:${PUERTO_WEB}/registro`,
      env: {
        API_URL: `http://localhost:${PUERTO_API}`,
        CARPETA_DE_BUILD: ".next-e2e",
        DOMINIO_CORPORATIVO: DOMINIO_DE_PRUEBA,
      },
      reuseExistingServer: false,
      timeout: 180_000,
    },
  ],
});
