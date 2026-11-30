import { clampNoteScale, NOTE_COLORS, NOTE_SCREENS, normalizeNoteText, noteUrgency, type NoteAnchor, type NoteAnchorType, type NoteColor, type NoteUrgency } from '../../domain/note';
import type { Clock } from '../ports/Clock';
import type { Note, NotePlace, NoteRepository } from '../ports/NoteRepository';
import { isValidDate, localDateOf } from '../../domain/time';

export type NoteErrorCode = 'TEXT_EMPTY' | 'BAD_DATE' | 'BAD_COLOR' | 'BAD_ANCHOR';

export class NoteError extends Error {
  constructor(readonly code: NoteErrorCode) {
    super(`Note rejected: ${code}`);
    this.name = 'NoteError';
  }
}

export interface NoteInput {
  readonly text: string;
  readonly dueDate?: string | null;
  readonly color?: NoteColor;
  /** Size, 1 = medium (clamped to the allowed range). */
  readonly scale?: number;
}

export interface NoteView extends Note {
  readonly urgency: NoteUrgency;
  /** Days from today to the due date (negative = overdue), or null without a due date. */
  readonly daysLeft: number | null;
}

export interface PlacedNoteView extends NoteView {
  readonly place: NotePlace;
}

const keyOf = (a: NoteAnchor): string => String(a.key);

/** Sticky notes (ADR-0018): stick, edit, peel off; read per anchor type for one screen at a time. */
export class NoteService {
  constructor(
    private readonly repo: NoteRepository,
    private readonly clock: Clock,
  ) {}

  /** Notes for every anchor of one type in a trip, by anchor key (one query per list). */
  byAnchor(tripId: number, type: NoteAnchorType): ReadonlyMap<string, readonly NoteView[]> {
    const map = new Map<string, NoteView[]>();
    for (const n of this.repo.listByType(tripId, type)) {
      const list = map.get(n.anchorKey) ?? [];
      list.push(this.view(n));
      map.set(n.anchorKey, list);
    }
    return map;
  }

  forAnchor(tripId: number, anchor: NoteAnchor): readonly NoteView[] {
    return this.byAnchor(tripId, anchor.type).get(keyOf(anchor)) ?? [];
  }

  /** Everything visible in this trip: screen notes and the trip's own; due ones first (soonest first), then by age. */
  all(tripId: number): readonly PlacedNoteView[] {
    const notes = this.repo.listVisible(tripId).map((n) => ({ ...this.view(n), place: n.place }));
    return notes.sort((a, b) => {
      if (a.daysLeft !== null && b.daysLeft !== null) return a.daysLeft - b.daysLeft;
      if (a.daysLeft !== null) return -1;
      if (b.daysLeft !== null) return 1;
      return 0;
    });
  }

  get(tripId: number, id: number): NoteView | undefined {
    const n = this.repo.get(id);
    return n && (n.tripId === null || n.tripId === tripId) ? this.view(n) : undefined;
  }

  stick(tripId: number, anchor: NoteAnchor, input: NoteInput): number {
    if (anchor.type === 'SCREEN' ? !NOTE_SCREENS.includes(anchor.key) : String(anchor.key).length === 0) throw new NoteError('BAD_ANCHOR');
    const f = this.fields(input);
    return this.repo.add({ tripId: anchor.type === 'SCREEN' ? null : tripId, anchorType: anchor.type, anchorKey: keyOf(anchor), ...f, createdAt: this.clock.now() });
  }

  edit(tripId: number, id: number, input: NoteInput): void {
    this.require(tripId, id);
    this.repo.update(id, this.fields(input), this.clock.now());
  }

  /** "Done" and "delete" both peel the note off for good. */
  remove(tripId: number, id: number): void {
    this.require(tripId, id);
    this.repo.remove(id);
  }

  /** Drops a screen note at a place on its page (fractions, clamped). */
  move(tripId: number, id: number, posX: number, posY: number): void {
    const n = this.require(tripId, id);
    if (n.anchorType !== 'SCREEN') throw new NoteError('BAD_ANCHOR');
    const clamp = (v: number, hi: number) => Math.round(Math.min(hi, Math.max(0, Number.isFinite(v) ? v : 0)) * 1000) / 1000;
    this.repo.setLayout(id, { posX: clamp(posX, 1), posY: clamp(posY, 20) });
  }

  resize(tripId: number, id: number, scale: number): void {
    this.require(tripId, id);
    this.repo.setLayout(id, { scale: clampNoteScale(scale) });
  }

  setCollapsed(tripId: number, id: number, collapsed: boolean): void {
    this.require(tripId, id);
    this.repo.setLayout(id, { collapsed });
  }

  /** Startup housekeeping: notes of deleted actions/documents/folders. */
  cleanup(): number {
    return this.repo.removeOrphans();
  }

  private fields(input: NoteInput): { text: string; dueDate: string | null; color: NoteColor; scale: number } {
    const text = normalizeNoteText(input.text);
    if (!text) throw new NoteError('TEXT_EMPTY');
    const dueDate = input.dueDate ?? null;
    if (dueDate !== null && !isValidDate(dueDate)) throw new NoteError('BAD_DATE');
    const color = input.color ?? 'YELLOW';
    if (!NOTE_COLORS.includes(color)) throw new NoteError('BAD_COLOR');
    return { text, dueDate, color, scale: clampNoteScale(input.scale ?? 1) };
  }

  private require(tripId: number, id: number): Note {
    const n = this.repo.get(id);
    // Trip isolation: another trip's note is unreachable; screen notes belong to every trip.
    if (!n || (n.tripId !== null && n.tripId !== tripId)) throw new Error(`Note ${id} not found in trip ${tripId}`);
    return n;
  }

  private view(n: Note): NoteView {
    const today = localDateOf(this.clock.now(), this.clock.offsetMinutes());
    return { ...n, ...noteUrgency(n.dueDate, today) };
  }
}
