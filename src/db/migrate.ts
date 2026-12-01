import { ensureDbReady, closeDb } from "./index";

async function main() {
  console.log("[NutriDay] Running PostgreSQL schema migration...");
  await ensureDbReady();
  console.log("[NutriDay] Migration completed successfully.");
  await closeDb();
}

main().catch((err) => {
  console.error("[NutriDay] Migration failed:", err);
  process.exit(1);
});
