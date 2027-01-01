import { CreatorDirectory } from "@/components/creator-directory";
import { SetupNotice } from "@/app/auth/auth-form";
import { isSupabaseConfigured } from "@/lib/supabase/config";

export default function SearchPage() {
  return (
    <section className="directory-page">
      <span className="eyebrow">Find your people</span>
      <h1 className="page-heading">Search creators</h1>
      <p className="lead">Look up a username or display name and find your way to their corner of BRX Live.</p>
      {!isSupabaseConfigured() ? <SetupNotice /> : <CreatorDirectory mode="search" />}
    </section>
  );
}
