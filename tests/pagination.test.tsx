import { describe, expect, test } from "bun:test";
import { renderToStaticMarkup } from "react-dom/server";
import Pagination from "../apps/web/components/Pagination";
import { pageRequest, pageHref, lastPage } from "../apps/web/lib/pagination";

describe("Страницы списка", () => {
  test.each([0, 1, 50, 100, 101, 501])("все %i записей доступны ровно один раз", (total) => {
    const rows = Array.from({ length: total }, (_, index) => total - index);
    const visible: number[] = [];
    const { limit } = pageRequest({});
    for (let page = 1; page <= lastPage(total, limit); page++) {
      const { offset } = pageRequest({ page: String(page) });
      visible.push(...rows.slice(offset, offset + limit));
    }
    expect(visible).toEqual(rows);
    expect(lastPage(total, limit)).toBe(Math.max(1, Math.ceil(total / limit)));
  });

  test("переход из старой ссылки с offset сохраняет фильтры и размер страницы", () => {
    const params = { limit: "20", offset: "100", search: "Ёж & Лис", species: "Кьяры" };
    expect(pageRequest(params)).toEqual({ limit: 20, offset: 100 });
    const link = new URL(pageHref("/characters", params, 7), "http://localhost");
    expect(link.searchParams.get("search")).toBe(params.search);
    expect(link.searchParams.get("species")).toBe(params.species);
    expect(link.searchParams.has("offset")).toBe(false);
    expect(pageRequest(Object.fromEntries(link.searchParams))).toEqual({ limit: 20, offset: 120 });
    expect(pageHref("/admin/characters", { page: "2" }, 1)).toBe("/admin/characters");
  });

  test("неверные номера не попадают в запрос к базе", () => {
    for (const value of ["0", "-1", "2.5", "NaN", "Infinity", "9007199254740991"]) {
      expect(pageRequest({ page: value, limit: value })).toEqual({ limit: 50, offset: 0 });
    }
  });

  test("на первой странице есть ссылка за пределы первых ста записей", () => {
    const html = renderToStaticMarkup(
      <Pagination pathname="/admin/characters" params={{}} total={165} />
    );
    expect(html).toContain("1–50 из 165");
    expect(html).toContain('href="/admin/characters?page=4"');
    expect(html).toContain('rel="next"');
    expect(html).not.toContain('rel="prev"');
  });

  test("на последней странице нет перехода вперёд, а назад можно вернуться с фильтром", () => {
    const html = renderToStaticMarkup(
      <Pagination pathname="/admin/characters" params={{ page: "3", search: "fox" }} total={101} />
    );
    expect(html).toContain("101 из 101");
    expect(html).toContain('href="/admin/characters?search=fox"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('rel="prev"');
    expect(html).not.toContain('rel="next"');
  });

  test("после удаления последней записи лишняя страница исчезает", () => {
    expect(lastPage(51, 50)).toBe(2);
    expect(lastPage(50, 50)).toBe(1);
    expect(renderToStaticMarkup(
      <Pagination pathname="/admin/characters" params={{}} total={50} />
    )).toBe("");
  });
});
