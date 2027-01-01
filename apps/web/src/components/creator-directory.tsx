"use client";

import { useEffect, useMemo, useState } from "react";
import { Creator, CreatorCard } from "@/components/creator-card";
import { createClient } from "@/lib/supabase/client";

const PAGE_SIZE = 12;

export function CreatorDirectory({ mode }: { mode: "search" | "explore" }) {
  const supabase = useMemo(() => createClient(), []);
  const [query, setQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [page, setPage] = useState(0);
  const [creators, setCreators] = useState<Creator[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(mode === "explore");
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (mode !== "search") return;
    const normalizedQuery = query.trim().replace(/^@/, "");
    const timer = window.setTimeout(() => {
      setDebouncedQuery(normalizedQuery);
      if (normalizedQuery.length >= 2) setLoading(true);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [mode, query]);

  useEffect(() => {
    let active = true;
    const term = debouncedQuery.trim();
    if (mode === "search" && term.length < 2) {
      return () => { active = false; };
    }

    const request = mode === "search"
      ? supabase.rpc("search_public_creators", { p_query: term, p_limit: PAGE_SIZE, p_offset: page * PAGE_SIZE })
      : supabase.rpc("list_public_creators", { p_limit: PAGE_SIZE, p_offset: page * PAGE_SIZE });

    void request.then(({ data, error: requestError }) => {
      if (!active) return;
      if (requestError) {
        setError("Creators couldn’t be loaded right now. Please try again.");
        setCreators([]);
        setTotal(0);
      } else {
        const rows = (data ?? []) as Creator[];
        setCreators(rows);
        setTotal(rows[0]?.total_count ?? 0);
      }
      setLoading(false);
    });

    return () => { active = false; };
  }, [debouncedQuery, mode, page, retry, supabase]);

  function updateQuery(value: string) {
    setQuery(value);
    setPage(0);
    setLoading(value.trim().replace(/^@/, "").length >= 2);
    setError("");
  }

  function changePage(nextPage: number) {
    setLoading(true);
    setError("");
    setPage(nextPage);
  }

  function retryRequest() {
    setLoading(true);
    setError("");
    setRetry((value) => value + 1);
  }

  const searchTerm = query.trim().replace(/^@/, "");
  const waitingForDebounce = mode === "search" && searchTerm !== debouncedQuery;
  const searchIsEligible = mode !== "search" || searchTerm.length >= 2;
  const isLoading = searchIsEligible && (loading || waitingForDebounce);
  const canGoForward = (page + 1) * PAGE_SIZE < total;

  return (
    <section className="directory">
      {mode === "search" && (
        <label className="field search-field">Search by username or display name
          <input className="input" type="search" value={query} onChange={(event) => updateQuery(event.target.value)} placeholder="Try a name or @username" autoComplete="off" />
        </label>
      )}
      <div className="directory-status" aria-live="polite">
        {mode === "search" && searchTerm.length < 2 && <p className="empty-state">Type at least 2 characters to find creators.</p>}
        {isLoading && <p className="loading" aria-busy="true">{mode === "search" ? "Searching creators…" : "Loading creators…"}</p>}
        {searchIsEligible && !isLoading && error && <div className="empty-state error-state" role="alert"><p>{error}</p><button className="button button-quiet button-small" type="button" onClick={retryRequest}>Try again</button></div>}
        {!isLoading && !error && mode === "search" && searchTerm.length >= 2 && creators.length === 0 && <p className="empty-state">No creators matched “{query.trim()}”. Try another name.</p>}
        {!isLoading && !error && mode === "explore" && creators.length === 0 && <p className="empty-state">No creators yet. Check back soon.</p>}
      </div>
      {searchIsEligible && !isLoading && !error && creators.length > 0 && <div className="creator-list">{creators.map((creator) => <CreatorCard creator={creator} key={creator.id} />)}</div>}
      {searchIsEligible && !isLoading && !error && total > 0 && (
        <nav className="pagination" aria-label="Creator pages">
          <button className="button button-quiet button-small" type="button" onClick={() => changePage(Math.max(0, page - 1))} disabled={page === 0}>Previous</button>
          <span>Page {page + 1} · {total} creator{total === 1 ? "" : "s"}</span>
          <button className="button button-quiet button-small" type="button" onClick={() => changePage(page + 1)} disabled={!canGoForward}>Next</button>
        </nav>
      )}
    </section>
  );
}
