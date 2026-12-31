import { afterEach, describe, expect, it, vi } from "vitest";
import archived from "@/data/freshflix/luganda-movies.json";
import archivedOriginal from "@/data/freshflix/non-translated-movies.json";
import imported from "@/data/freshflix/maasokulutimbe-movies.json";
import summary from "@/data/freshflix/catalog-summary.json";
import counts from "@/data/entertainment-counts.json";
import { isVisibleMovieCard, MAASOKULUTIMBE_ONLY, visibleMovieSources } from "@/lib/freshflix/catalog-visibility";
import { buildCatalogSummary, findLocalMovie, findLugandaStreams, findNonTranslatedStreams, getNonTranslatedCatalog, getVjCatalog, listTranslatedMovies, localMovieId } from "@/lib/freshflix/luganda-movies";
import { getAllCategories } from "@/lib/freshflix/categories";
import { listLugandaSeries } from "@/lib/freshflix/luganda-series";
import { getCategoryPage, getDetail, getExplorePage, getHome, getHomeMore, getSeriesList, searchLocalCatalog, searchMedia } from "@/lib/freshflix/movie-catalog";
import { searchLugandaCatalog } from "@/lib/freshflix/luganda-search";

afterEach(() => vi.restoreAllMocks());

describe("Restored Mobifliks catalog", () => {
  it("exposes archived movies alongside the imported collection", () => {
    expect(MAASOKULUTIMBE_ONLY).toBe(false);
    expect(listTranslatedMovies()).toHaveLength(archived.length + imported.translated.length);
    const addresses = new Set(listTranslatedMovies().map(movie => movie.href));
    for (const movie of [...archived, ...imported.translated]) expect(addresses.has(movie.href)).toBe(true);
    for (const movie of [...archivedOriginal, ...imported.original]) {
      expect(findNonTranslatedStreams(movie.title, movie.year).some(stream => stream.href === movie.href)).toBe(true);
    }
  });

  it("restores archived search results, direct IDs and playback sources", async () => {
    const old = archived.find(movie => movie.title === "Dr. Dolittle 2");
    if (!old) throw new Error("Missing archived sample");
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Provider offline"));
    expect(findLugandaStreams(old.title, old.year).some(stream => stream.href === old.href)).toBe(true);
    expect(searchLugandaCatalog(old.title, 50).some(match => match.movie.href === old.href)).toBe(true);
    const id = localMovieId(old);
    expect(findLocalMovie(id)?.title).toBe(old.title);
    const detail = await getDetail({ data: { kind: "movie", id } });
    expect(detail.streams?.some(stream => stream.href === old.href)).toBe(true);
    for (const search of [searchLocalCatalog, searchMedia]) {
      const result = await search({ data: { q: old.title } });
      const cards = Array.isArray(result) ? result : result.cards;
      expect(cards.some(card => card.id === id)).toBe(true);
    }
  });

  it("restores series, older categories and home shelves even with metadata offline", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Provider offline"));
    expect(listLugandaSeries().length).toBeGreaterThan(0);
    expect((await getSeriesList()).length).toBeGreaterThan(0);
    for (const group of ["trailer", "featured", "genre"]) {
      expect(getAllCategories().some(category => category.group === group)).toBe(true);
    }
    const rows = [...(await getHome()).rows, ...(await getHomeMore()).rows];
    expect(rows.some(row => row.title === "Luganda Series" && row.items.length > 0)).toBe(true);
    expect(rows.some(row => row.title.startsWith("Translated ") && row.items.length > 0)).toBe(true);
  });

  it("keeps category and explore browsing available with the full totals", async () => {
    const page = await getCategoryPage({ data: { slug: "luganda-translated", page: 1 } });
    expect(page?.total).toBe(getVjCatalog("all", 0, 1).total);
    expect(page?.items.length).toBeGreaterThan(0);
    expect((await getExplorePage({ data: { page: 1 } })).items.length).toBeGreaterThan(0);
    expect(summary).toEqual(buildCatalogSummary());
    expect(counts.flix).toBe(getVjCatalog("all", 0, 1).total + getNonTranslatedCatalog(null, 0, 1).total);
    expect(counts.flix).toBeGreaterThan(5000);
  });

  it("shows archived saved cards and preserves imported and Studio identities", () => {
    expect(isVisibleMovieCard({ kind: "movie", id: 10808 })).toBe(true);
    expect(isVisibleMovieCard({ kind: "tv", id: -123 })).toBe(true);
    expect(isVisibleMovieCard({ kind: "movie", id: -10_000_000_001 })).toBe(true);
    for (const movie of [...archived, ...imported.translated]) {
      expect(isVisibleMovieCard({ kind: "movie", id: localMovieId(movie) })).toBe(true);
    }
  });

  it("retains an explicit outage option without enabling it by default", () => {
    expect(visibleMovieSources(["archive"], ["imported"])).toEqual(["archive", "imported"]);
    expect(visibleMovieSources(["archive"], ["imported"], true)).toEqual(["imported"]);
  });
});