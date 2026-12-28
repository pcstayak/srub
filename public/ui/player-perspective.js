// Player order is presentation-only. The local viewer is always first, while
// authoritative action seat IDs, scores, and the game board never change.
export function playerOrder(viewerSeat=0) {
  const top = viewerSeat === 1 ? 1 : 0;
  return [top, 1-top];
}
