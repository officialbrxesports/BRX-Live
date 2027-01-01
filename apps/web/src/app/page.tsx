import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

async function IndexRedirect(): Promise<never> {
  if (!isSupabaseConfigured()) redirect("/login");
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  redirect(user ? "/home" : "/login");
}

export default function IndexPage() {
  return <Suspense fallback={<p className="loading">Checking your session…</p>}><IndexRedirect /></Suspense>;
}
