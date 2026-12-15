import type { Request, Response } from "express";
import { eq, desc, and, or, ilike, sql, inArray } from "drizzle-orm";
import { db } from "../db/index.js";
import { characters, characterTags, characterWorks, normans, tags } from "@kjar/db";
import { createError } from "../middlewares/errorHandler.js";
import type { AuthRequest } from "../middlewares/auth.js";
import { slugify } from "../utils/slug.js";
import {
  assertCharacterSubtypeValue,
  assertCharacterTypeValue,
  assertDictionaryValue
} from "./dictionaries.js";

type Kin = { kind: string; name: string; slug: string | null };
type Achievement = { title: string; note: string | null };

function text(value: unknown, max: number): string {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

// Старые карточки хранили связи как { type, name } или как объект «тип: имя»
// Строка из jsonb: форма не гарантирована, поэтому поля читаются как unknown
type LooseRow = Partial<Record<string, unknown>> | null | undefined;

export function normalizeKinship(raw: unknown): Kin[] {
  const rows: LooseRow[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === "object"
      ? Object.entries(raw as Record<string, unknown>).map(([kind, name]) => ({ kind, name }))
      : [];

  return rows
    .map((row) => ({
      kind: text(row?.kind ?? row?.type, 100),
      name: text(row?.name ?? row?.title, 200),
      slug: text(row?.slug, 255) || null
    }))
    .filter((row) => row.kind && (row.name || row.slug))
    .slice(0, 60);
}

function normalizeAchievements(raw: unknown): Achievement[] {
  if (!Array.isArray(raw)) return [];
  return (raw as LooseRow[])
    .map((row) => ({ title: text(row?.title, 200), note: text(row?.note, 1000) || null }))
    .filter((row) => row.title)
    .slice(0, 100);
}

async function assertNorman(id: number | null | undefined) {
  if (id === null || id === undefined) return;
  const [found] = await db.select({ id: normans.id }).from(normans).where(eq(normans.id, id)).limit(1);
  if (!found) {
    throw createError("Тьорн не найден", 400, "NORMAN_NOT_FOUND");
  }
}

type CharacterInput = {
  name?: string;
  slug?: string;
  role?: string;
  status?: string;
  subtype?: string | null;
  field?: string | null;
  species?: string | null;
  summary?: string | null;
  description?: string | null;
  image?: string | null;
  portrait?: string | null;
  pastImage?: string | null;
  statsJson?: unknown;
  relationsJson?: unknown;
  tjornId?: number | null;
  favorite?: string | null;
  features?: string | null;
  achievementsJson?: unknown;
  startedAt?: string | null;
};

// Поля карточки, которые пишутся одинаково при создании и правке
function cardFields(data: CharacterInput) {
  const kin = data.relationsJson === undefined ? undefined : normalizeKinship(data.relationsJson);
  const achievements =
    data.achievementsJson === undefined ? undefined : normalizeAchievements(data.achievementsJson);

  return {
    ...(kin !== undefined && { relationsJson: kin.length > 0 ? kin : null }),
    ...(achievements !== undefined && {
      achievementsJson: achievements.length > 0 ? achievements : null
    }),
    ...(data.tjornId !== undefined && { tjornId: data.tjornId }),
    ...(data.favorite !== undefined && { favorite: data.favorite?.trim() || null }),
    ...(data.features !== undefined && { features: data.features?.trim() || null })
  };
}

/**
 * Сводка колоды и альбомы: счёт по типам и по родам на всю колоду, без
 * фильтров страницы. Обложка альбома берётся у последней карты рода.
 */
export async function getCharactersSummary(_req: Request, res: Response) {
  const [totalRow] = await db.select({ count: sql<number>`count(*)` }).from(characters);

  const byRole = await db
    .select({ code: characters.role, count: sql<number>`count(*)` })
    .from(characters)
    .groupBy(characters.role);

  const bySpecies = await db
    .select({
      code: characters.species,
      count: sql<number>`count(*)`,
      cover: sql<string | null>`(array_agg(coalesce(${characters.portrait}, ${characters.image}) order by ${characters.createdAt} desc) filter (where coalesce(${characters.portrait}, ${characters.image}) is not null))[1]`
    })
    .from(characters)
    .groupBy(characters.species);

  res.json({
    data: {
      total: Number(totalRow?.count || 0),
      byRole: byRole.map((row) => ({ code: row.code, count: Number(row.count) })),
      bySpecies: bySpecies
        .filter((row) => row.code)
        .map((row) => ({ code: row.code, count: Number(row.count), cover: row.cover }))
    }
  });
}

// Для выбора родства и тьорна нужны все имена, но не листы и изображения.
export async function getCharacterOptions(_req: Request, res: Response) {
  const data = await db
    .select({ id: characters.id, slug: characters.slug, name: characters.name })
    .from(characters)
    .orderBy(characters.name, characters.id);
  res.json({ data });
}

export async function getCharacters(req: Request, res: Response) {
  try {
    const { role, status, species, subtype, gender, tag, search, tjorn, limit = "50", offset = "0" } = req.query;

    const conditions = [];

    if (role) {
      conditions.push(eq(characters.role, role as string));
    }

    if (status) {
      conditions.push(eq(characters.status, status as string));
    }

    if (species) {
      conditions.push(eq(characters.species, species as string));
    }

    if (subtype) {
      conditions.push(eq(characters.subtype, subtype as string));
    }

    // Пол лежит в листе персонажа под ключом «пол» в любом регистре, как и
    // читает его карта. Лист бывает не объектом, поэтому сначала проверка типа
    if (gender) {
      conditions.push(sql`case when jsonb_typeof(${characters.statsJson}) = 'object' then exists (
        select 1 from jsonb_each_text(${characters.statsJson}) as entry
        where lower(trim(entry.key)) in ('пол', 'gender', 'sex') and entry.value = ${gender as string}
      ) else false end`);
    }

    if (tjorn) {
      conditions.push(eq(characters.tjornId, Number(tjorn)));
    }

    if (search) {
      conditions.push(
        or(
          ilike(characters.name, `%${search}%`),
          ilike(characters.slug, `%${search}%`),
          ilike(characters.summary, `%${search}%`),
          ilike(characters.role, `%${search}%`),
          ilike(characters.subtype, `%${search}%`),
          // Пол ищется по листу персонажа целиком
          sql`${characters.statsJson}::text ilike ${`%${search}%`}`
        )!
      );
    }

    if (tag) {
      const tagResult = await db
        .select({ id: tags.id })
        .from(tags)
        .where(eq(tags.slug, tag as string))
        .limit(1);

      if (tagResult.length > 0) {
        const characterIds = await db
          .select({ characterId: characterTags.characterId })
          .from(characterTags)
          .where(eq(characterTags.tagId, tagResult[0].id));

        if (characterIds.length > 0) {
          conditions.push(
            inArray(characters.id, characterIds.map((c) => c.characterId))
          );
        } else {
          return res.json({ data: [], total: 0 });
        }
      }
    }

    const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

    const results = await db
      .select({
        id: characters.id,
        slug: characters.slug,
        name: characters.name,
        role: characters.role,
        status: characters.status,
        subtype: characters.subtype,
        field: characters.field,
        species: characters.species,
        summary: characters.summary,
        // Пол и номер лежат в statsJson и нужны плашке карты в списке колоды
        statsJson: characters.statsJson,
        image: characters.image,
        portrait: characters.portrait,
        startedAt: characters.startedAt,
        createdAt: characters.createdAt,
        updatedAt: characters.updatedAt
      })
      .from(characters)
      .where(whereClause)
      .orderBy(desc(characters.createdAt), desc(characters.id))
      .limit(Number(limit))
      .offset(Number(offset));

    const total = await db
      .select({ count: sql<number>`count(*)` })
      .from(characters)
      .where(whereClause);

    res.json({
      data: results,
      total: Number(total[0]?.count || 0),
      limit: Number(limit),
      offset: Number(offset)
    });
  } catch (error) {
    throw createError(
      "Ошибка при получении кьяров",
      500,
      "FETCH_CHARACTERS_ERROR",
      { originalError: error instanceof Error ? error.message : String(error) }
    );
  }
}

export async function getCharacterBySlug(req: Request, res: Response) {
  try {
    const { slug } = req.params;

    const [character] = await db
      .select()
      .from(characters)
      .where(eq(characters.slug, slug))
      .limit(1);

    if (!character) {
      throw createError("Кьяр не найден", 404, "CHARACTER_NOT_FOUND");
    }

    const characterTagsList = await db
      .select({
        tag: tags
      })
      .from(characterTags)
      .innerJoin(tags, eq(characterTags.tagId, tags.id))
      .where(eq(characterTags.characterId, character.id));

    const [tjorn] = character.tjornId
      ? await db
          .select({ slug: normans.slug, name: normans.name, image: normans.image })
          .from(normans)
          .where(eq(normans.id, character.tjornId))
          .limit(1)
      : [];

    const kin = normalizeKinship(character.relationsJson);
    const kinSlugs = kin.map((row) => row.slug).filter((slug): slug is string => !!slug);
    const linked = kinSlugs.length
      ? await db
          .select({
            slug: characters.slug,
            name: characters.name,
            image: characters.image,
            statsJson: characters.statsJson
          })
          .from(characters)
          .where(inArray(characters.slug, kinSlugs))
      : [];

    const works = await db
      .select({
        id: characterWorks.id,
        authorName: characterWorks.authorName,
        title: characterWorks.title,
        image: characterWorks.image,
        createdAt: characterWorks.createdAt
      })
      .from(characterWorks)
      .where(and(eq(characterWorks.characterId, character.id), eq(characterWorks.isApproved, true)))
      .orderBy(desc(characterWorks.createdAt));

    res.json({
      data: {
        ...character,
        relationsJson: kin,
        kin: kin.map((row) => ({
          ...row,
          card: linked.find((card) => card.slug === row.slug) || null
        })),
        tjorn: tjorn || null,
        works,
        tags: characterTagsList.map((ct) => ct.tag)
      }
    });
  } catch (error) {
    if (error && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    throw createError(
      "Ошибка при получении кьяра",
      500,
      "FETCH_CHARACTER_ERROR",
      { originalError: error instanceof Error ? error.message : String(error) }
    );
  }
}

export async function createCharacter(req: AuthRequest, res: Response) {
  try {
    if (!req.user) {
      throw createError("Требуется аутентификация", 401, "UNAUTHORIZED");
    }

    if (!["mod", "admin"].includes(req.user.role)) {
      throw createError("Недостаточно прав", 403, "FORBIDDEN");
    }

    const data = req.body as CharacterInput & { name: string; role: string; status: string };

    // Тип, статус и род берутся из справочников: иначе на сайте появляются
    // фильтры-двойники вроде «Активна» и «Активен» из разных форм.
    await assertCharacterTypeValue(data.role, "Тип кьяра");
    await assertDictionaryValue("character_status", data.status, "Статус кьяра");
    await assertDictionaryValue("character_species", data.species, "Род кьяра");
    await assertCharacterSubtypeValue(data.subtype, "Подтип кьяра");
    await assertNorman(data.tjornId);

    let slug = data.slug || slugify(data.name);

    const existing = await db
      .select({ id: characters.id })
      .from(characters)
      .where(eq(characters.slug, slug))
      .limit(1);

    if (existing.length > 0) {
      let counter = 1;
      let newSlug = `${slug}-${counter}`;
      while (true) {
        const check = await db
          .select({ id: characters.id })
          .from(characters)
          .where(eq(characters.slug, newSlug))
          .limit(1);
        if (check.length === 0) {
          slug = newSlug;
          break;
        }
        counter++;
        newSlug = `${slug}-${counter}`;
      }
    }

    const [newCharacter] = await db
      .insert(characters)
      .values({
        slug,
        name: data.name,
        role: data.role,
        status: data.status || "",
        subtype: data.subtype || null,
        field: data.field || null,
        species: data.species || null,
        summary: data.summary || null,
        description: data.description || null,
        image: data.image || null,
        portrait: data.portrait || null,
        pastImage: data.pastImage || null,
        statsJson: data.statsJson || null,
        startedAt: data.startedAt ? new Date(data.startedAt) : null,
        ...cardFields(data),
        createdBy: req.user.id,
      })
      .returning();

    res.status(201).json({ data: newCharacter });
  } catch (error) {
    if (error && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    throw createError(
      "Ошибка при создании кьяра",
      500,
      "CREATE_CHARACTER_ERROR",
      { originalError: error instanceof Error ? error.message : String(error) }
    );
  }
}

export async function updateCharacter(req: AuthRequest, res: Response) {
  try {
    if (!req.user) {
      throw createError("Требуется аутентификация", 401, "UNAUTHORIZED");
    }

    if (!["mod", "admin"].includes(req.user.role)) {
      throw createError("Недостаточно прав", 403, "FORBIDDEN");
    }

    const { slug } = req.params as { slug: string };
    const data = req.body as CharacterInput;

    await assertCharacterTypeValue(data.role, "Тип кьяра");
    await assertDictionaryValue("character_status", data.status, "Статус кьяра");
    await assertDictionaryValue("character_species", data.species, "Род кьяра");
    await assertCharacterSubtypeValue(data.subtype, "Подтип кьяра");
    await assertNorman(data.tjornId);

    const [existing] = await db
      .select()
      .from(characters)
      .where(eq(characters.slug, slug))
      .limit(1);

    if (!existing) {
      throw createError("Кьяр не найден", 404, "CHARACTER_NOT_FOUND");
    }

    let newSlug = data.slug || existing.slug;
    if (data.slug && data.slug !== existing.slug) {
      const check = await db
        .select({ id: characters.id })
        .from(characters)
        .where(eq(characters.slug, data.slug))
        .limit(1);
      
      if (check.length > 0 && check[0].id !== existing.id) {
        throw createError("Slug уже используется", 400, "SLUG_EXISTS");
      }
    }

    if (data.name && !data.slug) {
      newSlug = slugify(data.name);
      if (newSlug !== existing.slug) {
        const check = await db
          .select({ id: characters.id })
          .from(characters)
          .where(eq(characters.slug, newSlug))
          .limit(1);
        
        if (check.length > 0 && check[0].id !== existing.id) {
          let counter = 1;
          let candidate = `${newSlug}-${counter}`;
          while (true) {
            const check2 = await db
              .select({ id: characters.id })
              .from(characters)
              .where(eq(characters.slug, candidate))
              .limit(1);
            if (check2.length === 0 || check2[0].id === existing.id) {
              newSlug = candidate;
              break;
            }
            counter++;
            candidate = `${newSlug}-${counter}`;
          }
        }
      }
    }

    const [updated] = await db
      .update(characters)
      .set({
        ...(data.name && { name: data.name }),
        ...(newSlug !== existing.slug && { slug: newSlug }),
        ...(data.role !== undefined && { role: data.role }),
        ...(data.status !== undefined && { status: data.status }),
        ...(data.subtype !== undefined && { subtype: data.subtype || null }),
        ...(data.field !== undefined && { field: data.field }),
        ...(data.species !== undefined && { species: data.species }),
        ...(data.summary !== undefined && { summary: data.summary }),
        ...(data.description !== undefined && { description: data.description }),
        ...(data.image !== undefined && { image: data.image }),
        ...(data.portrait !== undefined && { portrait: data.portrait }),
        ...(data.pastImage !== undefined && { pastImage: data.pastImage }),
        ...(data.statsJson !== undefined && { statsJson: data.statsJson }),
        ...(data.startedAt !== undefined && {
          startedAt: data.startedAt ? new Date(data.startedAt) : null
        }),
        ...cardFields(data),
        updatedAt: new Date(),
      })
      .where(eq(characters.id, existing.id))
      .returning();

    res.json({ data: updated });
  } catch (error) {
    if (error && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    throw createError(
      "Ошибка при обновлении кьяра",
      500,
      "UPDATE_CHARACTER_ERROR",
      { originalError: error instanceof Error ? error.message : String(error) }
    );
  }
}

export async function deleteCharacter(req: AuthRequest, res: Response) {
  try {
    if (!req.user) {
      throw createError("Требуется аутентификация", 401, "UNAUTHORIZED");
    }

    if (!["mod", "admin"].includes(req.user.role)) {
      throw createError("Недостаточно прав", 403, "FORBIDDEN");
    }

    const { slug } = req.params as { slug: string };

    const [existing] = await db
      .select()
      .from(characters)
      .where(eq(characters.slug, slug))
      .limit(1);

    if (!existing) {
      throw createError("Кьяр не найден", 404, "CHARACTER_NOT_FOUND");
    }

    await db.delete(characters).where(eq(characters.id, existing.id));

    res.status(204).send();
  } catch (error) {
    if (error && typeof error === "object" && "statusCode" in error) {
      throw error;
    }
    throw createError(
      "Ошибка при удалении кьяра",
      500,
      "DELETE_CHARACTER_ERROR",
      { originalError: error instanceof Error ? error.message : String(error) }
    );
  }
}
