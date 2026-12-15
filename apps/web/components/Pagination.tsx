import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { lastPage, pageHref, pageRequest } from "../lib/pagination";

type PaginationProps = {
  pathname: string;
  params: Record<string, string | undefined>;
  total: number;
  anchor?: string;
};

export default function Pagination({ pathname, params, total, anchor = "" }: PaginationProps) {
  const { limit, offset } = pageRequest(params);
  const current = Math.floor(offset / limit) + 1;
  const last = lastPage(total, limit);
  if (!total || (last === 1 && current === 1)) return null;

  const href = (page: number) => pageHref(pathname, params, page) + anchor;
  if (current > last) {
    return <Link className="kjar-link" href={href(last)}>К последней странице</Link>;
  }

  const firstRow = offset + 1;
  const lastRow = Math.min(offset + limit, total);
  const range = firstRow === lastRow ? firstRow : `${firstRow}–${lastRow}`;
  const pages = new Set([1, current - 1, current, current + 1, last]);
  const numbers = Array.from(pages).filter((page) => page >= 1 && page <= last);

  return (
    <nav className="kjar-pagination" aria-label="Страницы списка">
      <span className="kjar-pagination__range">{range} из {total}</span>
      <div className="kjar-pagination__links">
        {current > 1 && (
          <Link href={href(current - 1)} prefetch={false} rel="prev" aria-label="Предыдущая страница">
            <ChevronLeft aria-hidden="true" size={18} />
            <span>Назад</span>
          </Link>
        )}
        {numbers.map((page, index) => (
          <span className="kjar-pagination__number" key={page}>
            {index > 0 && page - numbers[index - 1] > 1 && <span aria-hidden="true">…</span>}
            {page === current ? (
              <span aria-current="page" aria-label={`Страница ${page}`}>{page}</span>
            ) : (
              <Link href={href(page)} prefetch={false} aria-label={`Страница ${page}`}>{page}</Link>
            )}
          </span>
        ))}
        {current < last && (
          <Link href={href(current + 1)} prefetch={false} rel="next" aria-label="Следующая страница">
            <span>Далее</span>
            <ChevronRight aria-hidden="true" size={18} />
          </Link>
        )}
      </div>
    </nav>
  );
}
