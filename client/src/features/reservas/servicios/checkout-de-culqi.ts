import { aCentimosExactos } from "@/compartido/dinero/redondeo";

export const BIBLIOTECA_CHECKOUT = "https://js.culqi.com/checkout-js";
const SIN_CHECKOUT = "No pudimos cargar el pago con tarjeta y Yape. Revisa tu conexión o paga con QR.";
const CERRADO = { tipo: "cerrado" } as const;
const NO_CARGO = { tipo: "error", mensaje: SIN_CHECKOUT } as const;
const ESPERA_DE_CARGA = 15_000;

export type MedioDeCheckout = "TARJETA" | "YAPE";
export type ResultadoDeCheckout = { tipo: "token"; id: string } | { tipo: "error"; mensaje: string } | typeof CERRADO;

interface PedidoDeCheckout {
  llave: string;
  medio: MedioDeCheckout;
  monto: string;
  correo: string;
  contenedorId: string;
  senal?: AbortSignal;
}

export interface ConfiguracionDeCheckout {
  settings: { title: string; currency: "PEN"; amount: number };
  client: { email: string };
  options: {
    lang: "es";
    modal: false;
    installments: false;
    container: string;
    paymentMethods: Record<string, boolean>;
    paymentMethodsSort: string[];
  };
  appearance: {
    hiddenCulqiLogo: boolean;
    hiddenBanner: boolean;
    hiddenEmail: boolean;
    buttonCardPayText: string;
    defaultStyle: Record<string, string>;
    variables: Record<string, string>;
    rules: Record<string, Record<string, string>>;
  };
}

interface Checkout {
  token?: { id?: string } | null;
  error?: { user_message?: string } | null;
  culqi?: () => void;
  open(): void | Promise<void>;
  close(): void;
}

type ConstructorDeCheckout = new (llave: string, configuracion: ConfiguracionDeCheckout) => Checkout;

declare global {
  interface Window {
    CulqiCheckout?: ConstructorDeCheckout;
  }
}

let carga: Promise<ConstructorDeCheckout> | undefined;
let ocupado = false;

function cargarCheckout(): Promise<ConstructorDeCheckout> {
  if (window.CulqiCheckout) return Promise.resolve(window.CulqiCheckout);
  carga ??= new Promise<ConstructorDeCheckout>((resolver, rechazar) => {
    const script = document.createElement("script");
    const falla = () => {
      clearTimeout(plazo);
      script.remove();
      rechazar(new Error(SIN_CHECKOUT));
    };
    const plazo = setTimeout(falla, ESPERA_DE_CARGA);
    script.src = BIBLIOTECA_CHECKOUT;
    script.async = true;
    script.onerror = falla;
    script.onload = () => {
      if (!window.CulqiCheckout) return falla();
      clearTimeout(plazo);
      carga = undefined;
      resolver(window.CulqiCheckout);
    };
    document.head.append(script);
  }).catch((error: unknown) => {
    carga = undefined;
    throw error;
  });
  return carga;
}

function configuracionDe({ medio, monto, correo, contenedorId }: PedidoDeCheckout, contenedor: HTMLElement): ConfiguracionDeCheckout {
  const estilo = getComputedStyle(contenedor);
  const color = (nombre: string) => estilo.getPropertyValue(`--color-${nombre}`).trim();
  return {
    settings: { title: "La Previa", currency: "PEN", amount: aCentimosExactos(monto) },
    client: { email: correo },
    options: {
      lang: "es", modal: false, installments: false, container: `#${contenedorId}`,
      paymentMethods: { tarjeta: medio === "TARJETA", yape: medio === "YAPE", billetera: false, bancaMovil: false, agente: false, cuotealo: false },
      paymentMethodsSort: [medio === "TARJETA" ? "tarjeta" : "yape"],
    },
    appearance: {
      hiddenCulqiLogo: true, hiddenBanner: true, hiddenEmail: Boolean(correo),
      buttonCardPayText: "Pagar",
      defaultStyle: { buttonBackground: color("botella"), buttonTextColor: color("papel"), priceColor: color("tinta") },
      variables: {
        fontFamily: "system-ui, sans-serif", borderRadius: "12px",
        colorBackground: color("papel"), colorPrimary: color("botella"),
        colorPrimaryText: color("papel"), colorText: color("tinta"), colorTextSecondary: color("grava"),
      },
      rules: {
        ".Culqi-Main-Container": { padding: "0" },
        ".Culqi-Main-Method": { paddingInline: "8px" },
        ".Culqi-Input": { fontSize: "14px", paddingRight: "32px" },
      },
    },
  };
}

function esperarFormulario(checkout: Checkout, contenedor: HTMLElement, senal?: AbortSignal): Promise<ResultadoDeCheckout> {
  return new Promise((resolver) => {
    let terminado = false;
    let abierto = false;
    const finalizar = (resultado: ResultadoDeCheckout) => {
      if (terminado) return;
      terminado = true;
      observador.disconnect();
      clearTimeout(plazo);
      senal?.removeEventListener("abort", cancelar);
      checkout.culqi = () => undefined;
      try { checkout.close(); } catch { /* El formulario ya pudo cerrarse. */ }
      resolver(resultado);
    };
    const cancelar = () => finalizar(CERRADO);
    const revisarMarco = () => {
      const marco = contenedor.querySelector("iframe");
      if (marco && !abierto) {
        abierto = true;
        clearTimeout(plazo);
        marco.title = "Formulario de pago de Culqi";
        contenedor.closest("section")?.scrollIntoView?.({ block: "start" });
        marco.focus({ preventScroll: true });
      } else if (!marco && abierto) cancelar();
    };
    const observador = new MutationObserver(revisarMarco);
    const plazo = setTimeout(() => finalizar(NO_CARGO), ESPERA_DE_CARGA);
    checkout.culqi = () => {
      const id = checkout.token?.id;
      if (id) finalizar({ tipo: "token", id });
      else finalizar({ tipo: "error", mensaje: checkout.error?.user_message || "No se pudo validar el pago. Inténtalo otra vez." });
    };
    if (senal?.aborted) return cancelar();
    senal?.addEventListener("abort", cancelar, { once: true });
    observador.observe(contenedor, { childList: true, subtree: true });
    Promise.resolve().then(() => !terminado && checkout.open()).then(revisarMarco, () => finalizar(NO_CARGO));
  });
}

function esperarCarga(senal?: AbortSignal): Promise<ConstructorDeCheckout | undefined> {
  if (!senal) return cargarCheckout();
  if (senal.aborted) return Promise.resolve(undefined);
  return new Promise((resolver, rechazar) => {
    const cancelar = () => resolver(undefined);
    senal.addEventListener("abort", cancelar, { once: true });
    void cargarCheckout().then(resolver, rechazar).finally(() => senal.removeEventListener("abort", cancelar));
  });
}

/** Abre un formulario de Culqi para una sola parte y entrega únicamente su identificador. */
export async function abrirCheckout(pedido: PedidoDeCheckout): Promise<ResultadoDeCheckout> {
  if (ocupado) return { tipo: "error", mensaje: "Ya hay un formulario de pago abierto." };
  ocupado = true;
  try {
    const Constructor = await esperarCarga(pedido.senal);
    if (!Constructor) return CERRADO;
    const contenedor = document.getElementById(pedido.contenedorId);
    if (!contenedor) return NO_CARGO;
    const checkout = new Constructor(pedido.llave, configuracionDe(pedido, contenedor));
    return await esperarFormulario(checkout, contenedor, pedido.senal);
  } catch {
    return NO_CARGO;
  } finally {
    ocupado = false;
  }
}
