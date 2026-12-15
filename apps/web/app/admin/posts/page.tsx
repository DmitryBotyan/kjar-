"use client";

import AdminContentList from "@/components/admin/AdminContentList";
import type { Post } from "@/lib/types";

export default function AdminPostsPage() {
  return (
    <AdminContentList<Post>
      section="posts"
      title="Управление постами"
      addLabel="Добавить пост"
      empty="Постов пока нет"
      deleteTitle="Удалить пост?"
      itemName={(post) => post.title}
      columns={["Название", "Slug", "Ивент", "Опубликовано", "Создано"]}
    >
      {(post) => (
        <>
          <td>{post.title}</td>
          <td>{post.slug}</td>
          <td>{post.isEvent ? "Да" : "Нет"}</td>
          <td>{post.publishedAt ? new Date(post.publishedAt).toLocaleDateString("ru-RU") : "-"}</td>
          <td>{new Date(post.createdAt).toLocaleDateString("ru-RU")}</td>
        </>
      )}
    </AdminContentList>
  );
}
