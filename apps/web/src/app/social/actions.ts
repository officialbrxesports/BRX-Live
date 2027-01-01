"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type SocialActionState = { message: string; error?: boolean };

function creatorIdFrom(formData: FormData) {
  const value = formData.get("creator_id");
  return typeof value === "string" && /^[0-9a-f-]{36}$/i.test(value) ? value : null;
}

async function currentUser() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  return { supabase, user };
}

async function creatorPath(supabase: Awaited<ReturnType<typeof createClient>>, creatorId: string) {
  const { data } = await supabase.from("profiles").select("username").eq("id", creatorId).maybeSingle();
  return data?.username ? `/u/${data.username}` : null;
}

export async function followCreator(_state: SocialActionState, formData: FormData): Promise<SocialActionState> {
  const creatorId = creatorIdFrom(formData);
  if (!creatorId) return { message: "That creator could not be found.", error: true };
  const { supabase, user } = await currentUser();
  const path = await creatorPath(supabase, creatorId);
  if (!path) return { message: "That creator could not be found.", error: true };
  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (user.id === creatorId) return { message: "You cannot follow your own profile.", error: true };

  const { data: existing, error: lookupError } = await supabase
    .from("follows")
    .select("follower_id")
    .eq("follower_id", user.id)
    .eq("following_id", creatorId)
    .maybeSingle();
  if (lookupError) return { message: "Could not check your follow status. Try again.", error: true };

  if (existing) {
    const { error } = await supabase.from("follows").delete().eq("follower_id", user.id).eq("following_id", creatorId);
    if (error) return { message: error.message, error: true };
  } else {
    const { error } = await supabase.from("follows").insert({ follower_id: user.id, following_id: creatorId });
    if (error) return { message: "Unable to follow this creator. Check your connection and try again.", error: true };
  }

  revalidatePath(path);
  revalidatePath(`${path}/followers`);
  revalidatePath(`${path}/following`);
  revalidatePath("/search");
  revalidatePath("/explore");
  return { message: existing ? "You unfollowed this creator." : "You’re following this creator." };
}

export async function blockCreator(_state: SocialActionState, formData: FormData): Promise<SocialActionState> {
  const creatorId = creatorIdFrom(formData);
  if (!creatorId) return { message: "That creator could not be found.", error: true };
  const { supabase, user } = await currentUser();
  const path = await creatorPath(supabase, creatorId);
  if (!path) return { message: "That creator could not be found.", error: true };
  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (user.id === creatorId) return { message: "You cannot block your own profile.", error: true };

  const { data: existing, error: lookupError } = await supabase
    .from("blocks")
    .select("blocker_id")
    .eq("blocker_id", user.id)
    .eq("blocked_id", creatorId)
    .maybeSingle();
  if (lookupError) return { message: "Could not check your block status. Try again.", error: true };

  if (existing) {
    const { error } = await supabase.from("blocks").delete().eq("blocker_id", user.id).eq("blocked_id", creatorId);
    if (error) return { message: error.message, error: true };
  } else {
    const { error } = await supabase.from("blocks").insert({ blocker_id: user.id, blocked_id: creatorId });
    if (error) return { message: error.message, error: true };
  }

  revalidatePath(path);
  revalidatePath(`${path}/followers`);
  revalidatePath(`${path}/following`);
  revalidatePath("/search");
  revalidatePath("/explore");
  return { message: existing ? "Block removed." : "Creator blocked. Any follows between you were removed." };
}
