//! Backup and restore of the data folder, which DESIGN.md describes under
//! "Data location". Every path is an argument, so the tests run on temporary
//! folders.

use sqlx::sqlite::SqliteConnectOptions;
use sqlx::{ConnectOptions, Connection};
use std::fs::{self, File};
use std::io;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};
use zip::write::SimpleFileOptions;
use zip::{ZipArchive, ZipWriter};

/// The names inside a backup, which are the names in the data folder.
const DATABASE: &str = "allies.db";
const PICTURES: &str = "pictures";
const SETTINGS: &str = "settings.json";

/// A staged restore waits in the data folder's name with this added.
const STAGED: &str = "restore";

/// Writes the database, the pictures and the settings to one zip file.
pub async fn write_backup(data_dir: &Path, zip_path: &Path) -> Result<(), String> {
    if is_inside(zip_path, data_dir) {
        return Err("Choose a place outside the app's own data folder.".to_string());
    }
    // Both are written beside the chosen file, so a backup that fails leaves
    // an earlier one of the same name as it was.
    let copy = beside(zip_path, "db-copy");
    let partial = beside(zip_path, "partial");
    let written = write_zip(data_dir, &copy, &partial)
        .await
        .and_then(|()| fs::rename(&partial, zip_path).map_err(|error| error.to_string()));
    let _ = fs::remove_file(&copy);
    let _ = fs::remove_file(&partial);
    written.map_err(|error| format!("The backup could not be written: {error}"))
}

async fn write_zip(data_dir: &Path, copy: &Path, partial: &Path) -> Result<(), String> {
    // VACUUM INTO refuses a file that exists, and it reads what the app has
    // committed but not yet moved out of the write-ahead log.
    let _ = fs::remove_file(copy);
    let target = copy.to_str().ok_or("the path is not valid text")?;
    let mut db = SqliteConnectOptions::new()
        .filename(data_dir.join(DATABASE))
        .connect()
        .await
        .map_err(|error| error.to_string())?;
    let copied = sqlx::query("VACUUM INTO ?").bind(target).execute(&mut db).await;
    db.close().await.map_err(|error| error.to_string())?;
    copied.map_err(|error| error.to_string())?;

    let mut files = vec![(DATABASE.to_string(), copy.to_path_buf())];
    if data_dir.join(SETTINGS).is_file() {
        files.push((SETTINGS.to_string(), data_dir.join(SETTINGS)));
    }
    if data_dir.join(PICTURES).is_dir() {
        for entry in fs::read_dir(data_dir.join(PICTURES)).map_err(|error| error.to_string())? {
            let entry = entry.map_err(|error| error.to_string())?;
            let name = format!("{PICTURES}/{}", entry.file_name().to_string_lossy());
            files.push((name, entry.path()));
        }
    }
    add_to_zip(&files, partial).map_err(|error| error.to_string())
}

fn add_to_zip(files: &[(String, PathBuf)], partial: &Path) -> io::Result<()> {
    let mut zip = ZipWriter::new(File::create(partial)?);
    for (name, path) in files {
        zip.start_file(name.as_str(), SimpleFileOptions::default())?;
        io::copy(&mut File::open(path)?, &mut zip)?;
    }
    zip.finish()?.sync_all()
}

/// True when the file would land in the folder, or in one below it.
fn is_inside(path: &Path, folder: &Path) -> bool {
    let resolved = |path: &Path| fs::canonicalize(path).unwrap_or_else(|_| path.to_path_buf());
    path.parent().is_some_and(|parent| resolved(parent).starts_with(resolved(folder)))
}

/// `path` with `.suffix` added after its whole name.
fn beside(path: &Path, suffix: &str) -> PathBuf {
    let mut name = path.as_os_str().to_owned();
    name.push(".");
    name.push(suffix);
    PathBuf::from(name)
}

/// Checks a backup and unpacks it beside the data folder, ready to be swapped in.
/// It gets its staged name only after every check passes.
pub async fn stage_restore(zip_path: &Path, data_dir: &Path, newest_migration: i64) -> Result<(), String> {
    let partial = beside(data_dir, "restore.partial");
    let staged = beside(data_dir, STAGED);
    // A stop during an earlier restore may have left a part of one behind.
    let _ = fs::remove_dir_all(&partial);
    let checked = match unpack(zip_path, &partial) {
        Ok(()) => check_database(&partial.join(DATABASE), newest_migration).await,
        Err(message) => Err(message),
    };
    let result = checked.and_then(|()| {
        let _ = fs::remove_dir_all(&staged);
        fs::rename(&partial, &staged).map_err(cannot_unpack)
    });
    if result.is_err() {
        let _ = fs::remove_dir_all(&partial);
    }
    result
}

const NOT_A_BACKUP: &str = "This file is not an Allies backup, or it is damaged.";
const DAMAGED_DATABASE: &str = "The database in this backup is damaged.";

fn cannot_unpack(error: io::Error) -> String {
    format!("The backup could not be unpacked: {error}")
}

fn unpack(zip_path: &Path, folder: &Path) -> Result<(), String> {
    let file = File::open(zip_path).map_err(|error| format!("The file could not be opened: {error}"))?;
    let mut zip = ZipArchive::new(file).map_err(|_| NOT_A_BACKUP.to_string())?;
    fs::create_dir_all(folder).map_err(cannot_unpack)?;
    for index in 0..zip.len() {
        let mut entry = zip.by_index(index).map_err(|_| NOT_A_BACKUP.to_string())?;
        let name = entry
            .enclosed_name()
            .ok_or("This backup holds a file that would land outside the app's folder.")?;
        if entry.is_dir() {
            continue;
        }
        let target = folder.join(name);
        if let Some(parent) = target.parent() {
            fs::create_dir_all(parent).map_err(cannot_unpack)?;
        }
        // Copying by hand writes every entry as a plain file, never a link.
        let mut out = File::create(target).map_err(cannot_unpack)?;
        io::copy(&mut entry, &mut out).map_err(cannot_unpack)?;
    }
    Ok(())
}

/// An older database is fine, because the app migrates it when it starts.
async fn check_database(path: &Path, newest_migration: i64) -> Result<(), String> {
    if !path.is_file() {
        return Err("This file is not an Allies backup: it holds no Allies database.".to_string());
    }
    let mut db = SqliteConnectOptions::new()
        .filename(path)
        .connect()
        .await
        .map_err(|_| DAMAGED_DATABASE.to_string())?;
    let checked: Result<String, _> = sqlx::query_scalar("PRAGMA quick_check").fetch_one(&mut db).await;
    let version: Result<Option<i64>, _> =
        sqlx::query_scalar("SELECT MAX(version) FROM _sqlx_migrations").fetch_one(&mut db).await;
    let _ = db.close().await;

    if !checked.is_ok_and(|answer| answer == "ok") {
        return Err(DAMAGED_DATABASE.to_string());
    }
    match version {
        Ok(Some(version)) if version > newest_migration => {
            Err("This backup is from a newer version of Allies. Update the app, then restore it.".to_string())
        }
        Ok(Some(_)) => Ok(()),
        _ => Err("This file is not an Allies backup: its database was not made by Allies.".to_string()),
    }
}

/// Swaps a staged restore in, before anything opens a file in the data folder.
pub fn finish_restore(data_dir: &Path) -> io::Result<()> {
    let staged = beside(data_dir, STAGED);
    if !staged.is_dir() {
        return Ok(());
    }
    let time = SystemTime::now().duration_since(UNIX_EPOCH).unwrap_or_default().as_millis();
    // The data folder is already gone after a stop between these two renames.
    if data_dir.exists() {
        fs::rename(data_dir, beside(data_dir, &format!("before-restore-{time}")))?;
    }
    fs::rename(staged, data_dir)
}

#[cfg(test)]
mod tests {
    use super::*;
    use sqlx::sqlite::{SqliteConnection, SqliteJournalMode};
    use std::io::Read;
    use tauri::async_runtime::block_on;

    /// A database with one contact, at the given migration, left open in WAL mode.
    async fn database(path: &Path, name: &str, version: i64) -> SqliteConnection {
        let mut db = SqliteConnectOptions::new()
            .filename(path)
            .create_if_missing(true)
            .journal_mode(SqliteJournalMode::Wal)
            .connect()
            .await
            .unwrap();
        sqlx::query("CREATE TABLE contacts (first_name TEXT)").execute(&mut db).await.unwrap();
        sqlx::query("CREATE TABLE _sqlx_migrations (version BIGINT)").execute(&mut db).await.unwrap();
        sqlx::query("INSERT INTO contacts VALUES (?)").bind(name).execute(&mut db).await.unwrap();
        sqlx::query("INSERT INTO _sqlx_migrations VALUES (?)").bind(version).execute(&mut db).await.unwrap();
        db
    }

    async fn names(path: &Path) -> Vec<String> {
        let mut db = SqliteConnectOptions::new().filename(path).connect().await.unwrap();
        let names = sqlx::query_scalar("SELECT first_name FROM contacts").fetch_all(&mut db).await.unwrap();
        db.close().await.unwrap();
        names
    }

    fn entry(zip_path: &Path, name: &str) -> Vec<u8> {
        let mut zip = zip::ZipArchive::new(fs::File::open(zip_path).unwrap()).unwrap();
        let mut bytes = Vec::new();
        zip.by_name(name).unwrap().read_to_end(&mut bytes).unwrap();
        bytes
    }

    #[test]
    fn a_backup_holds_the_database_pictures_and_settings() {
        block_on(async {
            let root = tempfile::tempdir().unwrap();
            let data = root.path().join("data");
            fs::create_dir_all(data.join("pictures")).unwrap();
            fs::write(data.join("pictures/1-2.png"), [0u8, 159, 146, 150]).unwrap();
            fs::write(data.join("settings.json"), br#"{"theme":"dark"}"#).unwrap();
            let open = database(&data.join("allies.db"), "Ada", 1).await;
            let zip_path = root.path().join("backup.zip");

            write_backup(&data, &zip_path).await.unwrap();

            assert!(zip_path.exists(), "no backup file was written");
            assert_eq!(entry(&zip_path, "pictures/1-2.png"), [0u8, 159, 146, 150]);
            assert_eq!(entry(&zip_path, "settings.json"), br#"{"theme":"dark"}"#);
            let copy = root.path().join("copy.db");
            fs::write(&copy, entry(&zip_path, "allies.db")).unwrap();
            assert_eq!(names(&copy).await, ["Ada"]);
            open.close().await.unwrap();
        });
    }

    fn children(folder: &Path) -> Vec<String> {
        let mut names: Vec<String> = fs::read_dir(folder)
            .unwrap()
            .map(|entry| entry.unwrap().file_name().to_string_lossy().into_owned())
            .collect();
        names.sort();
        names
    }

    #[test]
    fn a_restore_replaces_the_data_and_keeps_the_old_folder() {
        block_on(async {
            let root = tempfile::tempdir().unwrap();
            let source = root.path().join("source");
            fs::create_dir_all(&source).unwrap();
            database(&source.join("allies.db"), "Ada", 1).await.close().await.unwrap();
            let zip_path = root.path().join("backup.zip");
            write_backup(&source, &zip_path).await.unwrap();

            let parent = root.path().join("config");
            let data = parent.join("data");
            fs::create_dir_all(data.join("pictures")).unwrap();
            fs::write(data.join("pictures/9-9.png"), b"grace").unwrap();
            database(&data.join("allies.db"), "Grace", 1).await.close().await.unwrap();

            stage_restore(&zip_path, &data, 1).await.unwrap();
            finish_restore(&data).unwrap();

            assert_eq!(names(&data.join("allies.db")).await, ["Ada"]);
            assert_eq!(children(&data), ["allies.db"]);
            let kept = children(&parent);
            assert_eq!(kept.len(), 2, "{kept:?}");
            assert!(kept[1].starts_with("data.before-restore-"), "{kept:?}");
            assert_eq!(names(&parent.join(&kept[1]).join("allies.db")).await, ["Grace"]);
        });
    }

    #[test]
    fn an_interrupted_restore_finishes_at_the_next_start() {
        let root = tempfile::tempdir().unwrap();
        let data = root.path().join("data");
        let staged = root.path().join("data.restore");
        fs::create_dir_all(&staged).unwrap();
        fs::write(staged.join("settings.json"), b"staged").unwrap();

        let swapped = finish_restore(&data);

        assert!(data.is_dir(), "the data folder is missing: {swapped:?}");
        assert_eq!(fs::read(data.join("settings.json")).unwrap(), b"staged");
        assert_eq!(children(root.path()), ["data"]);
    }

    fn zip_of(path: &Path, files: &[(&str, &[u8])]) {
        let mut zip = ZipWriter::new(fs::File::create(path).unwrap());
        for (name, bytes) in files {
            zip.start_file(*name, SimpleFileOptions::default()).unwrap();
            std::io::Write::write_all(&mut zip, bytes).unwrap();
        }
        zip.finish().unwrap();
    }

    #[test]
    fn refuses_files_it_cannot_restore() {
        block_on(async {
            let root = tempfile::tempdir().unwrap();
            let file = |name: &str| root.path().join(name);
            let good = file("good.db");
            database(&good, "Ada", 1).await.close().await.unwrap();
            let good = fs::read(good).unwrap();
            let newer = file("newer.db");
            database(&newer, "Ada", 3).await.close().await.unwrap();
            let newer = fs::read(newer).unwrap();
            // The header stays, and every page after the first is overwritten.
            let mut corrupt = good.clone();
            corrupt[4096..].fill(0xff);

            fs::write(file("text.zip"), "Not a backup.").unwrap();
            zip_of(&file("foreign.zip"), &[("settings.json", b"{}")]);
            zip_of(&file("corrupt.zip"), &[("allies.db", &corrupt)]);
            zip_of(&file("newer.zip"), &[("allies.db", &newer)]);
            zip_of(&file("evil.zip"), &[("allies.db", &good), ("../evil", b"x")]);

            let parent = file("config");
            let data = parent.join("data");
            fs::create_dir_all(&data).unwrap();
            fs::write(data.join("settings.json"), b"kept").unwrap();

            for (name, message) in [
                ("text.zip", "This file is not an Allies backup, or it is damaged."),
                ("foreign.zip", "This file is not an Allies backup: it holds no Allies database."),
                ("corrupt.zip", "The database in this backup is damaged."),
                ("newer.zip", "This backup is from a newer version of Allies. Update the app, then restore it."),
                ("evil.zip", "This backup holds a file that would land outside the app's folder."),
            ] {
                let refused = stage_restore(&file(name), &data, 2).await;

                assert_eq!(refused, Err(message.to_string()), "{name}");
                assert_eq!(children(&parent), ["data"], "{name}");
                assert_eq!(children(&data), ["settings.json"], "{name}");
                assert_eq!(fs::read(data.join("settings.json")).unwrap(), b"kept", "{name}");
                assert!(!file("evil").exists(), "{name}");
            }
        });
    }
}
