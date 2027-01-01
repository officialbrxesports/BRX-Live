"use client";

import Link from "next/link";
import { useActionState } from "react";
import { blockCreator, followCreator, type SocialActionState } from "@/app/social/actions";

const initialState: SocialActionState = { message: "" };

function SocialMessage({ state }: { state: SocialActionState }) {
  if (!state.message) return null;
  return <p className={`message social-message${state.error ? " message-error" : ""}`} role={state.error ? "alert" : "status"}>{state.message}</p>;
}

export function SocialButtons({
  creatorId,
  username,
  viewerId,
  isFollowing,
  isBlocked,
}: {
  creatorId: string;
  username: string;
  viewerId: string | null;
  isFollowing: boolean;
  isBlocked: boolean;
}) {
  const [followState, followAction, followPending] = useActionState(followCreator, initialState);
  const [blockState, blockAction, blockPending] = useActionState(blockCreator, initialState);

  if (!viewerId) {
    const next = encodeURIComponent(`/u/${username}`);
    return <div className="social-actions"><Link className="button" href={`/login?next=${next}`}>Log in to follow</Link><Link className="button button-quiet" href={`/login?next=${next}`}>Log in to block</Link></div>;
  }
  if (viewerId === creatorId) return null;

  return (
    <div className="social-actions-wrap">
      <div className="social-actions">
        <form action={followAction}>
          <input type="hidden" name="creator_id" value={creatorId} />
          <button className="button" type="submit" disabled={followPending || (isBlocked && !isFollowing)} title={isBlocked ? "Unblock this creator before following." : undefined}>{followPending ? "Saving…" : isFollowing ? "Unfollow" : "Follow"}</button>
        </form>
        <form action={blockAction}>
          <input type="hidden" name="creator_id" value={creatorId} />
          <button className="button button-quiet" type="submit" disabled={blockPending}>{blockPending ? "Saving…" : isBlocked ? "Unblock" : "Block"}</button>
        </form>
      </div>
      <SocialMessage state={followState} />
      <SocialMessage state={blockState} />
    </div>
  );
}
