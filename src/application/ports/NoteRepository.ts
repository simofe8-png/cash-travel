import type { NoteAnchorType, NoteColor } from '../../domain/note';

export interface Note {
  readonly id: number;
  /** Null for a screen note (shown in every trip). */
  readonly tripId: number | null;
  readonly anchorType: NoteAnchorType;
  readonly anchorKey: string;
  readonly text: string;
  /** Local calendar date 'YYYY-MM-DD', or null. */
  readonly dueDate: string | null;
  readonly color: NoteColor;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type NewNote = Omit<Note, 'id' | 'updatedAt'>;

/** What a note is stuck on, for the "all notes" list (null fields when not applicable). */
export interface NotePlace {
  readonly documentName: string | null;
  readonly folderName: string | null;
  readonly transactionDate: string | null;
  readonly transactionAmountMinor: number | null;
  readonly transactionCurrency: string | null;
}

/** Sticky notes. Queries return only notes whose anchor still exists (deleted actions/documents/folders hide theirs). */
export interface NoteRepository {
  add(note: NewNote): number;
  get(id: number): Note | undefined;
  update(id: number, fields: Pick<Note, 'text' | 'dueDate' | 'color'>, updatedAt: string): void;
  remove(id: number): void;
  /** Screen notes plus this trip's notes, oldest first. */
  listVisible(tripId: number): (Note & { place: NotePlace })[];
  /** Notes of one anchor type in a trip (screen notes ignore the trip). */
  listByType(tripId: number, type: NoteAnchorType): Note[];
  removeForTrip(tripId: number): void;
  /** Deletes notes whose anchor is gone; returns how many. */
  removeOrphans(): number;
}
