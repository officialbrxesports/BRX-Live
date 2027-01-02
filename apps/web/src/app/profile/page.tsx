import Image from "next/image";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import Link from "next/link";
import { Linkified } from "@/components/linkified";
import { EditProfile } from "./edit-profile";

async function ProfileContent() {
  if (!isSupabaseConfigured()) {
    return <section><span className="eyebrow">Your profile</span><h1 className="page-heading">A profile that feels like you.</h1><div className="setup-callout">Connect Supabase in <code>apps/web/.env.local</code> to view and edit your profile.</div></section>;
  }

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile, error } = await supabase.from("profiles").select("username, display_name, bio, avatar_url, created_at").eq("id", user.id).maybeSingle();
  if (error) {
    return <section><span className="eyebrow">Your profile</span><h1 className="page-heading">Couldn’t load your profile.</h1><p className="message message-error" role="alert">{error.message}</p></section>;
  }

  const displayName = profile?.display_name || "Your profile";
  const initials = profile?.display_name || profile?.username || user.email || "B";
  const initial = Array.from<string>(initials)[0].toUpperCase();
  return (
    <section>
      <span className="eyebrow">Your corner of BRX Live</span>
      <h1 className="page-heading">Profile</h1>
      <div className="profile-header">
        <div className="avatar">{profile?.avatar_url ? <Image src={profile.avatar_url} alt={`${displayName} avatar`} fill sizes="76px" unoptimized /> : initial}</div>
        <div><h1>{displayName}</h1><p>{profile?.username ? `@${profile.username}` : "Choose a username to make your profile easy to find."}</p></div>
        <EditProfile username={profile?.username ?? ""} displayName={profile?.display_name ?? ""} bio={profile?.bio ?? ""} />
      </div>
      <div>
        <div className="profile-view">
          <span className="eyebrow">About</span>
          <h2>{profile?.display_name || profile?.username || "Your BRX Live profile"}</h2>
          <p className="profile-bio">{profile?.bio ? <Linkified text={profile.bio} /> : "No bio yet. Add a few words so your community can get to know you."}</p>
          <div className="profile-meta">{user.email}{profile?.username && <> · <Link className="text-link" href={`/u/${profile.username}`}>Public profile</Link> · <Link className="text-link" href={`/u/${profile.username}/followers`}>Followers</Link> · <Link className="text-link" href={`/u/${profile.username}/following`}>Following</Link></>}</div>
        </div>
      </div>
    </section>
  );
}

export default function ProfilePage() {
  return <Suspense fallback={<div className="loading" aria-busy="true">Loading your profile…</div>}><ProfileContent /></Suspense>;
}
