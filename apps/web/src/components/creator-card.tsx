import Image from "next/image";
import Link from "next/link";

export type Creator = {
  id: string;
  username: string;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  created_at: string;
  total_count?: number;
};

export function CreatorCard({ creator }: { creator: Creator }) {
  const name = creator.display_name || `@${creator.username}`;
  const initial = Array.from<string>(creator.display_name || creator.username)[0].toUpperCase();
  return (
    <article className="creator-card">
      <Link className="creator-avatar" href={`/u/${creator.username}`} aria-label={`View ${name}'s profile`}>
        {creator.avatar_url ? <Image src={creator.avatar_url} alt="" fill sizes="54px" unoptimized /> : initial}
      </Link>
      <div className="creator-card-copy">
        <Link className="creator-card-name" href={`/u/${creator.username}`}>{name}</Link>
        <Link className="creator-card-handle" href={`/u/${creator.username}`}>@{creator.username}</Link>
        {creator.bio && <p>{creator.bio}</p>}
      </div>
      <Link className="button button-quiet button-small creator-card-link" href={`/u/${creator.username}`}>View</Link>
    </article>
  );
}
