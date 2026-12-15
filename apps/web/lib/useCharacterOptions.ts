"use client";

import { useEffect, useState } from "react";
import { adminRequest, useAdminGuard } from "./useAdminGuard";
import type { Character } from "./types";

type CharacterOption = Pick<Character, "id" | "name" | "slug">;

export function useCharacterOptions(excludeSlug?: string) {
  const { handleError } = useAdminGuard();
  const [kjars, setKjars] = useState<CharacterOption[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    adminRequest<{ data: CharacterOption[] }>("/characters/admin/options", { signal: controller.signal })
      .then(({ data }) => {
        setKjars(data
          .filter((row) => row.slug !== excludeSlug)
          .sort((a, b) => a.name.localeCompare(b.name, "ru")));
        setError(null);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setError(handleError(err, "Не удалось загрузить имена кьяров"));
      });
    return () => controller.abort();
  }, [excludeSlug, handleError]);

  return { kjars, error };
}
