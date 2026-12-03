import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CamposHastaActivar } from "./campos-hasta-activar";

const campos = (
  <CamposHastaActivar>
    <label>
      Contraseña
      <input type="password" />
    </label>
  </CamposHastaActivar>
);

describe("CamposHastaActivar", () => {
  it("en el HTML que llega del servidor deja los campos deshabilitados", () => {
    const pagina = new DOMParser().parseFromString(renderToString(campos), "text/html");

    expect(pagina.querySelector("fieldset")?.disabled).toBe(true);
  });

  it("cuando la página se activa en el navegador habilita los campos", () => {
    render(campos);

    expect(screen.getByLabelText("Contraseña")).toBeEnabled();
  });
});
