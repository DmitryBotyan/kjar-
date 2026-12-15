import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import type { AuthRequest } from "./auth.js";

interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

const store: RateLimitStore = {};

// Значения по умолчанию можно переопределить через .env
// (в dev страницы делают по несколько запросов, 100/15мин выбирается быстро)
const WINDOW_MS = Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000;
const MAX_REQUESTS = Number(process.env.RATE_LIMIT_MAX) || 100;

function getClientId(req: AuthRequest): string {
  // req.ip разворачивается в реальный адрес посетителя благодаря trust proxy
  const ip = req.ip || req.socket.remoteAddress || "unknown";
  const userId = req.user?.id;
  return userId ? `user:${userId}` : `ip:${ip}`;
}

/**
 * Серверные компоненты Next дергают API изнутри docker-сети, чтобы собрать
 * страницу. Такие запросы нельзя считать за посетителя: одна страница делает
 * их несколько, и общий лимит выбирался бы за пару десятков просмотров.
 * Отличаем по отсутствию X-Forwarded-For: его проставляет nginx на входе,
 * а порт API наружу не выставлен, подделать заголовок снаружи нельзя.
 * Следствие: в dev-стенде без nginx лимиты не применяются, проверять их
 * нужно запросами напрямую к API либо на боевом.
 */
function isInternalRequest(req: Request): boolean {
  return !req.headers["x-forwarded-for"];
}

function isStaffRole(role: unknown): boolean {
  return role === "mod" || role === "admin";
}

// Редакция работает в админке часами, и каждый раздел делает несколько
// запросов: общий лимит для посетителей выбирался за пару минут. Токен
// проверяется подписью, так что выдать себя за модератора без него нельзя.
function hasStaffToken(req: Request): boolean {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ") || !process.env.JWT_SECRET) return false;
  try {
    const payload = jwt.verify(header.slice(7), process.env.JWT_SECRET) as jwt.JwtPayload;
    return isStaffRole(payload.role);
  } catch {
    return false;
  }
}

export function rateLimit(
  maxRequests: number = MAX_REQUESTS,
  windowMs: number = WINDOW_MS,
  bucket: string = "global"
) {
  // У каждого лимитера свой счётчик: точечный лимит на вход не должен
  // расходовать общий лимит и наоборот
  return (req: AuthRequest, res: Response, next: NextFunction): void => {
    // Общий лимит срабатывает до authenticate. На /upload уже известна
    // текущая роль из БД, даже если с выдачи токена она изменилась.
    if (
      isInternalRequest(req) ||
      (bucket === "global" && hasStaffToken(req)) ||
      (bucket === "upload" && isStaffRole(req.user?.role))
    ) {
      next();
      return;
    }

    const clientId = `${bucket}:${getClientId(req)}`;
    const now = Date.now();
    const record = store[clientId];

    // Очистка старых записей (простая реализация, в продакшене использовать Redis)
    if (record && now > record.resetTime) {
      delete store[clientId];
    }

    const current = store[clientId];

    if (!current) {
      store[clientId] = {
        count: 1,
        resetTime: now + windowMs
      };
      next();
      return;
    }

    if (current.count >= maxRequests) {
      res.status(429).json({
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: "Превышен лимит запросов. Попробуйте позже.",
          details: {
            resetTime: new Date(current.resetTime).toISOString()
          }
        }
      });
      return;
    }

    current.count++;
    next();
  };
}

setInterval(() => {
  const now = Date.now();
  for (const [key, record] of Object.entries(store)) {
    if (now > record.resetTime) {
      delete store[key];
    }
  }
}, 5 * 60 * 1000);
