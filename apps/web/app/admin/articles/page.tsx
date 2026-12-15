"use client";

import AdminContentList from "@/components/admin/AdminContentList";
import type { Article } from "@/lib/types";

export default function AdminArticlesPage() {
  return (
    <AdminContentList<Article>
      section="articles"
      title="Управление статьями"
      addLabel="Добавить статью"
      empty="Статей пока нет"
      deleteTitle="Удалить статью?"
      itemName={(article) => article.title}
      columns={["Название", "Slug", "Статус", "Категория", "Создано"]}
    >
      {(article) => (
        <>
          <td>{article.title}</td>
          <td>{article.slug}</td>
          <td>{article.status || "draft"}</td>
          <td>{article.category?.name || "-"}</td>
          <td>{new Date(article.createdAt).toLocaleDateString("ru-RU")}</td>
        </>
      )}
    </AdminContentList>
  );
}
