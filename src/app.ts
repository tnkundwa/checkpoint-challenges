import express from "express";

export interface AppOptions {
  /** Injected so tests do not have to wait. */
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const quotes = [
  { id: 1, text: "Ship small, ship often." },
  { id: 2, text: "A green build is a promise, not a guarantee." },
  { id: 3, text: "If it hurts, do it more often until it does not." },
  { id: 4, text: "You cannot fix what you cannot see." },
  { id: 5, text: "Secrets belong in a vault, never in a commit." },
];

export function createApp({ sleep = defaultSleep }: AppOptions = {}) {
  const app = express();

  // Lets the static site (served from another origin, such as S3) call this API.
  app.use((req, res, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type");
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok" });
  });

  app.get("/api/quotes", (_req, res) => {
    res.json(quotes);
  });

  app.get("/api/quotes/random", (_req, res) => {
    const quote = quotes[Math.floor(Math.random() * quotes.length)];
    console.log(`served quote ${quote.id}`);
    res.json(quote);
  });

  // Simulates a slow dependency: 500 to 2000 ms. Used to create latency.
  app.get("/api/slow", async (_req, res) => {
    await sleep(500 + Math.random() * 1500);
    res.json({ status: "slow but ok" });
  });

  // Always fails. Used to create errors on demand.
  app.get("/api/error", (_req, res) => {
    console.error("something went wrong on /api/error");
    res.status(500).json({ error: "boom" });
  });

  return app;
}
