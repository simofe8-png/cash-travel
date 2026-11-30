/**
 * Sticky notes (owner request, ADR-0018): short reminders stuck on a screen or on a thing in the app.
 * Notes are not financial data and never affect cash, expenses or reports.
 */
import { daysBetween, isValidDate } from '../time';

/** Where a note is stuck. Screens are shared by all trips; everything else belongs to one trip. */
export type NoteAnchorType = 'SCREEN' | 'TRANSACTION' | 'DOCUMENT' | 'FOLDER' | 'WALLET';
export const NOTE_SCREENS = ['home', 'journal', 'documents', 'summary', 'settings'] as const;
export type NoteScreen = (typeof NOTE_SCREENS)[number];

export type NoteAnchor =
  | { readonly type: 'SCREEN'; readonly key: NoteScreen }
  | { readonly type: 'TRANSACTION' | 'DOCUMENT' | 'FOLDER'; readonly key: number }
  /** A wallet is the cash of one currency in a trip. */
  | { readonly type: 'WALLET'; readonly key: string };

export const NOTE_COLORS = ['YELLOW', 'PINK', 'GREEN', 'BLUE'] as const;
export type NoteColor = (typeof NOTE_COLORS)[number];

export const MAX_NOTE_LENGTH = 500;

/** Note size: a scale factor (1 = medium). The size chooser sets a preset; pinch / corner drag set any value in range. */
export const NOTE_SCALE = { min: 0.6, max: 2.2 } as const;
export const NOTE_SIZE_PRESETS = { SMALL: 0.75, MEDIUM: 1, LARGE: 1.4 } as const;
export type NoteSize = keyof typeof NOTE_SIZE_PRESETS;

export function clampNoteScale(s: number): number {
  return Math.round(Math.min(NOTE_SCALE.max, Math.max(NOTE_SCALE.min, s)) * 100) / 100;
}

/** The preset a scale matches, or null for a custom size. */
export function presetOf(scale: number): NoteSize | null {
  return (Object.keys(NOTE_SIZE_PRESETS) as NoteSize[]).find((k) => Math.abs(NOTE_SIZE_PRESETS[k] - scale) < 0.01) ?? null;
}

/** Trims and collapses blank runs; keeps line breaks (up to one empty line). Null when nothing is left. */
export function normalizeNoteText(input: string): string | null {
  const s = input
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return s ? [...s].slice(0, MAX_NOTE_LENGTH).join('').trim() : null;
}

/** How pressing a note's due date is: none, later, soon (≤ 3 days, incl. today) or overdue. */
export type NoteUrgency = 'NONE' | 'LATER' | 'SOON' | 'OVERDUE';

export function noteUrgency(dueDate: string | null, today: string): { urgency: NoteUrgency; daysLeft: number | null } {
  if (!dueDate || !isValidDate(dueDate)) return { urgency: 'NONE', daysLeft: null };
  const daysLeft = daysBetween(today, dueDate);
  return { urgency: daysLeft < 0 ? 'OVERDUE' : daysLeft <= 3 ? 'SOON' : 'LATER', daysLeft };
}

/** "היום", "מחר", "עוד 3 ימים", "עבר לפני יום", "עבר לפני 4 ימים". */
export function dueLabel(daysLeft: number): string {
  if (daysLeft === 0) return 'היום';
  if (daysLeft === 1) return 'מחר';
  if (daysLeft > 1) return `עוד ${daysLeft} ימים`;
  return daysLeft === -1 ? 'עבר לפני יום' : `עבר לפני ${-daysLeft} ימים`;
}
