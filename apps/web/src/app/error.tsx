"use client";

export default function AppError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <section role="alert"><span className="eyebrow">Something went wrong</span><h1 className="page-heading">That didn’t load right.</h1><p className="lead">Please try again. If the problem continues, check your Supabase connection settings.</p><button className="button" onClick={reset}>Try again</button></section>;
}
