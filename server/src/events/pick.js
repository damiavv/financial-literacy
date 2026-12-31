// Picks the life event for a month. Rules: docs/member4-events.md, section 3.
// No database or HTTP here: the caller loads the events and the game's history.
//
// An event does not repeat until the player has had every active event in that game.
// Then a new round starts and all of them can appear again.

// events:  every event, as { id, isActive }
// history: the ids of the events this game has had, oldest first
// random:  returns a number from 0 up to (not including) 1; tests pass a fixed one
// Returns the id of the event for this month.
export function pickEvent(events, history, random = Math.random) {
  const activeIds = events.filter((event) => event.isActive).map((event) => event.id);
  if (activeIds.length === 0) {
    // An admin switched every event off. Our setup is wrong, not the player's choice.
    throw new Error('There are no active life events to pick from.');
  }

  // Walk through the history to find which events this round has already had.
  // A round ends as soon as every event that is active now has appeared in it.
  // Events switched off later do not count, and events added later join the current round.
  let seenThisRound = new Set();
  for (const eventId of history) {
    seenThisRound.add(eventId);
    if (activeIds.every((id) => seenThisRound.has(id))) seenThisRound = new Set();
  }

  const candidates = activeIds.filter((id) => !seenThisRound.has(id)).sort((a, b) => a - b);
  const index = Math.min(Math.floor(random() * candidates.length), candidates.length - 1);
  return candidates[index];
}
