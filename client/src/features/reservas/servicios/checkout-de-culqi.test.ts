import { afterEach, expect, it, vi } from "vitest";
import { abrirCheckout, BIBLIOTECA_CHECKOUT, type ConfiguracionDeCheckout } from "./checkout-de-culqi";

class CheckoutDePrueba {
  static ultimo?: CheckoutDePrueba;
  token?: { id: string };
  error?: { user_message: string };
  culqi?: () => void;
  private marco?: HTMLIFrameElement;

  constructor(readonly llave: string, readonly configuracion: ConfiguracionDeCheckout) {
    CheckoutDePrueba.ultimo = this;
  }

  open() {
    this.marco = document.createElement("iframe");
    document.querySelector(this.configuracion.options.container)?.append(this.marco);
  }

  close() {
    this.marco?.remove();
  }
}

const pedido = { llave: "pk_test_publica", monto: "30.00", correo: "prueba@example.com", contenedorId: "checkout-prueba" };

function prepararContenedor() {
  const contenedor = document.createElement("div");
  contenedor.id = pedido.contenedorId;
  document.body.append(contenedor);
  return contenedor;
}

afterEach(() => {
  delete window.CulqiCheckout;
  document.body.replaceChildren();
  document.querySelectorAll(`script[src="${BIBLIOTECA_CHECKOUT}"]`).forEach((script) => script.remove());
});

it("carga una vez, abre solo tarjeta por 3000 céntimos y después solo Yape por el siguiente monto", async () => {
  prepararContenedor();
  const tarjeta = abrirCheckout({ ...pedido, medio: "TARJETA" });
  const script = document.querySelector(`script[src="${BIBLIOTECA_CHECKOUT}"]`)!;
  window.CulqiCheckout = CheckoutDePrueba;
  script.dispatchEvent(new Event("load"));
  await vi.waitFor(() => expect(document.querySelector("iframe")).not.toBeNull());

  const instancia = CheckoutDePrueba.ultimo!;
  expect(instancia.configuracion).toMatchObject({
    settings: { currency: "PEN", amount: 3000 },
    client: { email: pedido.correo },
    options: { modal: false, paymentMethods: { tarjeta: true, yape: false, billetera: false } },
  });
  instancia.token = { id: "tkn_test_tarjeta" };
  instancia.culqi?.();
  await expect(tarjeta).resolves.toEqual({ tipo: "token", id: "tkn_test_tarjeta" });

  const yape = abrirCheckout({ ...pedido, medio: "YAPE", monto: "14.70" });
  await vi.waitFor(() => expect(CheckoutDePrueba.ultimo).not.toBe(instancia));
  expect(document.querySelectorAll(`script[src="${BIBLIOTECA_CHECKOUT}"]`)).toHaveLength(1);
  expect(document.querySelectorAll("iframe")).toHaveLength(1);
  expect(CheckoutDePrueba.ultimo!.configuracion).toMatchObject({
    settings: { amount: 1470 },
    options: { paymentMethods: { tarjeta: false, yape: true } },
  });
  CheckoutDePrueba.ultimo!.error = { user_message: "Código vencido." };
  CheckoutDePrueba.ultimo!.culqi?.();
  await expect(yape).resolves.toEqual({ tipo: "error", mensaje: "Código vencido." });
  expect(document.querySelector("iframe")).toBeNull();
});

it("cierra sin token y evita dos instancias activas", async () => {
  const contenedor = prepararContenedor();
  window.CulqiCheckout = CheckoutDePrueba;
  const cancelar = new AbortController();
  const primera = abrirCheckout({ ...pedido, medio: "YAPE", senal: cancelar.signal });
  await vi.waitFor(() => expect(contenedor.querySelector("iframe")).not.toBeNull());
  await expect(abrirCheckout({ ...pedido, medio: "TARJETA" })).resolves.toMatchObject({ tipo: "error" });
  cancelar.abort();
  await expect(primera).resolves.toEqual({ tipo: "cerrado" });
  expect(contenedor.querySelector("iframe")).toBeNull();
});

it("reconoce cuando el propio formulario desaparece y devuelve cerrado", async () => {
  const contenedor = prepararContenedor();
  window.CulqiCheckout = CheckoutDePrueba;
  const resultado = abrirCheckout({ ...pedido, medio: "TARJETA" });
  await vi.waitFor(() => expect(contenedor.querySelector("iframe")).not.toBeNull());
  CheckoutDePrueba.ultimo!.close();
  await expect(resultado).resolves.toEqual({ tipo: "cerrado" });
});

it("avisa si el script no carga, para que el QR siga disponible", async () => {
  prepararContenedor();
  const resultado = abrirCheckout({ ...pedido, medio: "TARJETA" });
  document.querySelector(`script[src="${BIBLIOTECA_CHECKOUT}"]`)!.dispatchEvent(new Event("error"));
  await expect(resultado).resolves.toEqual({ tipo: "error", mensaje: "No pudimos cargar el pago con tarjeta y Yape. Revisa tu conexión o paga con QR." });
});

it("sin QR, el aviso de carga fallida no sugiere pagar con QR", async () => {
  prepararContenedor();
  const resultado = abrirCheckout({ ...pedido, medio: "TARJETA", conQr: false });
  document.querySelector(`script[src="${BIBLIOTECA_CHECKOUT}"]`)!.dispatchEvent(new Event("error"));
  await expect(resultado).resolves.toEqual({ tipo: "error", mensaje: "No pudimos cargar el formulario de pago. Revisa tu conexión e inténtalo otra vez." });
});
