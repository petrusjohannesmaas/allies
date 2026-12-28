mod backup;

use tauri::Manager;
use tauri_plugin_sql::{Builder, Migration, MigrationKind};

/// Every migration the app runs on `sqlite:allies.db`, oldest first. sqlx
/// refuses a database whose applied migration has changed, so a change to one
/// of these files is a new, higher-numbered file rather than an edit.
fn migrations() -> Vec<Migration> {
    vec![
        Migration {
            version: 1,
            description: "init",
            sql: include_str!("../migrations/0001_init.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 2,
            description: "phone_and_header",
            sql: include_str!("../migrations/0002_phone_and_header.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 3,
            description: "contact_about",
            sql: include_str!("../migrations/0003_contact_about.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 4,
            description: "tasks",
            sql: include_str!("../migrations/0004_tasks.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 5,
            description: "interactions",
            sql: include_str!("../migrations/0005_interactions.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 6,
            description: "done marks",
            sql: include_str!("../migrations/0006_done.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 7,
            description: "favourite contacts",
            sql: include_str!("../migrations/0007_favourite_contacts.sql"),
            kind: MigrationKind::Up,
        },
        Migration {
            version: 8,
            description: "contact import",
            sql: include_str!("../migrations/0008_contact_import.sql"),
            kind: MigrationKind::Up,
        },
    ]
}

/// Writes the export where the user chose in the save window. The fs plugin is
/// limited to the pictures folder, so this writes contact files and nothing else.
#[tauri::command]
fn write_contact_file(path: std::path::PathBuf, text: String) -> Result<(), String> {
    if !path.extension().is_some_and(|extension| extension.eq_ignore_ascii_case("vcf")) {
        return Err("Choose a file name ending in .vcf.".to_string());
    }
    std::fs::write(path, text).map_err(|error| error.to_string())
}

/// Saves the database, pictures and settings to one file at the chosen path.
#[tauri::command]
async fn back_up(app: tauri::AppHandle, path: std::path::PathBuf) -> Result<(), String> {
    let data_dir = app.path().app_config_dir().map_err(|error| error.to_string())?;
    backup::write_backup(&data_dir, &path).await
}

/// Checks and unpacks a backup, then restarts the app, which swaps it in. It
/// returns only when the file was refused.
#[tauri::command]
async fn restore(app: tauri::AppHandle, path: std::path::PathBuf) -> Result<(), String> {
    let data_dir = app.path().app_config_dir().map_err(|error| error.to_string())?;
    let newest = migrations().iter().map(|migration| migration.version).max().unwrap_or_default();
    backup::stage_restore(&path, &data_dir, newest).await?;
    app.restart()
}

/// Swaps in a staged restore. It is registered before the store and SQL
/// plugins, because the SQL plugin opens the database while it loads.
fn finish_restore() -> tauri::plugin::TauriPlugin<tauri::Wry> {
    tauri::plugin::Builder::new("restore")
        .setup(|app, _| Ok(backup::finish_restore(&app.path().app_config_dir()?)?))
        .build()
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        .invoke_handler(tauri::generate_handler![write_contact_file, back_up, restore])
        .plugin(finish_restore())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_store::Builder::new().build())
        .plugin(
            Builder::default()
                .add_migrations("sqlite:allies.db", migrations())
                .build(),
        );

    // Only the end-to-end builds enable the `wdio` feature, so a normal build
    // has no WebDriver server to reach.
    #[cfg(feature = "wdio")]
    let builder = builder
        .plugin(tauri_plugin_wdio::init())
        .plugin(tauri_plugin_wdio_webdriver::init());

    builder
        .run(tauri::generate_context!())
        .expect("error while running the Allies app");
}

#[cfg(test)]
mod tests {
    use super::migrations;

    #[test]
    fn versions_are_unique() {
        let versions: Vec<i64> = migrations().iter().map(|m| m.version).collect();
        let mut sorted = versions.clone();
        sorted.sort_unstable();
        sorted.dedup();
        assert_eq!(versions, sorted, "migration versions repeat: {versions:?}");
    }

    #[test]
    fn versions_are_ascending() {
        let versions: Vec<i64> = migrations().iter().map(|m| m.version).collect();
        let mut sorted = versions.clone();
        sorted.sort_unstable();
        assert_eq!(versions, sorted, "migration versions are out of order: {versions:?}");
    }

    #[test]
    fn every_migration_has_sql() {
        for migration in migrations() {
            assert!(!migration.sql.trim().is_empty(), "migration {} has no SQL", migration.version);
        }
    }
}