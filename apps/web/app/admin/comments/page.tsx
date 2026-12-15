"use client";

import { useState } from "react";
import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";
import AdminList, { useAdminList } from "@/components/admin/AdminList";
import { adminRequest } from "@/lib/useAdminGuard";

interface CommentRow {
  id: number;
  targetType: string;
  targetId: number;
  authorName: string;
  content: string;
  image: string | null;
  parentId: number | null;
  isApproved: boolean;
  createdAt: string;
}

const TARGET_LABELS: Record<string, string> = {
  post: "Пост",
  event: "Ивент",
  article: "Статья"
};

export default function AdminCommentsPage() {
  const list = useAdminList<CommentRow>("/comments", "approved");
  const { items: comments, filter, setFilter, setError, handleError } = list;
  const [deleteModal, setDeleteModal] = useState<CommentRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const toggleApproval = async (comment: CommentRow) => {
    try {
      await adminRequest(`/comments/${comment.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isApproved: !comment.isApproved })
      });
      list.reload();
    } catch (updateError) {
      setError(handleError(updateError, "Не удалось изменить видимость"));
    }
  };

  const confirmDelete = async () => {
    if (!deleteModal) return;

    setDeleting(true);
    try {
      await adminRequest(`/comments/${deleteModal.id}`, { method: "DELETE" });
      list.reload();
    } catch (deleteError) {
      setError(handleError(deleteError, "Не удалось удалить комментарий"));
    } finally {
      setDeleting(false);
      setDeleteModal(null);
    }
  };

  return (
    <div className="kjar-admin">
      <div className="kjar-admin__header">
        <h1 className="kjar-admin__title">Комментарии</h1>
      </div>

      <div className="kjar-admin__content">
        <div className="kjar-admin__toolbar">
          <div className="kjar-field">
            <label className="kjar-label" htmlFor="comment-filter">
              Видимость
            </label>
            <select
              className="kjar-select"
              id="comment-filter"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="">Все</option>
              <option value="true">Показаны</option>
              <option value="false">Скрытые</option>
            </select>
          </div>
        </div>

        <AdminList list={list}>
          {comments.length === 0 ? (
            <div className="kjar-admin__empty">
              <p>Комментариев нет</p>
            </div>
          ) : (
            <div className="kjar-admin__table-wrap">
              <table className="kjar-admin__table">
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Автор</th>
                    <th>Где</th>
                    <th>Текст</th>
                    <th>Видимость</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {comments.map((comment) => (
                    <tr key={comment.id}>
                      <td>{new Date(comment.createdAt).toLocaleString("ru-RU")}</td>
                      <td>{comment.authorName}</td>
                      <td>
                        {TARGET_LABELS[comment.targetType] || comment.targetType} №{comment.targetId}
                        {comment.parentId ? " · ответ" : ""}
                      </td>
                      <td>{comment.content}</td>
                      <td>{comment.isApproved ? "Показан" : "Скрыт"}</td>
                      <td>
                        <div className="kjar-admin__actions">
                          <button
                            type="button"
                            className="kjar-admin__action-link"
                            onClick={() => toggleApproval(comment)}
                          >
                            {comment.isApproved ? "Скрыть" : "Вернуть"}
                          </button>
                          <button
                            type="button"
                            className="kjar-admin__action-link kjar-admin__action-link--danger"
                            onClick={() => setDeleteModal(comment)}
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
        title="Удалить комментарий?"
        message="Комментарий и ответы на него будут удалены без возможности восстановления."
        itemName={deleteModal?.authorName}
        loading={deleting}
      />
    </div>
  );
}
