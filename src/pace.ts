/**
 * Holds a loop that is called once per screen refresh to one frame every `interval` ms.
 * Keeping to a schedule, not to a gap since the last frame, gives the same rate on every screen.
 */
export function createPace(interval: number): (time: number) => boolean {
  let due = -Infinity;
  return time => {
    // Refreshes arrive a hair early or late, and one a hair early still counts.
    if (time < due - 1) return false;
    // More than a frame behind, after a pause or on a slow screen: start a new schedule instead of catching up.
    due = (time - due > interval ? time : due) + interval;
    return true;
  };
}
