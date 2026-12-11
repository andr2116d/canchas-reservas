import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { botonCrearCuenta, campo, escribirElDni, llegarAlPasoDelContacto, llenarDatosValidos, mostrarRegistro } from "../pruebas/pantalla-de-registro";
import { registrarJugador } from "../servicios/registro.api";

const reemplazarRuta = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: reemplazarRuta }),
}));
vi.mock("../servicios/registro.api", () => ({ registrarJugador: vi.fn() }));
vi.mock("../servicios/consulta-de-dni.api", () => ({ consultarDni: vi.fn().mockResolvedValue({ tipo: "no-disponible" }) }));
vi.mock("@/compartido/desafio/desafio-anti-bots", () => import("../../../../test/compartido/desafio/desafio-anti-bots-de-prueba"));

const registrarJugadorSimulado = vi.mocked(registrarJugador);
const casillaLegal = () => screen.getByRole("checkbox", { name: /acepto los términos/i });

async function llenarYaceptar(persona: ReturnType<typeof mostrarRegistro>) {
  await llenarDatosValidos(persona);
  await persona.click(casillaLegal());
}

describe("RegistroDeJugador", () => {
  beforeEach(() => window.history.replaceState({}, "", "/registro"));
  afterEach(() => vi.clearAllMocks());

  it("muestra el título del registro sin el subtítulo", () => {
    mostrarRegistro();

    expect(screen.getByRole("heading", { name: "Crea tu cuenta de jugador" })).toBeVisible();
    expect(screen.queryByText(/te toma un minuto/i)).not.toBeInTheDocument();
  });

  it("ofrece iniciar sesión junto al título del formulario", () => {
    mostrarRegistro();

    const enlace = screen.getByRole("link", { name: "Inicia sesión" });
    const titulo = screen.getByRole("heading", { name: "Crea tu cuenta de jugador" });
    expect(screen.getByRole("main")).toContainElement(enlace);
    expect(enlace.compareDocumentPosition(titulo)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(enlace).toHaveAttribute("href", "/iniciar-sesion");
    expect(screen.queryByRole("banner")).toBeNull();
  });

  it("la marca lleva a la página principal, sin otro botón para salir", () => {
    mostrarRegistro();

    expect(screen.getByRole("link", { name: "La Previa, ir a la página principal" })).toHaveAttribute("href", "/");
    expect(screen.queryByRole("link", { name: "Volver a la página principal" })).toBeNull();
  });

  it("el enlace a iniciar sesión conserva el turno elegido", () => {
    window.history.replaceState({}, "", "/registro?cancha=3&fecha=2026-11-28&desde=19:00");
    mostrarRegistro();

    expect(screen.getByRole("link", { name: "Inicia sesión" })).toHaveAttribute(
      "href",
      "/iniciar-sesion?cancha=3&fecha=2026-11-28&desde=19%3A00",
    );
  });

  describe("campos obligatorios", () => {
    it("marca los campos obligatorios", () => {
      mostrarRegistro();

      for (const nombre of [
        "Nombres",
        "Apellidos",
        "Fecha de nacimiento",
        "Número de documento",
        "Celular",
        "Correo",
        "Contraseña",
      ]) {
        expect(campo(nombre)).toBeRequired();
      }
    });

    it("al continuar vacío señala cada campo del paso 1 y no avanza", async () => {
      const persona = mostrarRegistro();

      await persona.click(screen.getByRole("button", { name: "Continuar" }));

      expect(campo("Número de documento")).toHaveAccessibleDescription("Ingresa tu número de documento.");
      expect(campo("Fecha de nacimiento")).toHaveAccessibleDescription(expect.stringContaining("Ingresa tu fecha de nacimiento."));
      expect(campo("Número de documento")).toHaveFocus();
      expect(campo("Celular")).not.toBeVisible();
    });

    it("al enviar vacío el paso 2 señala sus campos y no envía nada", async () => {
      const persona = mostrarRegistro();
      await llegarAlPasoDelContacto(persona);

      await persona.click(botonCrearCuenta());

      expect(campo("Celular")).toHaveAccessibleDescription("Ingresa tu número de celular.");
      expect(registrarJugadorSimulado).not.toHaveBeenCalled();
    });
  });

  it("resume los términos y la privacidad en puntos cortos antes de aceptarlos", async () => {
    const persona = mostrarRegistro();
    await llegarAlPasoDelContacto(persona);

    await persona.click(screen.getByText("Leer términos y privacidad", { exact: true }));

    for (const punto of [
      "Tu cuenta es tuya",
      "Tu DNI se valida en la cancha",
      "Precio final, sin sorpresas",
      "Cancelar tiene reglas claras",
      "El material se cuida",
      "Si el local falla, eliges",
      "Tus datos, cifrados",
      "Tu DNI, solo para buscar",
      "Tú decides",
    ]) {
      expect(screen.getByRole("heading", { name: punto })).toBeVisible();
    }
    expect(screen.getByRole("link", { name: /política de cancelaciones/i })).toHaveAttribute("href", "/legal/cancelaciones");
    expect(screen.getByText(/redondeado a tu favor a 10 céntimos/)).toBeVisible();
  });

  describe("envío", () => {
    it("abre los documentos junto a la casilla y pide aceptar antes de enviar", async () => {
      const persona = mostrarRegistro();
      await llegarAlPasoDelContacto(persona);
      const leerDocumentos = screen.getByText("Leer términos y privacidad", { exact: true });
      const terminos = screen.getByText(/titular de la reserva debe tener 18 años/i);
      expect(terminos).not.toBeVisible();

      await persona.click(leerDocumentos);

      expect(terminos).toBeVisible();
      expect(screen.getByText(/usamos tus nombres, apellidos y documento/i)).toBeVisible();
      expect(screen.queryByText(/borrador para pruebas/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/versión 2026-12-04/i)).not.toBeInTheDocument();
      expect(screen.queryByText(/versión para publicación/i)).not.toBeInTheDocument();
      expect(screen.getByRole("link", { name: /términos completos/i })).toHaveAttribute("href", "/legal/terminos");
      expect(screen.getByRole("link", { name: /política de privacidad completa/i })).toHaveAttribute("href", "/legal/privacidad");
      for (const enlace of screen.getAllByRole("link", { name: /completos?|completa/i })) {
        expect(enlace).toHaveAttribute("target", "_blank");
        expect(enlace).toHaveAttribute("rel", "noopener noreferrer");
      }
      await persona.click(leerDocumentos);
      expect(terminos).not.toBeVisible();
      expect(casillaLegal()).not.toBeChecked();
      await persona.type(campo("Celular"), "987654321");
      await persona.type(campo("Correo"), "valeria@gmail.com");
      await persona.type(campo("Contraseña"), "pichanga10");

      await persona.click(botonCrearCuenta());

      expect(casillaLegal()).toHaveAccessibleDescription(/acepta los términos/i);
      expect(registrarJugadorSimulado).not.toHaveBeenCalled();
    });

    it("envía los datos y lleva al inicio del jugador", async () => {
      registrarJugadorSimulado.mockResolvedValue({ tipo: "registrado", nombres: "Valeria" });
      const persona = mostrarRegistro();
      await llenarYaceptar(persona);

      await persona.click(botonCrearCuenta());

      expect(registrarJugadorSimulado).toHaveBeenCalledWith({
        nombres: "Valeria",
        apellidos: "León Paredes",
        fechaNacimiento: "1998-05-14",
        tipoDocumento: "DNI",
        numeroDocumento: "45678912",
        celular: "987654321",
        correo: "valeria@gmail.com",
        contrasena: "pichanga10",
        dorsal: "",
        versionLegalAceptada: "2026-12-11-2",
      });
      expect(reemplazarRuta).toHaveBeenCalledWith("/inicio");
    });

    it("un doble clic envía el registro una sola vez", async () => {
      registrarJugadorSimulado.mockReturnValue(new Promise(() => undefined));
      const persona = mostrarRegistro();
      await llenarYaceptar(persona);

      await persona.dblClick(botonCrearCuenta());

      expect(registrarJugadorSimulado).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("button", { name: "Creando tu cuenta…" })).toBeDisabled();
    });

    it("ignora un destino puesto en la dirección y lleva al inicio", async () => {
      window.history.replaceState({}, "", "/registro?siguiente=/reservar/la-popular");
      registrarJugadorSimulado.mockResolvedValue({ tipo: "registrado", nombres: "Valeria" });
      const persona = mostrarRegistro();
      await llenarYaceptar(persona);

      await persona.click(botonCrearCuenta());

      expect(reemplazarRuta).toHaveBeenCalledWith("/inicio");
    });

    it("con un turno elegido en la dirección, al crear la cuenta vuelve a confirmarlo", async () => {
      window.history.replaceState({}, "", "/registro?cancha=3&fecha=2026-11-28&desde=19:00");
      registrarJugadorSimulado.mockResolvedValue({ tipo: "registrado", nombres: "Valeria" });
      const persona = mostrarRegistro();
      await llenarYaceptar(persona);

      await persona.click(botonCrearCuenta());

      expect(reemplazarRuta).toHaveBeenCalledWith("/inicio/reservar/confirmar?cancha=3&fecha=2026-11-28&desde=19%3A00");
    });

    it("muestra junto al campo que ya existe una cuenta con ese correo", async () => {
      registrarJugadorSimulado.mockResolvedValue({
        tipo: "datos-rechazados",
        errores: { correo: "Ya existe una cuenta con este correo." },
      });
      const persona = mostrarRegistro();
      await llenarYaceptar(persona);

      await persona.click(botonCrearCuenta());

      expect(campo("Correo")).toHaveAccessibleDescription(
        "Ya existe una cuenta con este correo.",
      );
      expect(campo("Correo")).toHaveFocus();
      expect(reemplazarRuta).not.toHaveBeenCalled();
    });

    it("muestra el aviso general cuando el server rechaza el intento", async () => {
      registrarJugadorSimulado.mockResolvedValue({
        tipo: "error",
        mensaje: "Hubo demasiados intentos. Espera un momento y vuelve a intentarlo.",
      });
      const persona = mostrarRegistro();
      await llenarYaceptar(persona);

      await persona.click(botonCrearCuenta());

      expect(screen.getByRole("alert")).toHaveTextContent(
        "Hubo demasiados intentos. Espera un momento y vuelve a intentarlo.",
      );
    });
  });

  describe("ayudas", () => {
    it("permite mostrar y ocultar la contraseña", async () => {
      const persona = mostrarRegistro();
      await llegarAlPasoDelContacto(persona);

      await persona.click(screen.getByRole("button", { name: "Mostrar contraseña" }));
      expect(campo("Contraseña")).toHaveAttribute("type", "text");

      await persona.click(screen.getByRole("button", { name: "Ocultar contraseña" }));
      expect(campo("Contraseña")).toHaveAttribute("type", "password");
    });

    it("el dorsal es opcional y lo dice en su etiqueta", () => {
      mostrarRegistro();

      expect(campo("Dorsal")).not.toBeRequired();
      expect(screen.getByText("(opcional)")).toBeVisible();
    });

    it("muestra en la ficha el dorsal elegido", async () => {
      const persona = mostrarRegistro();

      await persona.type(campo("Dorsal"), "10");

      expect(screen.getByTestId("ficha-dorsal")).toHaveTextContent("10");
    });

    it("informa en la casilla de aceptación los avisos por correo y WhatsApp de La Previa", async () => {
      const persona = mostrarRegistro();
      await llegarAlPasoDelContacto(persona);

      expect(casillaLegal().closest("label")).toHaveTextContent(
        /recibir avisos de mis reservas de La Previa por correo y WhatsApp \(puedo apagar WhatsApp en Mi cuenta\)/i,
      );
    });

    it("llena la ficha de jugador con el nombre mientras se escribe", async () => {
      const persona = mostrarRegistro();

      await escribirElDni(persona);
      await persona.type(campo("Nombres"), "Valeria");

      expect(screen.getByTestId("ficha-nombres")).toHaveTextContent("Valeria");
    });
  });
});
