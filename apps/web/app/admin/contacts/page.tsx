"use client";

import { useState } from "react";
import DeleteConfirmModal from "@/components/admin/DeleteConfirmModal";
import AdminList, { useAdminList } from "@/components/admin/AdminList";
import { adminRequest } from "@/lib/useAdminGuard";
import { useDictionary } from "@/lib/useDictionaries";
import { labelFor } from "@/lib/dictionaries";

interface ContactRequest {
  id: number;
  name: string;
  contact: string;
  requestType?: string | null;
  subject: string;
  message: string;
  attachments?: string | null;
  imagesJson?: string[] | null;
  status: string;
  createdAt: string;
}

const STATUSES = [
  { value: "new", label: "Новое" },
  { value: "in_progress", label: "В работе" },
  { value: "done", label: "Закрыто" }
];

export default function AdminContactsPage() {
  const list = useAdminList<ContactRequest>("/contacts", "status");
  const { items: requests, filter, setFilter, setError, handleError } = list;
  const { entries: requestTypes } = useDictionary("contact_request_type");
  const [deleteModal, setDeleteModal] = useState<ContactRequest | null>(null);
  const [deleting, setDeleting] = useState(false);

  const changeStatus = async (request: ContactRequest, status: string) => {
    try {
      await adminRequest(`/contacts/${request.id}`, {
        method: "PATCH",
        body: JSON.stringify({ status })
      });
      list.reload();
    } catch (updateError) {
      setError(handleError(updateError, "Не удалось изменить статус"));
    }
  };

  const confirmDelete = async () => {
    if (!deleteModal) return;

    setDeleting(true);
    try {
      await adminRequest(`/contacts/${deleteModal.id}`, { method: "DELETE" });
      list.reload();
    } catch (deleteError) {
      setError(handleError(deleteError, "Не удалось удалить обращение"));
    } finally {
      setDeleting(false);
      setDeleteModal(null);
    }
  };

  return (
    <div className="kjar-admin">
      <div className="kjar-admin__header">
        <h1 className="kjar-admin__title">Обращения</h1>
      </div>

      <div className="kjar-admin__content">
        <div className="kjar-admin__toolbar">
          <div className="kjar-field">
            <label className="kjar-label" htmlFor="contact-status-filter">
              Статус
            </label>
            <select
              className="kjar-select"
              id="contact-status-filter"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            >
              <option value="">Все</option>
              {STATUSES.map((status) => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <AdminList list={list}>
          {requests.length === 0 ? (
            <div className="kjar-admin__empty">
              <p>Обращений нет</p>
            </div>
          ) : (
            <div className="kjar-admin__table-wrap">
              <table className="kjar-admin__table">
                <thead>
                  <tr>
                    <th>Дата</th>
                    <th>Имя</th>
                    <th>Связь</th>
                    <th>Тип</th>
                    <th>Тема и сообщение</th>
                    <th>Статус</th>
                    <th>Действия</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((request) => (
                    <tr key={request.id}>
                      <td>{new Date(request.createdAt).toLocaleString("ru-RU")}</td>
                      <td>{request.name}</td>
                      <td>{request.contact}</td>
                    <td>{labelFor(requestTypes, request.requestType) || "Не указан"}</td>
                      <td>
                        <strong>{request.subject}</strong>
                        <br />
                        {request.message}
                        {/* Ссылки показаны текстом: их прислал посетитель, открывать вслепую не стоит */}
                        {request.attachments && (
                          <p className="kjar-admin__note kjar-admin__pre">{request.attachments}</p>
                        )}
                        {request.imagesJson && request.imagesJson.length > 0 && (
                          <div className="kjar-admin__thumbs">
                            {request.imagesJson.map((url) => (
                              <a key={url} href={url} target="_blank" rel="noreferrer">
                                <img src={url} alt="Приложение к обращению" loading="lazy" />
                              </a>
                            ))}
                          </div>
                        )}
                      </td>
                      <td>
                        <select
                          className="kjar-select"
                          value={request.status}
                          aria-label={`Статус обращения от ${request.name}`}
                          onChange={(event) => changeStatus(request, event.target.value)}
                        >
                          {STATUSES.map((status) => (
                            <option key={status.value} value={status.value}>
                              {status.label}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td>
                        <div className="kjar-admin__actions">
                          <button
                            type="button"
                            className="kjar-admin__action-link kjar-admin__action-link--danger"
                            onClick={() => setDeleteModal(request)}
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
        title="Удалить обращение?"
        message="Обращение будет удалено без возможности восстановления."
        itemName={deleteModal?.subject}
        loading={deleting}
      />
    </div>
  );
}
