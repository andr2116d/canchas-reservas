import { describe, expect, it } from "vitest";
import { aCentimosExactos, devolucionDelAdelanto, enTextoDeSoles, haciaAbajo, haciaArriba } from "./redondeo";

describe("redondeo a 10 céntimos", () => {
  it.each([
    [8333, 8330, 8340],
    [8330, 8330, 8330],
    [5, 0, 10],
  ])("%i céntimos van hacia abajo a %i y hacia arriba a %i", (centimos, abajo, arriba) => {
    expect(haciaAbajo(centimos)).toBe(abajo);
    expect(haciaArriba(centimos)).toBe(arriba);
  });

  it("lee soles escritos con punto o coma y los vuelve a escribir con dos decimales", () => {
    expect(aCentimosExactos("41,67")).toBe(4167);
    expect(enTextoDeSoles(4170)).toBe("41.70");
  });
});

describe("devolucionDelAdelanto", () => {
  it("devuelve el porcentaje del adelanto a 10 céntimos hacia arriba, como el server", () => {
    expect(devolucionDelAdelanto("40.00", 100)).toBe("40.00");
    expect(devolucionDelAdelanto("40.00", 50)).toBe("20.00");
    expect(devolucionDelAdelanto("33.30", 50)).toBe("16.70");
    expect(devolucionDelAdelanto("40.00", 0)).toBe("0.00");
  });

  it("al redondear hacia arriba nunca pasa del adelanto", () => {
    expect(devolucionDelAdelanto("41.67", 100)).toBe("41.67");
  });
});
