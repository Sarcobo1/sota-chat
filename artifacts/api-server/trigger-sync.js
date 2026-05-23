import { syncNews } from "./src/services/news";
import { logger } from "./src/lib/logger";

console.log("Triggering manual news sync...");
syncNews().then(() => {
  console.log("Manual sync finished.");
  process.exit(0);
}).catch(err => {
  console.error("Sync failed:", err);
  process.exit(1);
});
