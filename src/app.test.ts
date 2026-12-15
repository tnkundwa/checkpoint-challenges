import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp, quotes } from "./app.js";

describe("Quote Board API", () => {
  const app = createApp({ sleep: async () => {} });

  it("GET /health returns ok", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("GET /api/quotes lists every quote", async () => {
    const res = await request(app).get("/api/quotes");
    expect(res.body).toHaveLength(quotes.length);
  });

  it("GET /api/quotes/random returns one known quote", async () => {
    const res = await request(app).get("/api/quotes/random");
    expect(quotes).toContainEqual(res.body);
  });

  it("GET /api/slow returns 200", async () => {
    const res = await request(app).get("/api/slow");
    expect(res.status).toBe(200);
  });

  it("GET /api/error returns 500", async () => {
    const res = await request(app).get("/api/error");
    expect(res.status).toBe(500);
  });
});
