"use client";

import AdminContentList from "@/components/admin/AdminContentList";
import type { Character } from "@/lib/types";

export default function AdminCharactersPage() {
  return (
    <AdminContentList<Character>
      section="characters"
      title="Управление кьярами"
      addLabel="Добавить кьяра"
      empty="Кьяров пока нет"
      deleteTitle="Удалить кьяра?"
      itemName={(character) => character.name}
      columns={["Имя", "Slug", "Тип", "Род", "Подтип", "В игре с"]}
    >
      {(character) => (
        <>
          <td>{character.name}</td>
          <td>{character.slug}</td>
          <td>{character.role || "-"}</td>
          <td>{character.species || "-"}</td>
          <td>{character.subtype || "-"}</td>
          <td>
            {new Date(character.startedAt || character.createdAt).toLocaleDateString(
              "ru-RU"
            )}
          </td>
        </>
      )}
    </AdminContentList>
  );
}
