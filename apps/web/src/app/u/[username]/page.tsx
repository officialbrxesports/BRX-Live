import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { Linkified } from "@/components/linkified";
import { SocialButtons } from "@/components/social-buttons";
import { SetupNotice } from "@/app/auth/auth-form";
import { ReportButton } from "@/components/report-button";

type PageProps = { params: Promise<{ username: string }> };

export default async function CreatorPage({ params }: PageProps) {
  const { username } = await params;
  if (!isSupabaseConfigured()) return <section><span className="eyebrow">Creator profile</span><h1 className="page-heading">Connect Supabase to continue.</h1><SetupNotice /></section>;

  const supabase = await createClient();
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("id, username, display_name, bio, avatar_url, created_at")
    .eq("username", username)
    .maybeSingle();
  if (profileError) return <section><span className="eyebrow">Creator profile</span><h1 className="page-heading">Couldn’t load this creator.</h1><p className="message message-error" role="alert">Please try again in a moment.</p></section>;
  if (!profile || !profile.username) notFound();

  const { data: { user } } = await supabase.auth.getUser();
  const [followers, following, followState, blockState] = await Promise.all([
    supabase.from("follows").select("follower_id", { count: "exact", head: true }).eq("following_id", profile.id),
    supabase.from("follows").select("following_id", { count: "exact", head: true }).eq("follower_id", profile.id),
    user && user.id !== profile.id
      ? supabase.from("follows").select("follower_id").eq("follower_id", user.id).eq("following_id", profile.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
    user && user.id !== profile.id
      ? supabase.from("blocks").select("blocker_id").eq("blocker_id", user.id).eq("blocked_id", profile.id).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);
  const { data: liveStream } = await supabase.from("streams").select("id,title").eq("host_id", profile.id).eq("status", "live").order("started_at", { ascending: false }).limit(1).maybeSingle();

  if (followers.error || following.error || followState.error || blockState.error) {
    return <section><span className="eyebrow">Creator profile</span><h1 className="page-heading">Social details couldn’t load.</h1><p className="message message-error" role="alert">Please refresh and try again.</p></section>;
  }

  const name = profile.display_name || `@${profile.username}`;
  const initial = Array.from<string>(profile.display_name || profile.username)[0].toUpperCase();
  return (
    <section className="creator-page">
      <Link className="text-link creator-back" href="/explore">← Explore creators</Link>
      <article className="creator-hero">
        <div className="creator-hero-avatar">
          {profile.avatar_url ? <Image src={profile.avatar_url} alt={`${name} avatar`} fill sizes="112px" unoptimized /> : initial}
        </div>
        <div className="creator-hero-main">
          <span className="eyebrow">Creator profile</span>
          <h1>{name}</h1>
          <p className="creator-handle">@{profile.username}</p>
          {liveStream && <Link className="live-pill creator-live-link" href={`/live/${liveStream.id}`}>LIVE · Watch now</Link>}
          <p className="creator-bio">{profile.bio ? <Linkified text={profile.bio} /> : "This creator hasn’t added a bio yet."}</p>
          <div className="creator-stats">
            <Link href={`/u/${profile.username}/followers`}><strong>{followers.count ?? 0}</strong> Followers</Link>
            <Link href={`/u/${profile.username}/following`}><strong>{following.count ?? 0}</strong> Following</Link>
          </div>
          <SocialButtons creatorId={profile.id} username={profile.username} viewerId={user?.id ?? null} isFollowing={Boolean(followState.data)} isBlocked={Boolean(blockState.data)} />
          {user?.id !== profile.id && <ReportButton type="user" targetId={profile.id} label="Report creator" />}
        </div>
      </article>
    </section>
  );
}
