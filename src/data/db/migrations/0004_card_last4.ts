import type { Migration } from '../migrate';

/**
 * Last four card digits on card expenses (owner request, ADR-0014): typed per expense so the owner can match
 * it against the card statement. Only ever four digits, only on a card-paid expense; never a full number,
 * CVV or expiry. Existing rows keep NULL.
 */
export const m0004CardLast4: Migration = {
  version: 4,
  name: 'card_last4',
  up: (db) =>
    db.exec(`
ALTER TABLE transactions ADD COLUMN card_last4 TEXT CHECK (card_last4 IS NULL OR (
  type = 'EXPENSE' AND payment_method = 'CARD' AND length(card_last4) = 4 AND card_last4 NOT GLOB '*[^0-9]*'
));
`),
};
