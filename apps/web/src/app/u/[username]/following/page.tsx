import { ConnectionsPage } from "../connections-page";

export default async function FollowingPage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  return <ConnectionsPage username={username} direction="following" />;
}
