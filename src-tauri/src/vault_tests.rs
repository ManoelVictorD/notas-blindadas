//! Testes do cofre, fatiados de `vault.rs` (higiene A107, 17/12/2026).

    use super::*;
    use tempfile::TempDir;

    fn vault_in(tmp: &TempDir) -> Vault {
        Vault::new(
            tmp.path().join("vault.nbvault"),
            tmp.path().join("settings.json"),
        )
    }

    fn unlocked_vault(tmp: &TempDir, password: &str) -> Vault {
        let mut v = vault_in(tmp);
        v.create(password).expect("criar cofre");
        v
    }

    #[test]
    fn criar_e_destravar_cofre() {
        let tmp = TempDir::new().unwrap();
        let mut v = unlocked_vault(&tmp, "senha-mestra-forte-123");
        assert!(!v.is_locked());
        assert_eq!(v.note_count(), 0);
        v.lock();
        assert!(v.is_locked());
        let n = v.unlock("senha-mestra-forte-123").unwrap();
        assert_eq!(n, 0);
        assert!(!v.is_locked());
    }

    #[test]
    fn senha_errada_nao_destrava() {
        let tmp = TempDir::new().unwrap();
        let mut v = unlocked_vault(&tmp, "senha-mestra-forte-123");
        v.lock();
        assert!(matches!(
            v.unlock("senha-totalmente-errada"),
            Err(VaultError::WrongPasswordOrCorrupt)
        ));
        assert!(v.is_locked());
    }

    #[test]
    fn senha_curta_e_comum_sao_recusadas() {
        assert!(validate_password("curta").is_err());
        assert!(validate_password("senha123456").is_err());
        assert!(validate_password("uma-senha-bem-forte-99").is_ok());
    }

    #[test]
    fn nada_legivel_no_arquivo_do_cofre() {
        let tmp = TempDir::new().unwrap();
        let mut v = unlocked_vault(&tmp, "senha-mestra-forte-123");
        v.save_note(
            None,
            "Senha do banco".into(),
            "minha-senha-secreta-xyz".into(),
            "Banco".into(),
            vec!["importante".into()],
        )
        .unwrap();
        let raw = fs::read_to_string(tmp.path().join("vault.nbvault")).unwrap();
        assert!(
            !raw.contains("Senha do banco"),
            "título não pode estar em claro"
        );
        assert!(
            !raw.contains("minha-senha-secreta-xyz"),
            "corpo não pode estar em claro"
        );
        assert!(!raw.contains("importante"), "tag não pode estar em claro");
        assert!(
            !raw.contains("senha-mestra-forte-123"),
            "senha mestra nunca em disco"
        );
    }

    #[test]
    fn crud_de_nota_e_persistencia() {
        let tmp = TempDir::new().unwrap();
        let mut v = unlocked_vault(&tmp, "senha-mestra-forte-123");
        let note = v
            .save_note(
                None,
                "Ideia".into(),
                "corpo".into(),
                "Ideias".into(),
                vec!["x".into()],
            )
            .unwrap();
        let id = note.id.clone();
        let edited = v
            .save_note(
                Some(id.clone()),
                "Ideia v2".into(),
                "corpo novo".into(),
                "Ideias".into(),
                vec![],
            )
            .unwrap();
        assert_eq!(edited.title, "Ideia v2");
        assert_eq!(edited.created_at, note.created_at);
        v.lock();
        v.unlock("senha-mestra-forte-123").unwrap();
        let back = v.get_note(&id).unwrap();
        assert_eq!(back.title, "Ideia v2");
        assert_eq!(back.body, "corpo novo");
        v.delete_note(&id).unwrap();
        assert!(matches!(v.get_note(&id), Err(VaultError::NoteNotFound)));
    }

    #[test]
    fn busca_ignora_acento_e_caixa() {
        let tmp = TempDir::new().unwrap();
        let mut v = unlocked_vault(&tmp, "senha-mestra-forte-123");
        v.save_note(
            None,
            "Reunião com João".into(),
            "falar sobre o café".into(),
            "Trabalho".into(),
            vec![],
        )
        .unwrap();
        v.save_note(
            None,
            "Lista de compras".into(),
            "arroz e feijão".into(),
            "Pessoal".into(),
            vec![],
        )
        .unwrap();
        assert_eq!(v.search("reuniao").unwrap().len(), 1);
        assert_eq!(v.search("CAFE").unwrap().len(), 1);
        assert_eq!(v.search("joao").unwrap().len(), 1);
        assert_eq!(v.search("arroz").unwrap().len(), 1);
        assert_eq!(v.search("inexistente").unwrap().len(), 0);
        assert_eq!(v.search("").unwrap().len(), 2);
    }

    #[test]
    fn validacao_rejeita_entrada_invalida() {
        let tmp = TempDir::new().unwrap();
        let mut v = unlocked_vault(&tmp, "senha-mestra-forte-123");
        assert!(v
            .save_note(None, "".into(), "x".into(), "Geral".into(), vec![])
            .is_err());
        assert!(v
            .save_note(None, "t".repeat(201), "x".into(), "Geral".into(), vec![])
            .is_err());
        assert!(v
            .save_note(
                None,
                "t".into(),
                "x".into(),
                "Geral".into(),
                vec!["ok".into(); 21]
            )
            .is_err());
        assert!(v
            .save_note(
                None,
                "t".into(),
                "x".into(),
                "Geral".into(),
                vec!["".into()]
            )
            .is_err());
    }

    #[test]
    fn exportar_e_importar_backup() {
        let tmp = TempDir::new().unwrap();
        let mut v = unlocked_vault(&tmp, "senha-mestra-forte-123");
        v.save_note(
            None,
            "Segredo".into(),
            "conteúdo".into(),
            "Geral".into(),
            vec![],
        )
        .unwrap();
        let backup = tmp.path().join("backup.nbvault");
        v.export_backup(&backup).unwrap();
        let raw = fs::read_to_string(&backup).unwrap();
        assert!(!raw.contains("conteúdo"), "backup também é cifrado");

        // Importa num cofre novo, com a senha certa.
        let tmp2 = TempDir::new().unwrap();
        let mut v2 = vault_in(&tmp2);
        let n = v2.import_backup(&backup, "senha-mestra-forte-123").unwrap();
        assert_eq!(n, 1);
        assert_eq!(v2.list_notes().unwrap()[0].title, "Segredo");

        // Senha errada não importa — e não destrói nada.
        let tmp3 = TempDir::new().unwrap();
        let mut v3 = vault_in(&tmp3);
        assert!(v3.import_backup(&backup, "senha-errada-123456").is_err());
        assert!(!v3.exists());
    }

    #[test]
    fn trocar_senha_recifra_tudo() {
        let tmp = TempDir::new().unwrap();
        let mut v = unlocked_vault(&tmp, "senha-antiga-forte-123");
        v.save_note(None, "Nota".into(), "corpo".into(), "Geral".into(), vec![])
            .unwrap();
        v.change_password("senha-antiga-forte-123", "senha-nova-forte-456")
            .unwrap();
        v.lock();
        assert!(v.unlock("senha-antiga-forte-123").is_err());
        v.unlock("senha-nova-forte-456").unwrap();
        assert_eq!(v.list_notes().unwrap().len(), 1);
    }

    #[test]
    fn travamento_manual_zera_estado() {
        let tmp = TempDir::new().unwrap();
        let mut v = unlocked_vault(&tmp, "senha-mestra-forte-123");
        v.save_note(None, "N".into(), "b".into(), "Geral".into(), vec![])
            .unwrap();
        v.lock();
        assert!(v.is_locked());
        assert!(matches!(v.list_notes(), Err(VaultError::Locked)));
    }

    #[test]
    fn arquivo_corrompido_nao_abre() {
        let tmp = TempDir::new().unwrap();
        let mut v = unlocked_vault(&tmp, "senha-mestra-forte-123");
        v.lock();
        let path = tmp.path().join("vault.nbvault");
        fs::write(&path, b"{json quebrado").unwrap();
        assert!(v.unlock("senha-mestra-forte-123").is_err());
        fs::write(&path, b"{\"magic\":\"outra-coisa\",\"version\":1,\"salt_b64\":\"AAAAAAAAAAAAAAAAAAAAAA==\",\"verifier_b64\":\"AA==\",\"notes\":[]}").unwrap();
        assert!(v.unlock("senha-mestra-forte-123").is_err());
    }

    #[test]
    fn caminho_de_backup_invalido_e_rejeitado() {
        let tmp = TempDir::new().unwrap();
        let mut v = unlocked_vault(&tmp, "senha-mestra-forte-123");
        assert!(v.export_backup(&tmp.path().join("backup.txt")).is_err());
        assert!(v.export_backup(tmp.path()).is_err());
    }
