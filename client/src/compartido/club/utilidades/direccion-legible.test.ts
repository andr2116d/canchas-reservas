import { describe, expect, it } from "vitest";
import { direccionLegible } from "./direccion-legible";

describe("direccionLegible", () => {
  it("pasa una dirección en mayúsculas a mayúscula inicial, con «Av.» y «Mz» y «Lt» sin punto", () => {
    expect(direccionLegible("AV. HONORIO DELGADO MZ Q LT 10, Trujillo, Trujillo, La Libertad")).toBe("Av. Honorio Delgado Mz Q Lt 10, Trujillo, La Libertad");
  });

  it("agrega el punto a «Av» cuando falta", () => {
    expect(direccionLegible("AV HONORIO DELGADO 120, Trujillo, Trujillo, La Libertad")).toBe("Av. Honorio Delgado 120, Trujillo, La Libertad");
  });

  it("deja en minúscula los conectores que no van al inicio y en mayúscula las tildes, letras sueltas y números romanos", () => {
    expect(direccionLegible("JR. SANTA MARÍA DE LA PAZ MZ B LT 3 ETAPA II, Víctor Larco Herrera, Trujillo, La Libertad")).toBe(
      "Jr. Santa María de la Paz Mz B Lt 3 Etapa II, Víctor Larco Herrera, Trujillo, La Libertad",
    );
  });

  it("respeta una dirección que ya se escribió con mayúsculas y minúsculas", () => {
    expect(direccionLegible("Calle Los Pinos 450 dpto. 2B, Trujillo, Trujillo, La Libertad")).toBe("Calle Los Pinos 450 dpto. 2B, Trujillo, La Libertad");
  });

  it("no repite el distrito cuando es distinto de la provincia", () => {
    expect(direccionLegible("Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad")).toBe("Av. América Sur 1234, Víctor Larco Herrera, Trujillo, La Libertad");
  });
});
