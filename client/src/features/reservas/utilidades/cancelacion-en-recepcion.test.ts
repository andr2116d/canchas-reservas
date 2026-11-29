import { describe, expect, it } from "vitest";
import { motivoDeLaDireccion, volverDesde } from "./cancelacion-en-recepcion";

describe("cancelación desde recepción en la dirección", () => {
  it("solo acepta la falla del local como motivo; cualquier otra cosa es a pedido del cliente", () => {
    expect(motivoDeLaDireccion("FALLA_DEL_LOCAL")).toBe("FALLA_DEL_LOCAL");
    expect(motivoDeLaDireccion(undefined)).toBe("A_PEDIDO_DEL_CLIENTE");
    expect(motivoDeLaDireccion(["FALLA_DEL_LOCAL"])).toBe("A_PEDIDO_DEL_CLIENTE");
    expect(motivoDeLaDireccion("<script>")).toBe("A_PEDIDO_DEL_CLIENTE");
  });

  it("vuelve a cancelaciones si de ahí vino; si no, a la agenda de su panel", () => {
    expect(volverDesde("/recepcion", "cancelaciones")).toBe("/recepcion/cancelaciones");
    expect(volverDesde("/recepcion", undefined)).toBe("/recepcion");
    expect(volverDesde("/administracion", "https://otro.sitio")).toBe("/administracion/agenda");
  });
});
