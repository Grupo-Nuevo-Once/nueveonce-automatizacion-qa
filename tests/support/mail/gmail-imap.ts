/**
 * Lector del enlace mágico leyendo una cuenta de Gmail por IMAP (sin navegador).
 *
 * Alternativa a Mailsac (mailbox-api.ts) cuando se quiere usar un correo real.
 *
 * REQUISITOS en la cuenta de Gmail (no en el test):
 *   1. 2FA (verificación en dos pasos) ACTIVO.
 *   2. IMAP habilitado: Gmail > Configuración > Reenvío y correo POP/IMAP.
 *   3. Un APP PASSWORD de 16 caracteres (Cuenta de Google > Seguridad > Contraseñas
 *      de aplicaciones). NO es la contraseña normal de la cuenta: desde 2022 Google
 *      bloquea el login IMAP con la clave de la cuenta.
 *
 * Config por variables de entorno (ver .env.example):
 *   MAIL_API_PROVIDER=gmail   para activar esta ruta
 *   GMAIL_USER                dirección (default: el email que recibe el enlace)
 *   GMAIL_APP_PASSWORD        el App Password (va SOLO en .env local, nunca en git)
 */

import { ImapFlow } from 'imapflow';
import { simpleParser, type ParsedMail } from 'mailparser';
import { pickMagicLink } from './mailbox-api';

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export async function getMagicLinkFromGmailImap(
  email: string,
  receivedAfter?: Date,
  timeoutMs = 120_000,
): Promise<string> {
  const user = (process.env.GMAIL_USER ?? email)?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!pass) {
    throw new Error(
      'Falta GMAIL_APP_PASSWORD en .env: un App Password de 16 caracteres de Gmail ' +
        '(con 2FA activo e IMAP habilitado). NO es la contraseña normal de la cuenta.',
    );
  }
  if (!user || !user.includes('@')) {
    throw new Error(`Dirección de Gmail inválida: "${user}".`);
  }

  const subjectIncludes = (process.env.MAIL_SUBJECT_INCLUDES ?? 'enlace de acceso').toLowerCase();
  const linkIncludes = (process.env.MAIL_LINK_INCLUDES ?? '').toLowerCase();
  // IMAP SINCE tiene granularidad de día; afinamos con internalDate más abajo.
  const since = receivedAfter ?? new Date(Date.now() - 10 * 60_000);
  const deadline = Date.now() + timeoutMs;
  const mailboxes = ['INBOX', '[Gmail]/Spam'];

  const client = new ImapFlow({
    host: 'imap.gmail.com',
    port: 993,
    secure: true,
    auth: { user, pass },
    logger: false,
  });

  try {
    await client.connect();
  } catch (e: unknown) {
    const detail = e instanceof Error ? e.message : String(e);
    throw new Error(
      `No se pudo conectar a Gmail IMAP como ${user}. Revisa: App Password correcto, ` +
        `2FA activo e IMAP habilitado en Gmail. Detalle: ${detail}`,
    );
  }

  try {
    while (Date.now() < deadline) {
      for (const mb of mailboxes) {
        let lock;
        try {
          lock = await client.getMailboxLock(mb);
        } catch {
          continue; // la carpeta puede no existir o no estar visible por IMAP
        }
        try {
          const uids = (await client.search({ since, subject: subjectIncludes }, { uid: true })) || [];
          const ordered = [...uids].sort((a, b) => b - a); // más reciente primero
          for (const uid of ordered) {
            const msg = await client.fetchOne(
              String(uid),
              { source: true, internalDate: true },
              { uid: true },
            );
            if (!msg || !msg.source) continue;
            if (receivedAfter && msg.internalDate) {
              const received =
                msg.internalDate instanceof Date
                  ? msg.internalDate.getTime()
                  : Date.parse(String(msg.internalDate));
              if (received && received < receivedAfter.getTime() - 5_000) {
                continue; // correo anterior al envío: ignorar
              }
            }
            const parsed = await simpleParser(msg.source);
            const link = pickMagicLink(extractLinks(parsed), linkIncludes);
            if (link) return link;
          }
        } finally {
          lock.release();
        }
      }
      await sleep(3_000);
    }
  } finally {
    try {
      await client.logout();
    } catch {
      /* best-effort */
    }
  }

  throw new Error(
    `No llegó el enlace mágico a Gmail (${user}) tras ${timeoutMs} ms ` +
      `(busqué en ${mailboxes.join(', ')}, asunto ~ "${subjectIncludes}", desde ` +
      `${since.toISOString()}). Verifica que la cuenta QA (cédula) tenga ESTE correo ` +
      'registrado en staging.',
  );
}

/** Junta los enlaces del correo: href del HTML + URLs sueltas en HTML y texto. */
function extractLinks(parsed: ParsedMail): string[] {
  const out = new Set<string>();
  const html = typeof parsed.html === 'string' ? parsed.html : '';
  const text = typeof parsed.text === 'string' ? parsed.text : '';

  if (html) {
    const hrefRe = /href\s*=\s*["']([^"']+)["']/gi;
    let m: RegExpExecArray | null;
    while ((m = hrefRe.exec(html))) out.add(m[1]);
    for (const u of html.match(/https?:\/\/[^\s"'<>)\]]+/g) ?? []) out.add(u);
  }
  for (const u of text.match(/https?:\/\/[^\s"'<>)\]]+/g) ?? []) out.add(u);

  return [...out];
}
