import { readFileSync, renameSync, writeFileSync } from 'node:fs';
import { clockPath } from './paths';
import type { SessionMarker } from '../types';

export interface SessionClock {
  startedAt: number;
  keys: string[];
}

export function advanceClock(previous: SessionClock | undefined, markers: SessionMarker[]): SessionClock | undefined {
  if (!markers.length) return undefined;
  const keys = [...new Set(markers.map((marker) => marker.owner
    ? `process:${marker.owner.pid}:${marker.owner.startedAt}`
    : `session:${marker.id}:${marker.startedAt}`,
  ))].sort();
  const earliest = Math.min(...markers.map((marker) => marker.startedAt));
  const continuing = previous?.keys.some((key) => keys.includes(key));
  return { keys, startedAt: continuing ? Math.min(previous!.startedAt, earliest) : earliest };
}

export function readClock(): SessionClock | undefined {
  try {
    const clock = JSON.parse(readFileSync(clockPath(), 'utf8')) as SessionClock | null;
    if (clock && Number.isFinite(clock.startedAt) && Array.isArray(clock.keys)) return clock;
  } catch {
    // A missing clock is normal on first run.
  }
  return undefined;
}

export function saveClock(clock: SessionClock | undefined): void {
  try {
    const path = clockPath();
    const tmp = `${path}.${process.pid}.tmp`;
    writeFileSync(tmp, JSON.stringify(clock ?? null));
    renameSync(tmp, path);
  } catch {
    // An unwritable clock should not keep the current presence from updating.
  }
}
