import type { Metadata } from "next";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { Suspense } from "react";
import { logout } from "@/app/auth/actions";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import "./globals.css";

export const metadata: Metadata = {
  title: "BRX Live — your live community",
  description: "Go live and connect with your community on BRX Live.",
};

async function Navbar() {
  const configured = isSupabaseConfigured();
  const user = configured ? (await (await createClient()).auth.getUser()).data.user : null;
  const unread = user ? (await (await createClient()).from("notifications").select("id", { count: "exact", head: true }).eq("user_id", user.id).is("read_at", null)).count ?? 0 : 0;

  return (
    <header className="topbar">
      <Brand href={user ? "/home" : "/login"} />
      <nav className="nav-links" aria-label="Main navigation">
        <Link href="/search">Search</Link>
        <Link href="/explore">Explore</Link>
        {user ? (
          <>
            <Link href="/home">Home</Link>
            <Link href="/go-live">Go live</Link>
            <Link href="/profile">Profile</Link>
            <Link href="/notifications">Alerts{unread > 0 ? ` (${unread})` : ""}</Link>
            <span className="nav-email">{user.email}</span>
            <form action={logout}><button className="button button-quiet button-small" type="submit">Log out</button></form>
          </>
        ) : (
          <><Link href="/login">Log in</Link><Link className="button button-small" href="/signup">Get started</Link></>
        )}
      </nav>
    </header>
  );
}

function NavbarFallback() {
  return (
    <header className="topbar">
      <Brand href="/login" />
      <nav className="nav-links" aria-label="Main navigation"><Link href="/search">Search</Link><Link href="/explore">Explore</Link><Link href="/login">Log in</Link><Link className="button button-small" href="/signup">Get started</Link></nav>
    </header>
  );
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <Suspense fallback={<NavbarFallback />}><Navbar /></Suspense>
        <main className="page-shell">{children}</main>
        <footer className="site-footer"><span>BRX Live</span><span>Make room for your people.</span></footer>
      </body>
    </html>
  );
}
