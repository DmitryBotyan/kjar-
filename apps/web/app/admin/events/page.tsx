"use client";

import AdminContentList from "@/components/admin/AdminContentList";
import type { Post } from "@/lib/types";

export default function AdminEventsPage() {
  return (
    <AdminContentList<Post>
      section="events"
      title="Управление ивентами"
      addLabel="Добавить ивент"
      empty="Ивентов пока нет"
      deleteTitle="Удалить ивент?"
      itemName={(event) => event.title}
      columns={["Название", "Slug", "Формат", "Дата", "Создано"]}
    >
      {(event) => (
        <>
          <td>{event.title}</td>
          <td>{event.slug}</td>
          <td>{event.eventFormat || "-"}</td>
          <td>{event.publishedAt ? new Date(event.publishedAt).toLocaleDateString("ru-RU") : "-"}</td>
          <td>{new Date(event.createdAt).toLocaleDateString("ru-RU")}</td>
        </>
      )}
    </AdminContentList>
  );
}
