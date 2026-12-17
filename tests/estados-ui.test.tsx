// Estados reais da interface (auditoria quíntupla 17/12/2026):
// carregando (loading), vazio (empty) e erro (error) renderizando o App
// de verdade com a API do cofre mockada — asserções no DOM visível,
// incluindo recuperação depois do erro de senha.
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const apiMock = vi.hoisted(() => ({
  mode: "demo" as const,
  status: vi.fn(),
  createVault: vi.fn(),
  unlock: vi.fn(),
  lock: vi.fn(),
  listNotes: vi.fn(),
  search: vi.fn(),
  getNote: vi.fn(),
  saveNote: vi.fn(),
  deleteNote: vi.fn(),
  folders: vi.fn(),
  tags: vi.fn(),
  changePassword: vi.fn(),
  exportBackup: vi.fn(),
  importBackup: vi.fn(),
  importBackupText: vi.fn(),
  suggestBackupPath: vi.fn(),
  getSettings: vi.fn(),
  setAutoLock: vi.fn(),
}));

vi.mock("../src/lib/api", () => ({
  createVaultApi: () => apiMock,
}));

import App from "../src/App";

const statusTrancado = { exists: true, locked: true, note_count: 0, auto_lock_minutes: 5 };
const statusAberto = { exists: true, locked: false, note_count: 0, auto_lock_minutes: 5 };

function cofreVazioAberto() {
  apiMock.listNotes.mockResolvedValue([]);
  apiMock.folders.mockResolvedValue([]);
  apiMock.tags.mockResolvedValue([]);
  apiMock.getSettings.mockResolvedValue({ auto_lock_minutes: 5 });
}

beforeEach(() => {
  vi.clearAllMocks();
  apiMock.mode = "demo";
});

describe("estados da UI (carregando / vazio / erro)", () => {
  it("carregando (loading): mostra 'Abrindo o cofre…' enquanto o status não responde", () => {
    // Promise que nunca resolve: o App fica no estado de carregamento.
    apiMock.status.mockReturnValue(new Promise(() => {}));
    render(<App />);
    expect(screen.getByRole("status")).toHaveTextContent("Abrindo o cofre…");
    expect(screen.queryByLabelText("Senha mestra")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Nova nota/ })).not.toBeInTheDocument();
  });

  it("vazio (empty): cofre destravado sem notas mostra o estado vazio e o convite à primeira nota", async () => {
    apiMock.status.mockResolvedValue(statusAberto);
    cofreVazioAberto();
    render(<App />);
    expect(await screen.findByText(/Seu cofre está vazio\./)).toBeInTheDocument();
    expect(screen.getByText(/Crie a primeira nota/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "0 notas" })).toBeInTheDocument();
    expect(screen.getByText(/Escolha uma nota/)).toBeInTheDocument();
    expect(screen.getByText("Nenhuma tag ainda.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "+ Nova nota" })).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("erro (error): senha errada mostra o erro e a tela se recupera destravando em seguida", async () => {
    apiMock.status.mockResolvedValueOnce(statusTrancado).mockResolvedValue(statusAberto);
    cofreVazioAberto();
    apiMock.unlock
      .mockRejectedValueOnce(new Error("Senha mestra incorreta — o cofre continua trancado."))
      .mockResolvedValueOnce(0);
    render(<App />);

    const campo = await screen.findByLabelText("Senha mestra");
    fireEvent.change(campo, { target: { value: "senha-errada-123" } });
    fireEvent.click(screen.getByRole("button", { name: "Destravar o cofre" }));

    // Erro visível, cofre continua trancado (sem lista de notas).
    expect(await screen.findByText("Senha mestra incorreta — o cofre continua trancado.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "+ Nova nota" })).not.toBeInTheDocument();

    // Recuperação: senha certa destrava e cai no estado vazio do cofre.
    fireEvent.change(screen.getByLabelText("Senha mestra"), { target: { value: "senha-certa-1234" } });
    fireEvent.click(screen.getByRole("button", { name: "Destravar o cofre" }));
    expect(await screen.findByText(/Seu cofre está vazio\./)).toBeInTheDocument();
    expect(screen.queryByText("Senha mestra incorreta — o cofre continua trancado.")).not.toBeInTheDocument();
    expect(apiMock.unlock).toHaveBeenCalledTimes(2);
  });

  it("erro (error) de status: falha ao ler o cofre aparece na tela, sem fingir cofre aberto", async () => {
    apiMock.status.mockRejectedValue(new Error("cofre corrompido ou ilegível"));
    render(<App />);
    expect(await screen.findByText("cofre corrompido ou ilegível")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "+ Nova nota" })).not.toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
