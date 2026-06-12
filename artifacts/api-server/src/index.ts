import app from "./app";
import { logger } from "./lib/logger";
import { bot } from "./bot/index";

const rawPort = process.env["PORT"];

if (!rawPort) {
  throw new Error("PORT environment variable is required but was not provided.");
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

app.listen(port, (err) => {
  if (err) {
    logger.error({ err }, "Error listening on port");
    process.exit(1);
  }
  logger.info({ port }, "Server listening");
});

// Launch Telegram bot in long-polling mode
bot.launch()
  .then(() => logger.info("NeedIt Bot started (polling)"))
  .catch((err) => logger.error({ err }, "Failed to start bot"));

// Graceful shutdown
process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));
