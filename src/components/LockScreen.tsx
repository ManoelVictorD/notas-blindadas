import { useState } from "react";
import { validatePasswordClient } from "../lib/utils";

interface LockScreenProps {
  mode: "tauri" | "demo";
  hasVault: boolean;
  busy: boolean;
  error: string | null;
  onUnlock: (password: string) => void;
  onCreate: (password: string, confirm: string) => void;
}

/** Tela de travamento: a porta do cofre. O disco giratório gira ao destravar. */
export default function LockScreen({ mode, hasVault, busy, error, onUnlock, onCreate }: LockScreenProps) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [spinning, setSpinning] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const shownError = localError ?? error;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setLocalError(null);
    if (!hasVault) {
      const pwError = validatePasswordClient(password);
      if (pwError) {
        setLocalError(pwError);
        return;
      }
      if (password !== confirm) {
        setLocalError("As senhas não conferem — digite a mesma senha nos dois campos.");
        return;
      }
      setSpinning(true);
      onCreate(password, confirm);
      return;
    }
    if (password.length === 0) {
      setLocalError("Digite a senha mestra.");
      return;
    }
    setSpinning(true);
    window.setTimeout(() => setSpinning(false), 700);
    onUnlock(password);
  }

  return (
    <main className="lock-screen">
      <div className="lock-card">
        {mode === "demo" && (
          <p className="demo-banner">
            Modo demonstração no navegador — o cofre aqui usa WebCrypto
            (PBKDF2) só para testar a interface. As notas de verdade vivem no
            app desktop, com Argon2id + AES-256-GCM no Rust.
          </p>
        )}
        <div className="vault-door" aria-hidden="true">
          <div className="vault-ring" />
          <div className={`vault-dial${spinning ? " spinning" : ""}`}>
            <span className="vault-keyhole"><svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="10" r="4"/><path d="M12 14v7M9 18h6"/></svg></span>
          </div>
        </div>
        <h1 className="lock-title">
          Notas <span>Blindadas</span>
        </h1>
        <p className="lock-sub">
          {hasVault
            ? "Seu cofre está trancado. Só a senha mestra abre."
            : "Crie seu cofre. A senha mestra é a única chave — se esquecê-la, ninguém (nem nós) abre suas notas."}
        </p>
        <form className="lock-form" onSubmit={submit}>
          <input type="text" name="username" autoComplete="username" value="cofre-local" readOnly hidden aria-hidden="true" tabIndex={-1} />
          <label htmlFor="master-password">
            {hasVault ? "Senha mestra" : "Crie a senha mestra"}
          </label>
          <input
            id="master-password"
            className="lock-input"
            type="password"
            autoComplete={hasVault ? "current-password" : "new-password"}
            placeholder={hasVault ? "Digite sua senha mestra" : "Mínimo de 12 caracteres"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={busy}
            autoFocus
          />
          {!hasVault && (
            <>
              <label htmlFor="master-password-confirm">Confirme a senha mestra</label>
              <input
                id="master-password-confirm"
                className="lock-input"
                type="password"
                autoComplete="new-password"
                placeholder="Digite a mesma senha novamente"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                disabled={busy}
              />
            </>
          )}
          {shownError && <p className="lock-error">{shownError}</p>}
          <button className="btn btn-lime" type="submit" disabled={busy}>
            {busy ? "Abrindo o cofre…" : hasVault ? "Destravar o cofre" : "Criar meu cofre"}
          </button>
        </form>
        <p className="lock-hint">
          <strong>Nada sai desta máquina.</strong> Sem conta, sem nuvem, sem
          telemetria. Suas notas são cifradas com AES-256-GCM e a chave nasce
          da sua senha com Argon2id — a senha nunca é guardada.
        </p>
      </div>
    </main>
  );
}
