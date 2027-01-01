import Link from "next/link";
import { notFound } from "next/navigation";
import { CreatorConnections } from "@/components/creator-connections";
import { SetupNotice } from "@/app/auth/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function ConnectionsPage({ username, direction }: { username: string; direction: "followers" | "following" }) {
  if (!isSupabaseConfigured()) return <section><span className="eyebrow">Creator community</span><h1 className="page-heading">Connect Supabase to continue.</h1><SetupNotice /></section>;
  const supabase = await createClient();
  const { data: creator, error } = await supabase.from("profiles").select("username").eq("username", username).maybeSingle();
  if (error) return <section><h1 className="page-heading">Couldn’t load this list.</h1><p className="message message-error" role="alert">Please try again in a moment.</p></section>;
  if (!creator?.username) notFound();

  const title = direction === "followers" ? "Followers" : "Following";
  return (
    <section className="connections-page">
      <Link className="text-link creator-back" href={`/u/${creator.username}`}>← @{creator.username}</Link>
      <span className="eyebrow">Creator community</span>
      <h1 className="page-heading">{title}</h1>
      <CreatorConnections username={creator.username} direction={direction} />
    </section>
  );
}
