fn main() {
    // Re-embed the exe icon whenever an icon file changes (Cargo does not notice replaced icons on its own).
    println!("cargo:rerun-if-changed=icons");
    tauri_build::build()
}
