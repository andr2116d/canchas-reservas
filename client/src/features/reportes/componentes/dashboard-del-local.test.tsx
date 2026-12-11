import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Dashboard } from "../servicios/dashboard.servidor";
import { INDICADORES } from "../utilidades/indicadores";
import { DashboardDelLocal } from "./dashboard-del-local";
import { SelectorDeMes } from "./selector-de-mes";

const dashboard: Dashboard = {
  periodo: "mes",
  hoy: "2026-11-29",
  desde: "2026-11-01",
  hasta: "2026-11-30",
  detalle: null,
  totales: {
    "ingreso-cobrado": 9000, "ingreso-proyectado": 6000, "saldo-por-cobrar": 3000,
    "turnos-programados": 3, "turnos-expirados": 1, "horas-vendidas": 60,
    "cancelados-cliente": 1, "cancelados-local": 2, "cargos-material": 1250, "redondeo-a-favor": 5,
  },
};

describe("DashboardDelLocal", () => {
  it("organiza los indicadores y deja abrir las reservas desde toda la tarjeta", () => {
    render(<DashboardDelLocal dashboard={dashboard} />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Administración");
    expect(screen.getByRole("link", { name: "Mes" })).toHaveAttribute("aria-current", "page");
    expect(within(screen.getByRole("region", { name: "Dinero" })).getAllByRole("article")).toHaveLength(3);
    expect(within(screen.getByRole("region", { name: "Operación" })).getAllByRole("article")).toHaveLength(4);

    for (const { clave, titulo, descripcion } of INDICADORES) {
      const tarjeta = screen.getByRole("article", { name: titulo });
      const enlace = within(tarjeta).getByRole("link");
      expect(enlace).toContainElement(within(tarjeta).getByRole("heading", { name: titulo }));
      expect(enlace).toHaveAttribute("title", descripcion);
      expect(enlace).toHaveAccessibleDescription(expect.stringContaining(descripcion));
      expect(enlace).toHaveAttribute("href", `/administracion?periodo=mes&mes=2026-11&indicador=${clave}#detalle-del-indicador`);
      expect(enlace.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    }
    expect(screen.getByRole("progressbar")).toHaveValue(100);
    expect(screen.getByText("150% de S/ 60.00 proyectado")).toBeInTheDocument();
  });

  it("muestra el redondeo a favor de clientes solo si lo hubo en el período", () => {
    render(<DashboardDelLocal dashboard={{ ...dashboard, totales: { ...dashboard.totales, "redondeo-a-favor": 0 } }} />);

    expect(screen.queryByRole("article", { name: "Redondeo a favor de clientes" })).not.toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Dinero" })).getAllByRole("article")).toHaveLength(2);
  });

  it("conserva el mes al cerrar un detalle vacío", () => {
    render(<DashboardDelLocal dashboard={{ ...dashboard, detalle: { indicador: "saldo-por-cobrar", reservas: [] } }} />);
    const detalle = screen.getByRole("region", { name: "Detalle de saldo por cobrar" });
    const indicador = INDICADORES.find(({ clave }) => clave === "saldo-por-cobrar")!;
    expect(within(detalle).getByText(indicador.descripcion)).toBeVisible();
    expect(screen.getByText("No hay reservas para este indicador en el período.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Cerrar detalle" })).toHaveAttribute("href", "/administracion?periodo=mes&mes=2026-11#dashboard");
  });
});

describe("SelectorDeMes", () => {
  it("envía el mes elegido y conserva el indicador para que la API valide", () => {
    render(<SelectorDeMes mes="2026-11" hoy="2026-11-29" indicador="ingreso-cobrado" />);
    const mes = screen.getByRole<HTMLSelectElement>("combobox", { name: "Mes" });
    expect(mes).toHaveValue("2026-11");
    fireEvent.change(screen.getByRole("combobox", { name: "Año" }), { target: { value: "2024" } });
    fireEvent.change(mes, { target: { value: "2024-02" } });
    const datos = new FormData(mes.form!);
    expect(Object.fromEntries(datos)).toEqual({ periodo: "mes", mes: "2024-02", indicador: "ingreso-cobrado" });
    expect(screen.getByRole("button", { name: "Aplicar" })).toBeEnabled();
  });

  it("ofrece todos los meses de años pasados y ajusta la selección al volver al año actual", () => {
    render(<SelectorDeMes mes="2025-12" hoy="2026-11-29" />);
    const mes = screen.getByRole("combobox", { name: "Mes" });
    const anio = screen.getByRole("combobox", { name: "Año" });
    expect(within(anio).queryByRole("option", { name: "2027" })).not.toBeInTheDocument();
    expect(within(mes).getByRole("option", { name: "Diciembre" })).toBeInTheDocument();
    fireEvent.change(anio, { target: { value: "2026" } });
    expect(mes).toHaveValue("2026-11");
    expect(within(mes).queryByRole("option", { name: "Diciembre" })).not.toBeInTheDocument();
  });
});
