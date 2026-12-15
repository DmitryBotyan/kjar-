import { describe, expect, test } from "bun:test";
import type { Response } from "express";
import type { AuthRequest } from "./auth.js";
import { rateLimit } from "./rateLimit.js";

// Как на входе через nginx: внутренние запросы без X-Forwarded-For
// проходят без проверки и не воспроизвели бы ошибку редакции.
function request(limit: ReturnType<typeof rateLimit>, id: number, role: string) {
  const req = {
    headers: { "x-forwarded-for": "192.0.2.1" },
    ip: "192.0.2.1",
    user: { id, username: "tester", role }
  } as AuthRequest;
  let status = 0;
  const res = {
    status(code: number) {
      status = code;
      return this;
    },
    json() {}
  } as Response;
  limit(req, res, () => { status = 200; });
  return status;
}

describe("Загрузка изображений", () => {
  const upload = rateLimit(30, 60 * 60 * 1000, "upload");

  test.each(["admin", "mod"])("редактор %s может загрузить больше 30 изображений", (role) => {
    const id = role === "admin" ? 1 : 2;
    for (let i = 0; i < 35; i++) {
      expect(request(upload, id, role)).toBe(200);
    }
  });

  test("лимит обычного аккаунта сохраняется и не затрагивает соседний аккаунт", () => {
    for (let i = 0; i < 30; i++) expect(request(upload, 3, "user")).toBe(200);
    expect(request(upload, 3, "user")).toBe(429);
    expect(request(upload, 4, "user")).toBe(200);
    expect(request(upload, 3, "mod")).toBe(200);
    expect(request(upload, 3, "user")).toBe(429);
  });

  test.each(["auth", "comment-upload", "work-upload"])("отдельный лимит %s продолжает работать", (bucket) => {
    const limit = rateLimit(1, 60_000, bucket);
    expect(request(limit, 5, "admin")).toBe(200);
    expect(request(limit, 5, "admin")).toBe(429);
  });
});
