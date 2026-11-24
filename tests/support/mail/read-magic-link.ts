/**
 * Punto único para leer el enlace mágico del correo. Elige el proveedor según
 * MAIL_API_PROVIDER:
 *   - "gmail" (o "imap"): lee una cuenta de Gmail por IMAP con App Password.
 *   - "mailsac" (default): lee un buzón de Mailsac por su API REST.
 *
 * El spec solo llama a readMagicLink(); cambiar de proveedor es cuestión de .env.
 */

import { getMagicLinkFromMailbox } from './mailbox-api';
import { getMagicLinkFromGmailImap } from './gmail-imap';

export function readMagicLink(
  email: string,
  receivedAfter?: Date,
  timeoutMs = 120_000,
): Promise<string> {
  const provider = (process.env.MAIL_API_PROVIDER ?? 'mailsac').toLowerCase();

  if (provider === 'gmail' || provider === 'imap') {
    return getMagicLinkFromGmailImap(email, receivedAfter, timeoutMs);
  }

  return getMagicLinkFromMailbox({
    email,
    receivedAfter,
    timeoutMs,
    subjectIncludes: process.env.MAIL_SUBJECT_INCLUDES ?? 'enlace de acceso',
  });
}
