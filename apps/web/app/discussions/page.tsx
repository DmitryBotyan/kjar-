import Link from "next/link";
import Pagination from "@/components/Pagination";
import { pageRequest, type PageParams } from "@/lib/pagination";
import { getThreads } from "@/lib/api";
import { getDictionary, labelFor } from "@/lib/dictionaries";
import type { DictionaryEntry } from "@/lib/dictionaries";
import type { Thread } from "@/lib/types";

interface DiscussionsPageProps {
  searchParams: PageParams & {
    category?: string;
    tag?: string;
    search?: string;
  };
}

export default async function DiscussionsPage({ searchParams }: DiscussionsPageProps) {
  let threads: Thread[] = [];
  let categories: DictionaryEntry[] = [];
  let total = 0;
  const paging = pageRequest(searchParams);

  try {
    const response = await getThreads({
      category: searchParams.category,
      tag: searchParams.tag,
      search: searchParams.search,
      ...paging
    });

    threads = response.data || [];
    total = response.total || threads.length;

    // Разделы берутся из справочника админки, а не из уже заведённых тем
    categories = await getDictionary("thread_category").catch(() => []);
  } catch (error) {
    console.error("Error loading threads:", error);
  }

  const pagination = (
    <Pagination pathname="/discussions" params={searchParams} total={total} anchor="#results" />
  );

  return (
    <div className="kjar-forum">
      <section className="kjar-forum__hero">
        <div className="kjar-forum__inner kjar-forum__hero-grid">
          <header className="kjar-forum__header">
            <h1 className="kjar-forum__title">Общий стол</h1>
            <p className="kjar-forum__lead">
              Здесь спорят о лоре, договариваются об ивентах и правят устои.
              Заглядывайте, если у Вас есть вопросы или предложения.
            </p>
            <div className="kjar-forum__actions">
              <Link
                className="kjar-button kjar-button--primary kjar-forum__cta"
                href="/discussions/new"
              >
                Новый запрос
              </Link>
              <Link className="kjar-button kjar-button--ghost" href="/lore">
                Этикет и правила
              </Link>
            </div>
          </header>

          {categories.length > 0 && (
          <div className="kjar-panel">
            <h2 className="kjar-panel__title">Разделы</h2>
            <div className="kjar-chips">
              {categories.map((category) => (
                <Link
                  className={`kjar-chip${
                    searchParams.category === category.code ? " kjar-chip--accent" : ""
                  }`}
                  key={category.code}
                  href={`/discussions?category=${encodeURIComponent(category.code)}`}
                >
                  {category.label}
                </Link>
              ))}
            </div>
            {searchParams.category && (
              <Link className="kjar-link" href="/discussions">
                Показать все темы
              </Link>
            )}
          </div>
          )}
        </div>
      </section>

      <section className="kjar-forum__body">
        <div className="kjar-forum__inner">
          <section id="results" className="kjar-forum__topics" aria-label="Список тем">
            <div className="kjar-forum__topics-head">
              <div>
                <h2 className="kjar-forum__section-title">
                  {searchParams.category
                    ? labelFor(categories, searchParams.category)
                    : "Актуальные темы"}
                </h2>
                {total <= paging.limit && (
                  <p className="kjar-forum__section-subtitle">Всего {total}</p>
                )}
              </div>
              <form className="kjar-searchbar" method="get" action="/discussions">
                {searchParams.category && (
                  <input type="hidden" name="category" value={searchParams.category} />
                )}
                <input
                  className="kjar-input"
                  name="search"
                  type="search"
                  defaultValue={searchParams.search || ""}
                  placeholder="Поиск по темам"
                  aria-label="Поиск по темам"
                />
                <button className="kjar-button kjar-button--ghost" type="submit">
                  Найти
                </button>
              </form>
            </div>
            {pagination}

            {threads.length === 0 ? (
              <div className="kjar-empty">
                <p>Тем нет. Стол свободен, откройте первую.</p>
              </div>
            ) : (
              <ul className="kjar-forum__list">
                {threads.map((thread) => (
                  <li key={thread.slug || thread.id}>
                    <article className="kjar-forum-thread">
                      <div className="kjar-forum-thread__main">
                        <h3 className="kjar-forum-thread__title">
                          <Link
                            className="kjar-forum-thread__link"
                            href={`/discussions/${thread.slug || thread.id}`}
                          >
                            {thread.title}
                          </Link>
                        </h3>
                        {thread.excerpt && (
                          <p className="kjar-forum-thread__excerpt">{thread.excerpt}</p>
                        )}
                        <div className="kjar-forum-thread__meta">
                          {thread.isPinned && (
                            <span className="kjar-chip kjar-chip--accent">Закреплена</span>
                          )}
                          {thread.category && (
                            <span className="kjar-chip">
                              {labelFor(categories, thread.category)}
                            </span>
                          )}
                          {thread.tags &&
                            thread.tags.slice(0, 3).map((tag) => (
                              <span
                                className="kjar-chip"
                                key={tag.id}
                              >
                                {tag.name}
                              </span>
                            ))}
                          {thread.authorName && (
                            <span className="kjar-forum-thread__author">
                              Автор: {thread.authorName}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="kjar-forum-thread__stat">
                        <span className="kjar-forum-thread__value">
                          {thread.messageCount || 0}
                        </span>
                        <span className="kjar-forum-thread__label">ответов</span>
                      </div>

                      {thread.updatedAt && (
                        <div className="kjar-forum-thread__stat">
                          <span className="kjar-forum-thread__value">
                            {new Date(thread.updatedAt).toLocaleDateString("ru-RU", {
                              day: "numeric",
                              month: "short"
                            })}
                          </span>
                          <span className="kjar-forum-thread__label">обновлено</span>
                        </div>
                      )}
                    </article>
                  </li>
                ))}
              </ul>
            )}
            {pagination}
          </section>
        </div>
      </section>
    </div>
  );
}
