import { describe, expect, it } from "vitest";
import { esDibujoPorSoftware } from "./dibujo-por-software";

describe("esDibujoPorSoftware", () => {
  it("reconoce los motores de WebGL que dibujan sin GPU", () => {
    expect(esDibujoPorSoftware("ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0)), SwiftShader driver)")).toBe(true);
    expect(esDibujoPorSoftware("llvmpipe (LLVM 15.0.7, 256 bits)")).toBe(true);
    expect(esDibujoPorSoftware("ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)")).toBe(true);
  });

  it("una GPU de verdad sigue con el 3D, y sin nombre no se descarta", () => {
    expect(esDibujoPorSoftware("ANGLE (Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version)")).toBe(false);
    expect(esDibujoPorSoftware("Mali-G52")).toBe(false);
    expect(esDibujoPorSoftware(undefined)).toBe(false);
  });
});
