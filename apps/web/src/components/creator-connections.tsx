"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Creator, CreatorCard } from "@/components/creator-card";
import { createClient } from "@/lib/supabase/client";

const PAGE_SIZE = 20;

export function CreatorConnections({ username, direction }: { username: string; direction: "followers" | "following" }) {
  const supabase = useMemo(() => createClient(), []);
  const [page, setPage] = useState(0);
  const [creators, setCreators] = useState<Creator[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let active = true;
    void supabase.rpc("list_creator_connections", {
      p_username: username,
      p_direction: direction,
      p_limit: PAGE_SIZE,
      p_offset: page * PAGE_SIZE,
    }).then(({ data, error: requestError }) => {
      if (!active) return;
      if (requestError) {
        setError("This list couldn’t be loaded right now.");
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
  }, [direction, page, retry, supabase, username]);

  const canGoForward = (page + 1) * PAGE_SIZE < total;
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
  return (
    <section className="directory">
      {loading && <p className="loading" aria-busy="true">Loading {direction}…</p>}
      {!loading && error && <div className="empty-state error-state" role="alert"><p>{error}</p><button className="button button-quiet button-small" type="button" onClick={retryRequest}>Try again</button></div>}
      {!loading && !error && creators.length === 0 && <p className="empty-state">No {direction} to show yet.</p>}
      {!loading && !error && creators.length > 0 && (
        <div className="creator-list">
          {creators.map((creator) => (
            <CreatorCard creator={creator} key={creator.id} />
          ))}
        </div>
      )}
      {!loading && !error && total > 0 && <nav className="pagination" aria-label={`${direction} pages`}>
        <button className="button button-quiet button-small" type="button" onClick={() => changePage(Math.max(0, page - 1))} disabled={page === 0}>Previous</button>
        <span>Page {page + 1} · {total} {direction}</span>
        <button className="button button-quiet button-small" type="button" onClick={() => changePage(page + 1)} disabled={!canGoForward}>Next</button>
      </nav>}
      <Link className="text-link back-link" href={`/u/${username}`}>← Back to @{username}</Link>
    </section>
  );
}
