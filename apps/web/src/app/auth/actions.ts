"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { randomUUID } from "node:crypto";
import { createClient } from "@/lib/supabase/server";

export type ActionState = { message: string; error?: boolean };

function field(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function safeNextPath(value: string) {
  return value.startsWith("/") && !value.startsWith("//") ? value : "/home";
}

async function appOrigin() {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin");
  if (origin) return origin;
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
  const protocol = requestHeaders.get("x-forwarded-proto") ?? "http";
  return host ? `${protocol}://${host}` : "http://localhost:3000";
}

export async function signUp(_state: ActionState, formData: FormData): Promise<ActionState> {
  const email = field(formData, "email").toLowerCase();
  const password = field(formData, "password");
  const displayName = field(formData, "display_name");
  if (!email || !password) return { message: "Enter your email and password.", error: true };
  if (password.length < 8) return { message: "Use a password with at least 8 characters.", error: true };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${await appOrigin()}/auth/callback?next=/home`,
      data: { display_name: displayName },
    },
  });
  if (error) return { message: error.message, error: true };

  if (data.user && data.session) {
    if (displayName) await supabase.from("profiles").update({ display_name: displayName }).eq("id", data.user.id);
    redirect("/home");
  }

  return { message: "Account created. Check your inbox to confirm your email, then log in." };
}

export async function logIn(_state: ActionState, formData: FormData): Promise<ActionState> {
  const email = field(formData, "email").toLowerCase();
  const password = field(formData, "password");
  if (!email || !password) return { message: "Enter your email and password.", error: true };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { message: error.message, error: true };
  redirect(safeNextPath(field(formData, "next")));
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export async function sendPasswordReset(_state: ActionState, formData: FormData): Promise<ActionState> {
  const email = field(formData, "email").toLowerCase();
  if (!email) return { message: "Enter the email address for your account.", error: true };
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: `${await appOrigin()}/auth/callback?next=/reset-password`,
  });
  if (error) return { message: error.message, error: true };
  return { message: "If an account uses that address, a reset link is on its way." };
}

export async function resetPassword(_state: ActionState, formData: FormData): Promise<ActionState> {
  const password = field(formData, "password");
  const confirmation = field(formData, "confirm_password");
  if (password.length < 8) return { message: "Use a password with at least 8 characters.", error: true };
  if (password !== confirmation) return { message: "Those passwords do not match.", error: true };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { message: "Your reset link is invalid or expired. Request a new one.", error: true };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { message: error.message, error: true };
  redirect("/home");
}

export async function updateProfile(_state: ActionState, formData: FormData): Promise<ActionState> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const username = field(formData, "username").toLowerCase();
  const displayName = field(formData, "display_name");
  const bio = field(formData, "bio").replace(/\r\n/g, "\n");
  if (username && !/^(?!\.)(?!.*\.\.)(?!.*\.$)[a-z0-9_.]{3,30}$/.test(username)) {
    return { message: "Username must be 3–30 characters: lowercase letters, numbers, _ or . (no dot at the start or end).", error: true };
  }
  if ([...displayName].length > 80) return { message: "Display name must be 80 characters or fewer.", error: true };
  if ([...bio].length > 500) return { message: "Bio must be 500 characters or fewer.", error: true };

  const avatar = formData.get("avatar");
  let avatarUrl: string | undefined;
  if (avatar instanceof File && avatar.size > 0) {
    const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
    if (!allowedTypes.has(avatar.type)) return { message: "Choose a JPEG, PNG, WebP, or GIF image.", error: true };
    if (avatar.size > 2 * 1024 * 1024) return { message: "Avatar images must be 2 MB or smaller.", error: true };
    const extension = ({ "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif" } as const)[avatar.type as "image/jpeg" | "image/png" | "image/webp" | "image/gif"];
    const path = `${user.id}/${randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from("avatars").upload(path, avatar, {
      contentType: avatar.type,
      upsert: false,
    });
    if (uploadError) return { message: uploadError.message, error: true };
    avatarUrl = supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
  }

  const profile = { username: username || null, display_name: displayName || null, bio: bio || null };
  const { error } = await supabase.from("profiles").update({ ...profile, ...(avatarUrl ? { avatar_url: avatarUrl } : {}) }).eq("id", user.id);
  if (error) return { message: error.code === "23505" ? "That username is already taken." : error.message, error: true };
  revalidatePath("/profile");
  revalidatePath("/home");
  return { message: "Profile saved." };
}

