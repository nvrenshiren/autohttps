#![cfg_attr(not(debug_assertions), windows_subsystem = "windows")]

mod desktop;

fn main() -> anyhow::Result<()> {
    desktop::run()
}
