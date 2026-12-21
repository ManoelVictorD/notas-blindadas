import AvisoAtualizacao from "./components/AvisoAtualizacao";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import LockScreen from "./components/LockScreen";
import { createVaultApi, type Note, type NoteSummary, type VaultApi } from "./lib/api";
import { formatDateTime, parseTags, relativeTime, validateNoteClient } from "./lib/utils";

const api: VaultApi = createVaultApi();

type ModalKind = "settings" | "export" | "import" | "change-password" | null;

interface Toast {
  message: string;
  kind: "ok" | "error";
}

function newDraft(): Note {
  const now = new Date().toISOString();
  return {
    id: "",
    title: "",
    body: "",
    folder: "Geral",
    tags: [],
    created_at: now,
    updated_at: now,
  };
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [hasVault, setHasVault] = useState(false);
  const [locked, setLocked] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const [notes, setNotes] = useState<NoteSummary[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [query, setQuery] = useState("");
  const [folderFilter, setFolderFilter] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<Note | null>(null);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  const [modal, setModal] = useState<ModalKind>(null);
  const [autoLockMinutes, setAutoLockMinutes] = useState(5);
  const [exportPath, setExportPath] = useState("");
  const [importPath, setImportPath] = useState("");
  const [importPassword, setImportPassword] = useState("");
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const importFileRef = useRef<HTMLInputElement>(null);

  const toastTimer = useRef<number | null>(null);
  function showToast(message: string, kind: "ok" | "error" = "ok") {
    setToast({ message, kind });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 4000);
  }

  const refreshStatus = useCallback(async () => {
    try {
      const status = await api.status();
      setHasVault(status.exists);
      setLocked(status.locked);
      if (!status.locked) {
        const [list, f, t, settings] = await Promise.all([
          query.trim() ? api.search(query) : api.listNotes(),
          api.folders(),
          api.tags(),
          api.getSettings(),
        ]);
        setNotes(list);
        setFolders(f);
        setTags(t);
        setAutoLockMinutes(settings.auto_lock_minutes);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  // Detecta o travamento automático (o Rust trava por inatividade).
  useEffect(() => {
    if (locked) return;
    const id = window.setInterval(() => {
      api.status().then((s) => {
        if (s.locked) {
          setLocked(true);
          setDraft(null);
          setSelectedId(null);
          setNotes([]);
          showToast("Cofre travado por inatividade.");
        }
      });
    }, 15_000);
    return () => window.clearInterval(id);
  }, [locked]);

  async function handleUnlock(password: string) {
    setBusy(true);
    setError(null);
    try {
      await api.unlock(password);
      setLocked(false);
      await refreshStatus();
      showToast("Cofre destravado. Bem-vindo de volta.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(password: string) {
    setBusy(true);
    setError(null);
    try {
      await api.createVault(password);
      setLocked(false);
      await refreshStatus();
      showToast("Cofre criado. Guarde bem a senha mestra — ela não tem recuperação.");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }

  async function handleLock() {
    await api.lock();
    setLocked(true);
    setDraft(null);
    setSelectedId(null);
    setNotes([]);
    showToast("Cofre trancado.");
  }

  async function openNote(id: string) {
    if (dirty && draft && draft.id && !window.confirm("Há alterações não salvas. Descartar e abrir outra nota?")) {
      return;
    }
    try {
      const note = await api.getNote(id);
      setSelectedId(id);
      setDraft(note);
      setDirty(false);
    } catch (e) {
      showToast(e instanceof Error ? e.message : String(e), "error");
    }
  }

  function handleNewNote() {
    if (dirty && draft && !window.confirm("Há alterações não salvas. Descartar e criar uma nota nova?")) {
      return;
    }
    setSelectedId(null);
    setDraft(newDraft());
    setDirty(false);
  }

  async function handleSave() {
    if (!draft) return;
    const validation = validateNoteClient(draft.title, draft.body, draft.tags);
    if (validation) {
      showToast(validation, "error");
      return;
    }
    setSaving(true);
    try {
      const saved = await api.saveNote({
        id: draft.id || undefined,
        title: draft.title,
        body: draft.body,
        folder: draft.folder,
        tags: draft.tags,
      });
      setDraft(saved);
      setSelectedId(saved.id);
      setDirty(false);
      await refreshStatus();
      showToast("Nota guardada no cofre.");
    } catch (e) {
      showToast(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!draft || !draft.id) return;
    if (!window.confirm(`Excluir a nota "${draft.title}"? Não há como desfazer.`)) return;
    try {
      await api.deleteNote(draft.id);
      setDraft(null);
      setSelectedId(null);
      setDirty(false);
      await refreshStatus();
      showToast("Nota excluída do cofre.");
    } catch (e) {
      showToast(e instanceof Error ? e.message : String(e), "error");
    }
  }

  // Ctrl/Cmd + S salva a nota aberta.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        if (draft) void handleSave();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  // Efeito 3D sutil nos cartões de nota (imersão sem exagero).
  function tiltCard(e: React.MouseEvent<HTMLButtonElement>) {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    el.style.transform = `perspective(700px) rotateY(${x * 5}deg) rotateX(${-y * 5}deg) translateY(-2px)`;
  }
  function untiltCard(e: React.MouseEvent<HTMLButtonElement>) {
    e.currentTarget.style.transform = "";
  }

  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      if (folderFilter && n.folder !== folderFilter) return false;
      if (tagFilter && !n.tags.includes(tagFilter)) return false;
      return true;
    });
  }, [notes, folderFilter, tagFilter]);

  async function openExportModal() {
    setModalError(null);
    try {
      const suggested = await api.suggestBackupPath();
      setExportPath(suggested);
    } catch {
      setExportPath("");
    }
    setModal("export");
  }

  async function handleExport() {
    setModalError(null);
    try {
      const dest = await api.exportBackup(api.mode === "demo" ? undefined : exportPath || undefined);
      setModal(null);
      showToast(`Backup cifrado exportado: ${dest}`);
    } catch (e) {
      setModalError(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleImport() {
    setModalError(null);
    try {
      const count =
        api.mode === "demo"
          ? await importFileRef.current?.files?.[0]?.text().then((t) => api.importBackupText?.(t, importPassword) ?? Promise.reject(new Error("importação indisponível")))
          : await api.importBackup(importPath, importPassword);
      setModal(null);
      setImportPassword("");
      setLocked(false);
      await refreshStatus();
      showToast(`Backup importado: ${count ?? 0} nota(s) no cofre.`);
    } catch (e) {
      setModalError(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleChangePassword() {
    setModalError(null);
    if (newPassword.length < 12) {
      setModalError("A senha nova precisa de pelo menos 12 caracteres.");
      return;
    }
    if (newPassword !== newPasswordConfirm) {
      setModalError("A confirmação não confere com a senha nova.");
      return;
    }
    try {
      await api.changePassword(oldPassword, newPassword);
      setModal(null);
      setOldPassword("");
      setNewPassword("");
      setNewPasswordConfirm("");
      showToast("Senha mestra trocada — todas as notas foram re-cifradas.");
    } catch (e) {
      setModalError(e instanceof Error ? e.message : String(e));
    }
  }

  async function handleAutoLockChange(minutes: number) {
    setAutoLockMinutes(minutes);
    try {
      await api.setAutoLock(minutes);
      showToast(minutes === 0 ? "Travamento automático desligado." : `Travamento automático em ${minutes} min.`);
    } catch (e) {
      showToast(e instanceof Error ? e.message : String(e), "error");
    }
  }

  if (loading) {
    return (
      <main className="lock-screen">
        <p role="status" aria-live="polite" style={{ color: "var(--lime)" }}>Abrindo o cofre…</p>
      </main>
    );
  }

  if (locked) {
    return (
      <LockScreen
        mode={api.mode}
        hasVault={hasVault}
        busy={busy}
        error={error}
        onUnlock={(pw) => void handleUnlock(pw)}
        onCreate={(pw) => void handleCreate(pw)}
      />
    );
  }

  return (
    <main className="app">
      <AvisoAtualizacao />
      {api.mode === "demo" && (
        <div className="demo-strip">
          Modo demonstração no navegador (WebCrypto/PBKDF2) — o app desktop usa Argon2id + AES-256-GCM no Rust.
        </div>
      )}
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark"><svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="10" r="4"/><path d="M12 14v7M9 18h6"/></svg></span>
          Notas <span>Blindadas</span>
        </div>
        <div className="header-search">
          <input
            type="search"
            placeholder="Buscar em títulos, corpo, pastas e tags…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Buscar nas notas"
          />
        </div>
        <div className="header-actions">
          <button className="header-btn" onClick={() => setModal("settings")}>Configurações</button>
          <button className="header-btn" onClick={() => void openExportModal()}>Exportar backup</button>
          <button className="header-btn lock-now" onClick={() => void handleLock()}>Trancar cofre</button>
        </div>
      </header>

      <div className="app-body">
        <aside className="sidebar">
          <h3>Pastas</h3>
          <button
            className={`side-item${folderFilter === null ? " active" : ""}`}
            onClick={() => setFolderFilter(null)}
          >
            <span>Todas as pastas</span>
            <span className="count">{notes.length}</span>
          </button>
          {folders.map((f) => (
            <button
              key={f}
              className={`side-item${folderFilter === f ? " active" : ""}`}
              onClick={() => setFolderFilter(folderFilter === f ? null : f)}
            >
              <span>{f}</span>
              <span className="count">{notes.filter((n) => n.folder === f).length}</span>
            </button>
          ))}
          <h3>Tags</h3>
          <div>
            {tags.length === 0 && <p style={{ fontSize: 13, color: "var(--stone-light)", margin: "4px 8px" }}>Nenhuma tag ainda.</p>}
            {tags.map((t) => (
              <button
                key={t}
                className={`tag-chip${tagFilter === t ? " active" : ""}`}
                onClick={() => setTagFilter(tagFilter === t ? null : t)}
              >
                #{t}
              </button>
            ))}
          </div>
        </aside>

        <section className="notes-column">
          <div className="notes-toolbar">
            <h2>
              {filteredNotes.length} {filteredNotes.length === 1 ? "nota" : "notas"}
            </h2>
            <button className="btn btn-olive" style={{ padding: "9px 16px" }} onClick={handleNewNote}>
              + Nova nota
            </button>
          </div>
          <div className="notes-list">
            {filteredNotes.length === 0 && (
              <p className="empty-list">
                {notes.length === 0
                  ? "Seu cofre está vazio.\nCrie a primeira nota — ela já nasce cifrada."
                  : "Nenhuma nota bate com esse filtro."}
              </p>
            )}
            {filteredNotes.map((n) => (
              <button
                key={n.id}
                className={`note-card${selectedId === n.id ? " selected" : ""}`}
                onClick={() => void openNote(n.id)}
                onMouseMove={tiltCard}
                onMouseLeave={untiltCard}
              >
                <h4>{n.title}</h4>
                <p>{n.preview || "—"}</p>
                <div className="note-meta">
                  <span className="note-folder">{n.folder}</span>
                  <span title={formatDateTime(n.updated_at)}>{relativeTime(n.updated_at)}</span>
                </div>
              </button>
            ))}
          </div>
        </section>

        <section className="editor">
          {!draft ? (
            <div className="editor-empty">
              <span className="big-vault"><svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="10" r="4"/><path d="M12 14v7M9 18h6"/></svg></span>
              <p>
                <strong>Escolha uma nota</strong> na lista ou crie uma nova.
                <br />
                Tudo que você escrever aqui só existe cifrado — fora do cofre,
                ninguém lê.
              </p>
            </div>
          ) : (
            <>
              <div className="editor-head">
                <input
                  className="editor-title"
                  placeholder="Título da nota"
                  value={draft.title}
                  onChange={(e) => {
                    setDraft({ ...draft, title: e.target.value });
                    setDirty(true);
                  }}
                  maxLength={200}
                />
                <div className="editor-meta-row">
                  <input
                    className="folder-input"
                    placeholder="Pasta (ex.: Senhas)"
                    value={draft.folder}
                    onChange={(e) => {
                      setDraft({ ...draft, folder: e.target.value });
                      setDirty(true);
                    }}
                    maxLength={80}
                    list="folder-suggestions"
                  />
                  <datalist id="folder-suggestions">
                    {folders.map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                  <input
                    className="tags-input"
                    placeholder="Tags separadas por vírgula (ex.: banco, importante)"
                    value={draft.tags.join(", ")}
                    onChange={(e) => {
                      setDraft({ ...draft, tags: parseTags(e.target.value) });
                      setDirty(true);
                    }}
                  />
                </div>
              </div>
              <div className="editor-body">
                <textarea
                  placeholder="Escreva aqui. Senhas, ideias, segredos de negócio — tudo cifrado antes de tocar o disco."
                  value={draft.body}
                  onChange={(e) => {
                    setDraft({ ...draft, body: e.target.value });
                    setDirty(true);
                  }}
                />
              </div>
              <div className="editor-foot">
                <span className={`editor-status${dirty ? " dirty" : ""}`}>
                  {dirty
                    ? "Alterações não salvas — Ctrl+S para guardar"
                    : draft.id
                      ? `Última edição ${formatDateTime(draft.updated_at)}`
                      : "Nota nova — ainda não guardada"}
                </span>
                <div className="editor-actions">
                  {draft.id && (
                    <button className="btn btn-danger-ghost" onClick={() => void handleDelete()}>
                      Excluir
                    </button>
                  )}
                  <button className="btn btn-olive" onClick={() => void handleSave()} disabled={saving || !dirty}>
                    {saving ? "Guardando…" : "Guardar no cofre"}
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {modal === "settings" && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Configurações do cofre</h2>
            <p className="modal-sub">
              O cofre vive só neste computador. Nenhuma destas opções envia
              nada para lugar nenhum.
            </p>
            <div className="field">
              <label htmlFor="auto-lock">Travamento automático por inatividade</label>
              <select
                id="auto-lock"
                value={autoLockMinutes}
                onChange={(e) => void handleAutoLockChange(Number(e.target.value))}
              >
                <option value={0}>Desligado</option>
                <option value={1}>1 minuto</option>
                <option value={5}>5 minutos</option>
                <option value={15}>15 minutos</option>
                <option value={30}>30 minutos</option>
                <option value={60}>1 hora</option>
              </select>
              <span className="hint">
                Ao travar, a chave sai da memória e é preciso digitar a senha
                mestra de novo.
              </span>
            </div>
            <div className="field">
              <label>Senha mestra</label>
              <button className="btn btn-ghost" onClick={() => setModal("change-password")}>
                Trocar a senha mestra
              </button>
              <span className="hint">
                A troca re-cifra todas as notas com a senha nova. A senha
                antiga deixa de funcionar imediatamente.
              </span>
            </div>
            <div className="field">
              <label>Backup</label>
              <button className="btn btn-ghost" onClick={() => void openExportModal()}>
                Exportar backup cifrado (.nbvault)
              </button>
              <button className="btn btn-ghost" onClick={() => { setModalError(null); setModal("import"); }}>
                Importar backup cifrado
              </button>
              <span className="hint">
                O backup é o próprio cofre, já cifrado — dá para guardar num
                pen drive ou HD externo. Sem a senha mestra, ele não abre.
              </span>
            </div>
            <div className="modal-actions">
              <button className="btn btn-olive" onClick={() => setModal(null)}>Fechar</button>
            </div>
          </div>
        </div>
      )}

      {modal === "export" && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Exportar backup cifrado</h2>
            <p className="modal-sub">
              O arquivo exportado é o cofre inteiro, cifrado com AES-256-GCM.
              Ele só abre com a sua senha mestra.
            </p>
            {modalError && <p className="modal-error">{modalError}</p>}
            {api.mode === "demo" ? (
              <p className="modal-sub">
                No modo demonstração, o backup baixa direto pelo navegador.
              </p>
            ) : (
              <div className="field">
                <label htmlFor="export-path">Caminho do arquivo</label>
                <input
                  id="export-path"
                  value={exportPath}
                  onChange={(e) => setExportPath(e.target.value)}
                />
              </div>
            )}
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
              <button className="btn btn-olive" onClick={() => void handleExport()}>Exportar backup</button>
            </div>
          </div>
        </div>
      )}

      {modal === "import" && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Importar backup cifrado</h2>
            <p className="modal-sub">
              A importação só substitui o cofre atual depois de validar o
              arquivo <strong>e</strong> a senha do backup. Se a senha estiver
              errada, nada muda.
            </p>
            {modalError && <p className="modal-error">{modalError}</p>}
            {api.mode === "demo" ? (
              <div className="field">
                <label htmlFor="import-file">Arquivo .nbvault</label>
                <input id="import-file" ref={importFileRef} type="file" accept=".nbvault" />
              </div>
            ) : (
              <div className="field">
                <label htmlFor="import-path">Caminho do arquivo .nbvault</label>
                <input
                  id="import-path"
                  value={importPath}
                  onChange={(e) => setImportPath(e.target.value)}
                  placeholder="/caminho/para/notas-blindadas-backup-2026-12-07.nbvault"
                />
              </div>
            )}
            <div className="field">
              <label htmlFor="import-password">Senha mestra do backup</label>
              <input
                id="import-password"
                type="password"
                value={importPassword}
                onChange={(e) => setImportPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
              <button className="btn btn-olive" onClick={() => void handleImport()}>Importar backup</button>
            </div>
          </div>
        </div>
      )}

      {modal === "change-password" && (
        <div className="modal-backdrop" onClick={() => setModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <h2>Trocar a senha mestra</h2>
            <p className="modal-sub">
              Todas as notas serão re-cifradas com a senha nova. A senha
              antiga para de funcionar na hora.
            </p>
            {modalError && <p className="modal-error">{modalError}</p>}
            <div className="field">
              <label htmlFor="old-password">Senha mestra atual</label>
              <input
                id="old-password"
                type="password"
                value={oldPassword}
                onChange={(e) => setOldPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>
            <div className="field">
              <label htmlFor="new-password">Senha mestra nova (mín. 12 caracteres)</label>
              <input
                id="new-password"
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <div className="field">
              <label htmlFor="new-password-confirm">Confirme a senha nova</label>
              <input
                id="new-password-confirm"
                type="password"
                value={newPasswordConfirm}
                onChange={(e) => setNewPasswordConfirm(e.target.value)}
                autoComplete="new-password"
              />
            </div>
            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setModal(null)}>Cancelar</button>
              <button className="btn btn-olive" onClick={() => void handleChangePassword()}>Trocar a senha</button>
            </div>
          </div>
        </div>
      )}

      {toast && <div className={`toast${toast.kind === "error" ? " error" : ""}`}>{toast.message}</div>}
    </main>
  );
}
