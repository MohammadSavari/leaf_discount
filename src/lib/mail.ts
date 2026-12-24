import 'server-only';
import { text } from './text';

// ProxyNova's anonymous e-mail service, chosen by the owner for personal use. It can read
// every message, and an accepted message may still not arrive. To use another service,
// change only this file.
const SEND_URL = 'https://api.proxynova.com/v1/send_email';
const ATTEMPTS = 6;
const WAIT_SECONDS = 10;

// Sends a sign-in code. This can take a minute or more when the service is busy.
export async function sendCode(to: string, code: string) {
  const body = JSON.stringify({ to, from: text.siteName, subject: text.mailSubject, message: text.mail(code) });
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(SEND_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'deal-tracker' },
      body,
      signal: AbortSignal.timeout(30_000),
    });
    if (response.ok) return;
    const answer = await response.text();
    const busy = response.status === 429 || response.status >= 500 || /api limit|backend service error|too many|too quickly|try again later/i.test(answer);
    // The answer is not logged, because it could repeat the message.
    if (!busy || attempt === ATTEMPTS) throw new Error(`The mail service answered ${response.status}`);
    const asked = Number(response.headers.get('retry-after')) || 0;
    await new Promise(resolve => setTimeout(resolve, Math.min(60, Math.max(WAIT_SECONDS, asked)) * 1000));
  }
}
