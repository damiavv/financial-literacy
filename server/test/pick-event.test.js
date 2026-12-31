import { describe, expect, it } from 'vitest';
import { pickEvent } from '../src/events/pick.js';

const makeEvents = (count) => Array.from({ length: count }, (_, i) => ({ id: i + 1, isActive: true }));
const first = () => 0; // always picks the lowest id left
const last = () => 0.999999; // always picks the highest id left

// Plays a game month by month and returns the events picked, in order.
function play(events, months, random = Math.random) {
  const history = [];
  for (let month = 0; month < months; month++) history.push(pickEvent(events, history, random));
  return history;
}

describe('pickEvent', () => {
  it('gives each of the 20 events once in the first 20 months', () => {
    const history = play(makeEvents(20), 20);
    expect(new Set(history).size).toBe(20);
  });

  it('starts a new round after every event has appeared', () => {
    const history = play(makeEvents(20), 40);
    expect(new Set(history.slice(0, 20)).size).toBe(20);
    expect(new Set(history.slice(20, 40)).size).toBe(20);
  });

  it('never picks an event that is switched off', () => {
    const events = makeEvents(5);
    events[2].isActive = false;
    const history = play(events, 12);
    expect(history).not.toContain(3);
  });

  it('ends a round early when an unseen event is switched off', () => {
    const events = makeEvents(3);
    events[2].isActive = false; // event 3 switched off after events 1 and 2 appeared
    expect(pickEvent(events, [1, 2], first)).toBe(1);
  });

  it('adds a new event to the current round', () => {
    const events = makeEvents(3);
    events.push({ id: 4, isActive: true }); // an admin added event 4 after events 1 and 2
    expect(pickEvent(events, [1, 2], first)).toBe(3);
    expect(pickEvent(events, [1, 2, 3], first)).toBe(4);
  });

  it('ignores old events that are no longer active', () => {
    const events = makeEvents(2);
    expect(pickEvent(events, [99, 1], first)).toBe(2);
  });

  it('uses the random source to choose among the events left', () => {
    const events = makeEvents(4);
    expect(pickEvent(events, [2], first)).toBe(1);
    expect(pickEvent(events, [2], last)).toBe(4);
    expect(pickEvent(events, [2], () => 0.5)).toBe(3);
  });

  it('still works if the random source returns exactly 1', () => {
    expect(pickEvent(makeEvents(3), [], () => 1)).toBe(3);
  });

  it('gives the same result for the same history and random source', () => {
    const events = makeEvents(20);
    expect(pickEvent(events, [5, 9], () => 0.3)).toBe(pickEvent(events, [5, 9], () => 0.3));
  });

  it('works with a single event', () => {
    expect(play(makeEvents(1), 3)).toEqual([1, 1, 1]);
  });

  it('refuses when no event is active', () => {
    const events = makeEvents(2).map((event) => ({ ...event, isActive: false }));
    expect(() => pickEvent(events, [])).toThrow('There are no active life events to pick from.');
  });
});
