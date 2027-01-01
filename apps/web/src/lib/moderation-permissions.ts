export function canModerateStreamChat(viewerId: string, hostId: string) {
  return Boolean(viewerId) && viewerId === hostId;
}

export function canShowBanControls(canBan: boolean) {
  return canBan;
}
