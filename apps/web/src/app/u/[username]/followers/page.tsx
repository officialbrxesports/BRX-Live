import { ConnectionsPage } from "../connections-page";

export default async function FollowersPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  return <ConnectionsPage username={username} direction="followers" />;
}
