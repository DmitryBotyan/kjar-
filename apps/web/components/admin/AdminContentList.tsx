"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { adminRequest } from "@/lib/useAdminGuard";
import AdminList, { useAdminList, useListQuery } from "./AdminList";
import DeleteConfirmModal from "./DeleteConfirmModal";

type ContentListProps<T> = {
  section: "characters" | "articles" | "posts" | "events";
  title: string;
  addLabel: string;
  empty: string;
  deleteTitle: string;
  itemName: (item: T) => string;
  columns: string[];
  children: (item: T) => ReactNode;
};

export default function AdminContentList<T extends { id: number; slug: string }>({
  section, title, addLabel, empty, deleteTitle, itemName, columns, children
}: ContentListProps<T>) {
  const list = useAdminList<T>(`/${section}`, "search");
  const query = useListQuery();
  const [target, setTarget] = useState<T | null>(null);
  const [deleting, setDeleting] = useState(false);
  const base = `/admin/${section}`;
  const searchLabel = section === "characters" ? "Имя или slug кьяра" : "Название или фрагмент текста";

  const confirmDelete = async () => {
    if (!target) return;
    setDeleting(true);
    try {
      const resource = section === "events" ? "posts" : section;
      await adminRequest(`/${resource}/${target.slug}`, { method: "DELETE" });
      list.reload();
    } catch (error) {
      list.setError(list.handleError(error, "Не удалось удалить запись"));
    } finally {
      setDeleting(false);
      setTarget(null);
    }
  };

  return (
    <div className="kjar-admin">
      <div className="kjar-admin__header">
        <h1 className="kjar-admin__title">{title}</h1>
        <Link href={`${base}/new`} className="kjar-button kjar-button--primary">
          {addLabel}
        </Link>
      </div>

      <div className="kjar-admin__content">
        <form
          className="kjar-searchbar"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            list.setFilter(String(data.get("search")).trim());
          }}
        >
          <input
            key={list.filter}
            className="kjar-input"
            type="search"
            name="search"
            aria-label={searchLabel}
            placeholder={searchLabel}
            defaultValue={list.filter}
          />
          <button type="submit" className="kjar-button">Найти</button>
          {list.filter && <Link href={base} className="kjar-button kjar-button--ghost">Сбросить</Link>}
        </form>

        <AdminList list={list}>
          {list.items.length === 0 ? (
            <div className="kjar-admin__empty">
              <p>{list.filter ? "Ничего не найдено. Измените запрос или сбросьте поиск." : empty}</p>
            </div>
          ) : (
            <div className="kjar-admin__table-wrap">
              <table className="kjar-admin__table">
                <thead>
                  <tr>
                    <th>ID</th>
                    {columns.map((label) => <th key={label}>{label}</th>)}
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {list.items.map((item) => (
                    <tr key={item.id}>
                      <td>{item.id}</td>
                      {children(item)}
                      <td>
                        <div className="kjar-admin__actions">
                          <Link href={`${base}/${item.slug}/edit${query}`} className="kjar-admin__action-link">
                            Редактировать
                          </Link>
                          <button
                            type="button"
                            className="kjar-admin__action-link kjar-admin__action-link--danger"
                            onClick={() => setTarget(item)}
                          >
                            Удалить
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminList>
      </div>

      <DeleteConfirmModal
        isOpen={Boolean(target)}
        onClose={() => setTarget(null)}
        onConfirm={confirmDelete}
        title={deleteTitle}
        message="После удаления запись нельзя будет восстановить."
        itemName={target ? itemName(target) : undefined}
        loading={deleting}
      />
    </div>
  );
}
