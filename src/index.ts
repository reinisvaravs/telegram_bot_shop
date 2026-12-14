import "dotenv/config";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { webhookCallback } from "grammy";
import { bot } from "./bot.js";
import pool, { initDB } from "./db.js";

const WEBHOOK_PATH = "/telegram-webhook";

function getPort() {
  const port = Number(process.env.PORT ?? 3000);

  if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }

  return port;
}

function getWebhookBaseUrl() {
  const rawUrl =
    process.env.RENDER_EXTERNAL_URL || process.env.WEBHOOK_BASE_URL;

  if (!rawUrl) {
    return undefined;
  }

  const url = new URL(rawUrl);

  if (url.protocol !== "https:") {
    throw new Error("The webhook base URL must use HTTPS");
  }

  return url;
}

function getWebhookSecret() {
  const botToken = process.env.BOT_TOKEN;

  if (!botToken) {
    throw new Error("BOT_TOKEN is missing from the environment");
  }

  return createHash("sha256").update(botToken).digest("hex");
}

const baseUrl = getWebhookBaseUrl();

// init db tables
try {
  await initDB();
} catch (error) {
  await pool.end();
  throw new Error("Failed to connect to database", { cause: error });
}

if (baseUrl) {
  await startWebhook(baseUrl);
} else {
  await startPolling();
}

async function startPolling() {
  const stop = () => {
    void bot.stop().catch((error: unknown) => {
      console.error("Could not stop polling cleanly:", error);
    });
  };
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  try {
    await bot.start({
      onStart: ({ username }) => {
        console.log(`Long polling active as @${username}`);
      },
    });
  } finally {
    process.off("SIGINT", stop);
    process.off("SIGTERM", stop);
    await pool.end();
  }
}

async function startWebhook(baseUrl: URL) {
  const port = getPort();
  const webhookUrl = new URL(WEBHOOK_PATH, baseUrl).toString();
  const webhookSecret = getWebhookSecret();
  const handleWebhook = webhookCallback(bot, "http", {
    onTimeout: "return",
    timeoutMilliseconds: 9_000,
    secretToken: webhookSecret,
  });

  const server = createServer((request, response) => {
    const path = new URL(request.url ?? "/", "http://localhost").pathname;

    if (request.method === "GET" && (path === "/" || path === "/health")) {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end(JSON.stringify({ status: "ok" }));
      return;
    }

    if (request.method === "HEAD" && path === "/health") {
      response.writeHead(200, { "Content-Type": "application/json" });
      response.end();
      return;
    }

    if (request.method === "POST" && path === WEBHOOK_PATH) {
      void handleWebhook(request, response).catch((error: unknown) => {
        const message = error instanceof Error ? error.message : "Unknown error";
        console.error("Webhook request failed:", message);

        if (!response.headersSent) {
          response.writeHead(500);
        }

        response.end();
      });
      return;
    }

    response.writeHead(404);
    response.end();
  });

  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, "0.0.0.0", () => {
        server.off("error", reject);
        resolve();
      });
    });

    const botInfo = await bot.api.getMe();
    await bot.api.setWebhook(webhookUrl, { secret_token: webhookSecret });
    console.log(`Webhook active as @${botInfo.username} on port ${port}`);
  } catch (error) {
    server.close();
    await pool.end();
    throw error;
  }

  let shutdownStarted = false;

  async function shutDown(signal: NodeJS.Signals) {
    if (shutdownStarted) {
      return;
    }

    shutdownStarted = true;
    console.log(`Received ${signal}; closing the webhook server.`);

    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
    await pool.end();
  }

  process.once("SIGINT", () => void shutDown("SIGINT"));
  process.once("SIGTERM", () => void shutDown("SIGTERM"));
}
