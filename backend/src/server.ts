import app from "./app";
import { env } from "./config/env";
import { initDatabase } from "./db/init";

async function start() {
  try {
    await initDatabase();
    app.listen(env.port, "0.0.0.0", () => {
      console.log(`Server running on port ${env.port}`);
    });
  } catch (error) {
    console.error("Failed to start server:", error);
    process.exit(1);
  }
}

void start();
