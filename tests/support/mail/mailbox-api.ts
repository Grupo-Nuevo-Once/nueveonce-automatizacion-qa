/**
 * Lector de correo por API (sin navegador) para extraer el enlace mágico de login.
 *
 * Reemplaza al lector de Yopmail (tests/support/mail/yopmail.ts), que dejó de
 * servir para automatización cuando Yopmail puso un reto interactivo de Cloudflare
 * frente al buzón. Aquí se lee la bandeja por HTTP, sin pasar por ninguna web.
 *
 * Proveedor por defecto: Mailsac (https://mailsac.com) — plan gratis, REST simple.
 *   - Base:  https://mailsac.com/api
 *   - Auth:  header "Mailsac-Key: <API_KEY>"
 *   - Listar bandeja:  GET /addresses/{email}/messages      -> array de mensajes
 *                      (cada mensaje trae ya un campo `links[]` con las URLs)
 *   - Texto crudo:     GET /text/{email}/{messageId}        -> cuerpo en texto
 *
 * Config por variables de entorno (ver .env.example):
 *   MAIL_API_PROVIDER   (opcional, default "mailsac")
 *   MAIL_API_KEY        (requerida: API key del proveedor; va SOLO en .env local)
 *   PATIENT_QA_EMAIL    la dirección del buzón = el correo registrado en la cuenta QA
 *   MAIL_LINK_INCLUDES  (opcional) subcadena que fuerza qué enlace tomar del correo
 *
 * IMPORTANTE: el enlace mágico se envía al correo REGISTRADO para la cédula de la
 * cuenta QA. Para leerlo por API, esa cuenta debe tener registrado un correo del
 * proveedor (p.ej. automatizacionqa1@mailsac.com), no el de Yopmail. Ese cambio es
 * de datos en staging, no del test.
 */

export interface MailboxLinkOptions {
  /** Dirección completa del buzón, p.ej. "automatizacionqa1@mailsac.com". */
  email: string;
  /** API key del proveedor. Default: process.env.MAIL_API_KEY. */
  apiKey?: string;
  /** Proveedor. Default: process.env.MAIL_API_PROVIDER || "mailsac". */
  provider?: string;
  /** Subcadena que debe contener el asunto (case-insensitive). Default "enlace de acceso". */
  subjectIncludes?: string;
  /**
   * Subcadena que debe contener la URL del enlace buscado (case-insensitive).
   * Si no se da, se usa una heurística (host nueveonce / supabase / tokens de auth).
   * Se puede forzar con MAIL_LINK_INCLUDES.
   */
  linkIncludes?: string;
  /** Solo aceptar correos recibidos en/después de esta fecha (evita leer enlaces viejos). */
  receivedAfter?: Date;
  /** Tiempo máximo de espera a que llegue el correo (ms). Default 90 000. */
  timeoutMs?: number;
  /** Intervalo entre sondeos (ms). Default 3 000. */
  pollIntervalMs?: number;
}

interface MailboxMessage {
  _id: string;
  subject?: string;
  received?: string;
  links?: string[];
}

const MAILSAC_BASE = 'https://mailsac.com/api';
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

/**
 * Espera el correo más reciente que coincida con el asunto y devuelve la URL del
 * enlace mágico. Lanza un error claro y accionable si falta configuración o no llega.
 */
export async function getMagicLinkFromMailbox(opts: MailboxLinkOptions): Promise<string> {
  if (typeof fetch !== 'function') {
    throw new Error('Este lector necesita fetch global (Node 18+). Actualiza Node.');
  }

  const provider = (opts.provider ?? process.env.MAIL_API_PROVIDER ?? 'mailsac').toLowerCase();
  if (provider !== 'mailsac') {
    throw new Error(
      `Proveedor de correo "${provider}" no soportado aún. Solo 'mailsac' por ahora; ` +
        'agrega su adaptador en tests/support/mail/mailbox-api.ts.',
    );
  }

  const apiKey = opts.apiKey ?? process.env.MAIL_API_KEY;
  if (!apiKey) {
    throw new Error(
      'Falta MAIL_API_KEY en .env (API key de Mailsac). Crea una cuenta gratis en ' +
        'https://mailsac.com, copia tu API key y ponla en el .env local (nunca en git).',
    );
  }

  const email = opts.email?.trim();
  if (!email || !email.includes('@')) {
    throw new Error(`Dirección de buzón inválida: "${opts.email}".`);
  }

  const subjectIncludes = (opts.subjectIncludes ?? 'enlace de acceso').toLowerCase();
  const linkIncludes = (opts.linkIncludes ?? process.env.MAIL_LINK_INCLUDES ?? '').toLowerCase();
  const timeoutMs = opts.timeoutMs ?? 90_000;
  const pollIntervalMs = opts.pollIntervalMs ?? 3_000;
  const receivedAfter = opts.receivedAfter ? opts.receivedAfter.getTime() : 0;
  const deadline = Date.now() + timeoutMs;

  let seen = 0;
  let linksDump: string[] = [];

  while (Date.now() < deadline) {
    const messages = await listMessages(email, apiKey);
    seen = messages.length;

    const candidates = messages
      .filter((m) => (m.subject ?? '').toLowerCase().includes(subjectIncludes))
      .filter((m) => {
        if (!receivedAfter) return true;
        const t = m.received ? Date.parse(m.received) : 0;
        // 5 s de tolerancia por desfase de reloj entre cliente y servidor.
        return !t || t >= receivedAfter - 5_000;
      })
      .sort((a, b) => Date.parse(b.received ?? '') - Date.parse(a.received ?? ''));

    for (const msg of candidates) {
      let links = msg.links ?? [];
      if (links.length === 0) {
        links = await extractLinksFromText(email, msg._id, apiKey);
      }
      linksDump = links;
      const link = pickMagicLink(links, linkIncludes);
      if (link) return link;
    }

    await sleep(pollIntervalMs);
  }

  throw new Error(
    `No llegó el enlace mágico al buzón "${email}" (asunto ~ "${subjectIncludes}") tras ` +
      `${timeoutMs} ms. Mensajes en bandeja: ${seen}. ` +
      (linksDump.length
        ? `Enlaces del último correo visto: ${JSON.stringify(linksDump)}. ` +
          'Si el correcto está ahí, ajústalo con MAIL_LINK_INCLUDES. '
        : '') +
      'Verifica que la cuenta QA (cédula) tenga ESTE correo registrado en staging.',
  );
}

/** Atajo específico para el enlace mágico de login de Nueve Once. */
export function getMagicLinkFromApiMailbox(
  email: string,
  receivedAfter?: Date,
  timeoutMs = 90_000,
): Promise<string> {
  return getMagicLinkFromMailbox({
    email,
    receivedAfter,
    timeoutMs,
    subjectIncludes: process.env.MAIL_SUBJECT_INCLUDES ?? 'enlace de acceso',
  });
}

// ---------------------------------------------------------------------------

async function listMessages(email: string, apiKey: string): Promise<MailboxMessage[]> {
  const url = `${MAILSAC_BASE}/addresses/${encodeURIComponent(email)}/messages`;
  const res = await fetch(url, { headers: { 'Mailsac-Key': apiKey } });
  if (res.status === 401) {
    throw new Error('Mailsac rechazó la API key (401). Revisa MAIL_API_KEY en tu .env.');
  }
  if (res.status === 402) {
    throw new Error(
      'Mailsac respondió 402 (pago requerido). Leer este buzón por API necesita un plan ' +
        'con acceso de API o un buzón reservado. Revisa tu cuenta de Mailsac.',
    );
  }
  if (!res.ok) {
    throw new Error(`Mailsac respondió ${res.status} al listar la bandeja de ${email}.`);
  }
  const data = (await res.json()) as unknown;
  return Array.isArray(data) ? (data as MailboxMessage[]) : [];
}

async function extractLinksFromText(
  email: string,
  messageId: string,
  apiKey: string,
): Promise<string[]> {
  const url = `${MAILSAC_BASE}/text/${encodeURIComponent(email)}/${encodeURIComponent(messageId)}`;
  const res = await fetch(url, { headers: { 'Mailsac-Key': apiKey } });
  if (!res.ok) return [];
  const text = await res.text();
  return text.match(/https?:\/\/[^\s"'<>)\]]+/g) ?? [];
}

/**
 * Elige el enlace mágico de la lista de URLs del correo.
 * - Si se dio una subcadena explícita (linkIncludes / MAIL_LINK_INCLUDES), manda esa.
 * - Si no: prioriza host "nueveonce", luego host "supabase", luego URLs con pistas de
 *   auth (verify, token, magiclink, otp, access, login, auth). Si hay una sola, esa.
 */
export function pickMagicLink(links: string[], linkIncludes: string): string | null {
  const list = (links ?? []).filter((u) => /^https?:\/\//i.test(u));
  if (list.length === 0) return null;

  if (linkIncludes) {
    return list.find((u) => u.toLowerCase().includes(linkIncludes)) ?? null;
  }

  const hostHas = (u: string, needle: string): boolean => {
    try {
      return new URL(u).host.toLowerCase().includes(needle);
    } catch {
      return u.toLowerCase().includes(needle);
    }
  };

  const byNueveonce = list.find((u) => hostHas(u, 'nueveonce'));
  if (byNueveonce) return byNueveonce;

  const bySupabase = list.find((u) => hostHas(u, 'supabase'));
  if (bySupabase) return bySupabase;

  const authHints = /(verify|token|magiclink|magic|otp|access|login|auth)/i;
  const byHint = list.find((u) => authHints.test(u));
  if (byHint) return byHint;

  return list.length === 1 ? list[0] : null;
}
