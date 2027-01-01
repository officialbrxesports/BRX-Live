import type { Metadata } from "next";
import Link from "next/link";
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

  return (
    <header className="topbar">
      <Link className="brand" href={user ? "/home" : "/login"} aria-label="BRX Live home">
        <span className="brand-mark">B</span><span>BRX<span className="brand-light">LIVE</span></span>
      </Link>
      <nav className="nav-links" aria-label="Main navigation">
        <Link href="/search">Search</Link>
        <Link href="/explore">Explore</Link>
        {user ? (
          <>
            <Link href="/home">Home</Link>
            <Link href="/go-live">Go live</Link>
            <Link href="/profile">Profile</Link>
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
      <Link className="brand" href="/login" aria-label="BRX Live home"><span className="brand-mark">B</span><span>BRX<span className="brand-light">LIVE</span></span></Link>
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
