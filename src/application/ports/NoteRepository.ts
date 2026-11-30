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
  /** Screen notes: place on the page as fractions (x of the page width, y of the window height); null = default. */
  readonly posX: number | null;
  readonly posY: number | null;
  /** Size, 1 = medium. */
  readonly scale: number;
  /** Folded to a small tab. */
  readonly collapsed: boolean;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type NewNote = Omit<Note, 'id' | 'updatedAt' | 'posX' | 'posY' | 'collapsed'>;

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
  update(id: number, fields: Pick<Note, 'text' | 'dueDate' | 'color' | 'scale'>, updatedAt: string): void;
  /** Place, size and folding (no change to the content's updatedAt). */
  setLayout(id: number, layout: Partial<Pick<Note, 'posX' | 'posY' | 'scale' | 'collapsed'>>): void;
  remove(id: number): void;
  /** Screen notes plus this trip's notes, oldest first. */
  listVisible(tripId: number): (Note & { place: NotePlace })[];
  /** Notes of one anchor type in a trip (screen notes ignore the trip). */
  listByType(tripId: number, type: NoteAnchorType): Note[];
  removeForTrip(tripId: number): void;
  /** Deletes notes whose anchor is gone; returns how many. */
  removeOrphans(): number;
}
