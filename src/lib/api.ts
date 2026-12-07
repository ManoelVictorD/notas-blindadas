// Camada de acesso ao cofre.
//
// Duas implementações da mesma interface:
// * **Tauri** — o app desktop real: o cofre vive no núcleo Rust
//   (Argon2id + AES-256-GCM). A senha mestra nunca sai do comando.
// * **Demo (navegador)** — só para testar a UI no `vite dev`: o cofre é
//   cifrado com WebCrypto (AES-256-GCM + PBKDF2-SHA-256, 600 mil iterações)
//   e guardado no localStorage. É um cofre de demonstração, com KDF mais
//   fraco que o do Rust, e a UI avisa isso. Nunca usar o modo demo para
//   notas reais.

import { invoke } from "@tauri-apps/api/core";

export interface Note {
  id: string;
  title: string;
  body: string;
  folder: string;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface NoteSummary {
  id: string;
  title: string;
  folder: string;
  tags: string[];
  updated_at: string;
  preview: string;
}

export interface VaultStatus {
  exists: boolean;
  locked: boolean;
  note_count: number;
  auto_lock_minutes: number;
}

export interface Settings {
  auto_lock_minutes: number;
}

export interface SaveNoteInput {
  id?: string;
  title: string;
  body: string;
  folder: string;
  tags: string[];
}

export interface VaultApi {
  readonly mode: "tauri" | "demo";
  status(): Promise<VaultStatus>;
  createVault(password: string): Promise<void>;
  unlock(password: string): Promise<number>;
  lock(): Promise<void>;
  listNotes(): Promise<NoteSummary[]>;
  search(query: string): Promise<NoteSummary[]>;
  getNote(id: string): Promise<Note>;
  saveNote(input: SaveNoteInput): Promise<Note>;
  deleteNote(id: string): Promise<void>;
  folders(): Promise<string[]>;
  tags(): Promise<string[]>;
  changePassword(oldPassword: string, newPassword: string): Promise<void>;
  exportBackup(path?: string): Promise<string>;
  importBackup(path: string, password: string): Promise<number>;
  /** Só no modo demo: importa o conteúdo de um arquivo .nbvault lido no navegador. */
  importBackupText?(text: string, password: string): Promise<number>;
  suggestBackupPath(): Promise<string>;
  getSettings(): Promise<Settings>;
  setAutoLock(minutes: number): Promise<void>;
}

export function isTauriRuntime(): boolean {
  return (
    typeof window !== "undefined" &&
    ("__TAURI_INTERNALS__" in window || "__TAURI__" in window)
  );
}

class TauriApi implements VaultApi {
  readonly mode = "tauri" as const;

  status() {
    return invoke<VaultStatus>("vault_status");
  }
  createVault(password: string) {
    return invoke<void>("create_vault", { password });
  }
  unlock(password: string) {
    return invoke<number>("unlock_vault", { password });
  }
  lock() {
    return invoke<void>("lock_vault");
  }
  listNotes() {
    return invoke<NoteSummary[]>("list_notes");
  }
  search(query: string) {
    return invoke<NoteSummary[]>("search_notes", { query });
  }
  getNote(id: string) {
    return invoke<Note>("get_note", { id });
  }
  saveNote(input: SaveNoteInput) {
    return invoke<Note>("save_note", { ...input, id: input.id ?? null });
  }
  deleteNote(id: string) {
    return invoke<void>("delete_note", { id });
  }
  folders() {
    return invoke<string[]>("list_folders");
  }
  tags() {
    return invoke<string[]>("list_tags");
  }
  changePassword(oldPassword: string, newPassword: string) {
    return invoke<void>("change_password", {
      oldPassword,
      newPassword,
    });
  }
  exportBackup(path?: string) {
    return invoke<string>("export_backup", { path: path ?? "" });
  }
  importBackup(path: string, password: string) {
    return invoke<number>("import_backup", { path, password });
  }
  suggestBackupPath() {
    return invoke<string>("suggest_backup_path");
  }
  getSettings() {
    return invoke<Settings>("get_settings");
  }
  setAutoLock(minutes: number) {
    return invoke<void>("set_auto_lock", { minutes });
  }
}

// ---------------------------------------------------------------------------
// Modo demo (navegador): WebCrypto, AES-256-GCM + PBKDF2. Só para testar a UI.
// ---------------------------------------------------------------------------

const DEMO_KEY = "notas-blindadas-demo-vault-v1";
const DEMO_SETTINGS_KEY = "notas-blindadas-demo-settings-v1";
const DEMO_VERIFIER_TEXT = "notas-blindadas::verificador-demo-v1";
const DEMO_PBKDF2_ITERATIONS = 600_000;

interface DemoEnvelope {
  id: string;
  nonce_b64: string;
  ciphertext_b64: string;
}

interface DemoVaultFile {
  magic: string;
  version: number;
  salt_b64: string;
  verifier_b64: string;
  verifier_nonce_b64: string;
  notes: DemoEnvelope[];
}

function b64encode(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

function b64decode(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function randomBytes(n: number): Uint8Array {
  const buf = new Uint8Array(n);
  crypto.getRandomValues(buf);
  return buf;
}

class DemoApi implements VaultApi {
  readonly mode = "demo" as const;
  private key: CryptoKey | null = null;
  private salt: Uint8Array | null = null;
  private notes = new Map<string, Note>();
  private failedAttempts = 0;

  private readFile(): DemoVaultFile | null {
    const raw = localStorage.getItem(DEMO_KEY);
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as DemoVaultFile;
      if (parsed.magic !== "notas-blindadas-backup" || parsed.version !== 1) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  private writeFile(file: DemoVaultFile) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(file));
  }

  private async deriveKey(password: string, salt: Uint8Array): Promise<CryptoKey> {
    const base = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(password),
      "PBKDF2",
      false,
      ["deriveKey"],
    );
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: salt as BufferSource, iterations: DEMO_PBKDF2_ITERATIONS, hash: "SHA-256" },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  }

  private async persist() {
    if (!this.key || !this.salt) throw new Error("cofre travado — destrave antes de continuar");
    const envelopes: DemoEnvelope[] = [];
    for (const note of this.notes.values()) {
      const nonce = randomBytes(12);
      const ct = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv: nonce as BufferSource, additionalData: new TextEncoder().encode(note.id) },
        this.key,
        new TextEncoder().encode(JSON.stringify(note)),
      );
      envelopes.push({ id: note.id, nonce_b64: b64encode(nonce), ciphertext_b64: b64encode(ct) });
    }
    const file = this.readFile();
    if (!file) throw new Error("cofre não encontrado");
    this.writeFile({ ...file, notes: envelopes });
  }

  async status(): Promise<VaultStatus> {
    const exists = this.readFile() !== null;
    return {
      exists,
      locked: this.key === null,
      note_count: this.key ? this.notes.size : 0,
      auto_lock_minutes: (await this.getSettings()).auto_lock_minutes,
    };
  }

  async createVault(password: string): Promise<void> {
    if (this.readFile()) throw new Error("cofre já existe neste local");
    const salt = randomBytes(16);
    const key = await this.deriveKey(password, salt);
    const nonce = randomBytes(12);
    const ct = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce as BufferSource },
      key,
      new TextEncoder().encode(DEMO_VERIFIER_TEXT),
    );
    this.writeFile({
      magic: "notas-blindadas-backup",
      version: 1,
      salt_b64: b64encode(salt),
      verifier_b64: b64encode(ct),
      verifier_nonce_b64: b64encode(nonce),
      notes: [],
    });
    this.key = key;
    this.salt = salt;
    this.notes = new Map();
  }

  async unlock(password: string): Promise<number> {
    const file = this.readFile();
    if (!file) throw new Error("nenhum cofre neste local");
    const salt = b64decode(file.salt_b64);
    const key = await this.deriveKey(password, salt);
    try {
      const pt = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: b64decode(file.verifier_nonce_b64) as BufferSource },
        key,
        b64decode(file.verifier_b64) as BufferSource,
      );
      if (new TextDecoder().decode(pt) !== DEMO_VERIFIER_TEXT) {
        throw new Error("verificador inválido");
      }
    } catch {
      this.failedAttempts += 1;
      throw new Error("senha incorreta ou cofre corrompido");
    }
    const notes = new Map<string, Note>();
    for (const env of file.notes) {
      const pt = await crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: b64decode(env.nonce_b64) as BufferSource,
          additionalData: new TextEncoder().encode(env.id),
        },
        key,
        b64decode(env.ciphertext_b64) as BufferSource,
      );
      const note = JSON.parse(new TextDecoder().decode(pt)) as Note;
      notes.set(note.id, note);
    }
    this.key = key;
    this.salt = salt;
    this.notes = notes;
    this.failedAttempts = 0;
    return notes.size;
  }

  async lock(): Promise<void> {
    this.key = null;
    this.salt = null;
    this.notes = new Map();
  }

  private requireUnlocked(): CryptoKey {
    if (!this.key) throw new Error("cofre travado — destrave antes de continuar");
    return this.key;
  }

  private summaries(): NoteSummary[] {
    return [...this.notes.values()]
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .map((n) => ({
        id: n.id,
        title: n.title,
        folder: n.folder,
        tags: n.tags,
        updated_at: n.updated_at,
        preview: n.body.slice(0, 120),
      }));
  }

  async listNotes(): Promise<NoteSummary[]> {
    this.requireUnlocked();
    return this.summaries();
  }

  async search(query: string): Promise<NoteSummary[]> {
    this.requireUnlocked();
    const q = query.toLowerCase();
    if (!q.trim()) return this.summaries();
    return this.summaries().filter((s) => {
      const note = this.notes.get(s.id);
      const hay = `${s.title} ${s.folder} ${s.tags.join(" ")} ${note?.body ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }

  async getNote(id: string): Promise<Note> {
    this.requireUnlocked();
    const note = this.notes.get(id);
    if (!note) throw new Error("nota não encontrada");
    return { ...note };
  }

  async saveNote(input: SaveNoteInput): Promise<Note> {
    this.requireUnlocked();
    const now = new Date().toISOString();
    const note: Note = input.id && this.notes.has(input.id)
      ? { ...this.notes.get(input.id)!, ...input, id: input.id, updated_at: now }
      : {
          id: crypto.randomUUID(),
          title: input.title,
          body: input.body,
          folder: input.folder || "Geral",
          tags: input.tags,
          created_at: now,
          updated_at: now,
        };
    this.notes.set(note.id, note);
    await this.persist();
    return { ...note };
  }

  async deleteNote(id: string): Promise<void> {
    this.requireUnlocked();
    if (!this.notes.delete(id)) throw new Error("nota não encontrada");
    await this.persist();
  }

  async folders(): Promise<string[]> {
    this.requireUnlocked();
    return [...new Set([...this.notes.values()].map((n) => n.folder))].sort();
  }

  async tags(): Promise<string[]> {
    this.requireUnlocked();
    return [...new Set([...this.notes.values()].flatMap((n) => n.tags))].sort();
  }

  async changePassword(oldPassword: string, newPassword: string): Promise<void> {
    this.requireUnlocked();
    const file = this.readFile();
    if (!file) throw new Error("nenhum cofre neste local");
    const salt = b64decode(file.salt_b64);
    const oldKey = await this.deriveKey(oldPassword, salt);
    try {
      await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: b64decode(file.verifier_nonce_b64) as BufferSource },
        oldKey,
        b64decode(file.verifier_b64) as BufferSource,
      );
    } catch {
      throw new Error("senha incorreta ou cofre corrompido");
    }
    const newSalt = randomBytes(16);
    const newKey = await this.deriveKey(newPassword, newSalt);
    const nonce = randomBytes(12);
    const ct = await crypto.subtle.encrypt(
      { name: "AES-GCM", iv: nonce as BufferSource },
      newKey,
      new TextEncoder().encode(DEMO_VERIFIER_TEXT),
    );
    this.key = newKey;
    this.salt = newSalt;
    this.writeFile({
      ...file,
      salt_b64: b64encode(newSalt),
      verifier_b64: b64encode(ct),
      verifier_nonce_b64: b64encode(nonce),
    });
    await this.persist();
  }

  async exportBackup(): Promise<string> {
    this.requireUnlocked();
    await this.persist();
    const raw = localStorage.getItem(DEMO_KEY) ?? "";
    const blob = new Blob([raw], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `notas-blindadas-backup-${new Date().toISOString().slice(0, 10)}.nbvault`;
    a.click();
    URL.revokeObjectURL(url);
    return a.download;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async importBackup(_path: string, _password: string): Promise<number> {
    throw new Error("no modo demo, use o seletor de arquivo para importar o backup");
  }

  async importBackupText(text: string, password: string): Promise<number> {
    const file = JSON.parse(text) as DemoVaultFile;
    if (file.magic !== "notas-blindadas-backup" || file.version !== 1) {
      throw new Error("arquivo do cofre inválido: assinatura do arquivo inválida");
    }
    const salt = b64decode(file.salt_b64);
    const key = await this.deriveKey(password, salt);
    try {
      const pt = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: b64decode(file.verifier_nonce_b64) as BufferSource },
        key,
        b64decode(file.verifier_b64) as BufferSource,
      );
      if (new TextDecoder().decode(pt) !== DEMO_VERIFIER_TEXT) throw new Error("x");
    } catch {
      throw new Error("senha incorreta ou cofre corrompido");
    }
    const notes = new Map<string, Note>();
    for (const env of file.notes) {
      const pt = await crypto.subtle.decrypt(
        {
          name: "AES-GCM",
          iv: b64decode(env.nonce_b64) as BufferSource,
          additionalData: new TextEncoder().encode(env.id),
        },
        key,
        b64decode(env.ciphertext_b64) as BufferSource,
      );
      const note = JSON.parse(new TextDecoder().decode(pt)) as Note;
      notes.set(note.id, note);
    }
    this.writeFile(file);
    this.key = key;
    this.salt = salt;
    this.notes = notes;
    return notes.size;
  }

  async suggestBackupPath(): Promise<string> {
    return `notas-blindadas-backup-${new Date().toISOString().slice(0, 10)}.nbvault`;
  }

  async getSettings(): Promise<Settings> {
    try {
      const raw = localStorage.getItem(DEMO_SETTINGS_KEY);
      if (raw) return JSON.parse(raw) as Settings;
    } catch {
      // ignora e usa o padrão
    }
    return { auto_lock_minutes: 5 };
  }

  async setAutoLock(minutes: number): Promise<void> {
    localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify({ auto_lock_minutes: minutes }));
  }
}

export function createVaultApi(): VaultApi {
  return isTauriRuntime() ? new TauriApi() : new DemoApi();
}
