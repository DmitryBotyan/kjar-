"use client";

import { useState } from "react";
import Link from "next/link";
import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";
import AdminList, { useAdminList } from "@/components/admin/AdminList";
import { adminRequest } from "@/lib/useAdminGuard";

interface ThreadRow {
  id: number;
  slug: string;
  title: string;
  category: string | null;
  authorName: string | null;
  isLocked: boolean;
  isPinned: boolean;
  messageCount: number;
  updatedAt: string;
}

export default function AdminThreadsPage() {
  const list = useAdminList<ThreadRow>("/threads");
  const { items: threads, setError, handleError } = list;
  const [deleteModal, setDeleteModal] = useState<ThreadRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const patchThread = async (thread: ThreadRow, changes: Partial<ThreadRow>) => {
    try {
      await adminRequest(`/threads/${thread.slug}`, {
        method: "PATCH",
        body: JSON.stringify(changes)
      });
      list.reload();
    } catch (updateError) {
      setError(handleError(updateError, "Не удалось изменить тему"));
    }
  };

  const confirmDelete = async () => {
    if (!deleteModal) return;

    setDeleting(true);
    try {
      await adminRequest(`/threads/${deleteModal.slug}`, { method: "DELETE" });
      list.reload();
    } catch (deleteError) {
      setError(handleError(deleteError, "Не удалось удалить тему"));
    } finally {
      setDeleting(false);
      setDeleteModal(null);
    }
  };

  return (
    <div className="kjar-admin">
      <div className="kjar-admin__header">
        <h1 className="kjar-admin__title">Обсуждения</h1>
      </div>

      <div className="kjar-admin__content">
        <AdminList list={list}>
          {threads.length === 0 ? (
            <div className="kjar-admin__empty">
              <p>Тем пока нет</p>
            </div>
          ) : (
            <div className="kjar-admin__table-wrap">
              <table className="kjar-admin__table">
                <thead>
                  <tr>
                    <th>Тема</th>
                    <th>Раздел</th>
                    <th>Автор</th>
                    <th>Сообщений</th>
                    <th>Обновлено</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {threads.map((thread) => (
                    <tr key={thread.id}>
                      <td>
                        {thread.title}
                        {thread.isPinned ? " · закреплена" : ""}
                        {thread.isLocked ? " · закрыта" : ""}
                      </td>
                    <td>{thread.category || "Без раздела"}</td>
                    <td>{thread.authorName || "Не указан"}</td>
                      <td>{thread.messageCount}</td>
                      <td>{new Date(thread.updatedAt).toLocaleDateString("ru-RU")}</td>
                      <td>
                        <div className="kjar-admin__actions">
                          <Link
                            className="kjar-admin__action-link"
                            href={`/discussions/${thread.slug}`}
                          >
                            Открыть
                          </Link>
                          <button
                            type="button"
                            className="kjar-admin__action-link"
                            onClick={() => patchThread(thread, { isPinned: !thread.isPinned })}
                          >
                            {thread.isPinned ? "Открепить" : "Закрепить"}
                          </button>
                          <button
                            type="button"
                            className="kjar-admin__action-link"
                            onClick={() => patchThread(thread, { isLocked: !thread.isLocked })}
                          >
                            {thread.isLocked ? "Открыть ответы" : "Закрыть тему"}
                          </button>
                          <button
                            type="button"
                            className="kjar-admin__action-link kjar-admin__action-link--danger"
                            onClick={() => setDeleteModal(thread)}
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
        isOpen={Boolean(deleteModal)}
        onClose={() => setDeleteModal(null)}
        onConfirm={confirmDelete}
        title="Удалить тему?"
        message="Тема удалится вместе со всеми сообщениями. Это действие нельзя отменить."
        itemName={deleteModal?.title}
        loading={deleting}
      />
    </div>
  );
}
