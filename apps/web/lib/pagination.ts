export type PageParams = {
  page?: string;
  limit?: string;
  offset?: string;
};

export function pageRequest(params: PageParams) {
  const size = Number(params.limit);
  const limit = Number.isInteger(size) && size > 0 && size <= 100 ? size : 50;
  const page = Number(params.page ?? 1);
  if (!Number.isSafeInteger(page) || page < 1) return { limit, offset: 0 };
  // Старые ссылки на публичные списки содержат offset вместо номера страницы.
  const offset = params.page === undefined
    ? Number(params.offset || 0)
    : (page - 1) * limit;
  return { limit, offset: Number.isSafeInteger(offset) && offset >= 0 ? offset : 0 };
}

export function lastPage(total: number, limit: number) {
  return Math.max(1, Math.ceil(total / limit));
}

export function pageHref(pathname: string, params: Record<string, string | undefined>, page: number) {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key !== "page" && key !== "offset" && typeof value === "string") query.set(key, value);
  }
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `${pathname}?${text}` : pathname;
}
