"use client";

import { useEffect, useReducer, useState, type ReactNode } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { adminRequest, useAdminGuard } from "@/lib/useAdminGuard";
import { lastPage, pageHref, pageRequest } from "@/lib/pagination";
import Pagination from "@/components/Pagination";

type PageResult<T> = { data: T[]; total: number };

// Редактор и список передают друг другу страницу и строку поиска в URL.
export function useListQuery() {
  const params = useSearchParams();
  const query = new URLSearchParams();
  for (const key of ["page", "search"]) {
    const value = params.get(key);
    if (value) query.set(key, value);
  }
  return query.size ? `?${query}` : "";
}

export function useAdminList<T>(endpoint: string, filterKey?: string, defaultFilter = "") {
  const { requireToken, handleError } = useAdminGuard();
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const filter = filterKey ? searchParams.get(filterKey) ?? defaultFilter : "";
  const params = { page: searchParams.get("page") ?? undefined };
  const { limit, offset } = pageRequest(params);
  const query = new URLSearchParams({ limit: String(limit), offset: String(offset) });
  if (filterKey && filter) query.set(filterKey, filter);
  const url = `${endpoint}?${query}`;
  const [result, setResult] = useState<(PageResult<T> & { url: string }) | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revision, reload] = useReducer((value: number) => value + 1, 0);

  useEffect(() => {
    if (!requireToken()) return;
    const controller = new AbortController();
    setError(null);
    adminRequest<PageResult<T>>(url, { signal: controller.signal })
      .then(({ data, total }) => {
        if (controller.signal.aborted) return;
        // Последняя страница может исчезнуть после удаления или смены статуса.
        if (offset > 0 && offset >= total) {
          const filters = filterKey && filter !== defaultFilter ? { [filterKey]: filter } : {};
          router.replace(pageHref(pathname, filters, lastPage(total, limit)));
          return;
        }
        setResult({ data, total, url });
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(handleError(err, "Не удалось загрузить список"));
      });
    return () => controller.abort();
  }, [url, revision, offset, limit, filterKey, filter, defaultFilter, pathname, router, requireToken, handleError]);

  const current = result?.url === url ? result : null;
  const filters = filterKey && filter !== defaultFilter ? { [filterKey]: filter } : {};
  const setFilter = (value: string) => {
    const next = filterKey && value !== defaultFilter ? { [filterKey]: value } : {};
    router.push(pageHref(pathname, next, 1));
  };

  return {
    items: current?.data ?? [],
    loaded: current !== null,
    pagination: { pathname, params: { ...params, ...filters }, total: current?.total ?? 0 },
    filter,
    setFilter,
    error,
    setError,
    handleError,
    reload
  };
}

type AdminListProps = {
  list: ReturnType<typeof useAdminList>;
  children: ReactNode;
};

export default function AdminList({ list, children }: AdminListProps) {
  const pagination = <Pagination {...list.pagination} />;
  return (
    <>
      {list.error && (
        <div className="kjar-admin__error" role="alert">
          {list.error}{" "}
          <button type="button" className="kjar-admin__action-link" onClick={list.reload}>
            Обновить список
          </button>
        </div>
      )}
      {list.loaded ? (
        <>
          {pagination}
          {children}
          {pagination}
        </>
      ) : !list.error && (
        <div className="kjar-admin__loading" role="status">Загрузка…</div>
      )}
    </>
  );
}
