import { readdirSync, copyFileSync } from "node:fs";
const dir = new URL("../../target/release/bundle/nsis/", import.meta.url);
const f = readdirSync(dir).filter(n => n.startsWith("Fluent Data_") || n.startsWith("fluent-data_")).sort().pop();
if (!f) throw new Error("Không tìm thấy bộ cài NSIS");
copyFileSync(new URL(encodeURIComponent(f), dir), new URL("fluent-data-setup.exe", dir));
console.log("=> target/release/bundle/nsis/fluent-data-setup.exe");
