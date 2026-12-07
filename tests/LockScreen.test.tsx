import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import LockScreen from "../src/components/LockScreen";

describe("LockScreen", () => {
  it("mostra o formulário de criação quando não há cofre", () => {
    render(
      <LockScreen
        mode="tauri"
        hasVault={false}
        busy={false}
        error={null}
        onUnlock={vi.fn()}
        onCreate={vi.fn()}
      />,
    );
    expect(screen.getByText(/Crie seu cofre\./)).toBeInTheDocument();
    expect(screen.getByLabelText("Crie a senha mestra")).toBeInTheDocument();
    expect(screen.getByLabelText("Confirme a senha mestra")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Criar meu cofre" })).toBeInTheDocument();
  });

  it("mostra o formulário de destrave quando há cofre", () => {
    render(
      <LockScreen
        mode="tauri"
        hasVault
        busy={false}
        error={null}
        onUnlock={vi.fn()}
        onCreate={vi.fn()}
      />,
    );
    expect(screen.getByText("Destravar o cofre")).toBeInTheDocument();
    expect(screen.getByLabelText("Senha mestra")).toBeInTheDocument();
    expect(screen.queryByLabelText("Confirme a senha mestra")).not.toBeInTheDocument();
  });

  it("mostra o erro recebido", () => {
    render(
      <LockScreen
        mode="tauri"
        hasVault
        busy={false}
        error="senha incorreta ou cofre corrompido"
        onUnlock={vi.fn()}
        onCreate={vi.fn()}
      />,
    );
    expect(screen.getByText("senha incorreta ou cofre corrompido")).toBeInTheDocument();
  });

  it("avisa o modo demonstração no navegador", () => {
    render(
      <LockScreen
        mode="demo"
        hasVault
        busy={false}
        error={null}
        onUnlock={vi.fn()}
        onCreate={vi.fn()}
      />,
    );
    expect(screen.getByText(/Modo demonstração no navegador/)).toBeInTheDocument();
  });

  it("desabilita o botão enquanto abre o cofre", () => {
    render(
      <LockScreen
        mode="tauri"
        hasVault
        busy
        error={null}
        onUnlock={vi.fn()}
        onCreate={vi.fn()}
      />,
    );
    expect(screen.getByRole("button", { name: "Abrindo o cofre…" })).toBeDisabled();
  });
});
