/** Point d'intégration e-mail/SMS. En production, brancher un fournisseur (SMTP, SMS) sans changer le reste. */
export interface Mailer { sendCode(to: string, kind: 'email' | 'phone', code: string, purpose: string): Promise<void>; sendNotice(to: string, kind: 'email' | 'phone', text: string): Promise<void> }
export class ConsoleMailer implements Mailer {
  sent: { to: string; code: string; purpose: string }[] = [];
  notices: { to: string; text: string }[] = [];
  async sendNotice(to: string, _kind: 'email' | 'phone', text: string) { this.notices.push({ to, text }); }
  async sendCode(to: string, kind: 'email' | 'phone', code: string, purpose: string) { this.sent.push({ to, code, purpose }); if (process.env.NODE_ENV !== 'test') console.log(`[mail:${kind}] ${purpose} → ${to} (code non journalisé en production)`); }
}

/** Envoi via un webhook HTTP (passerelle e-mail/SMS de l'hébergeur) : POST { to, kind, purpose, message }. */
export class WebhookMailer implements Mailer {
  constructor(private url: string, private token?: string) {}
  async sendNotice(to: string, kind: 'email' | 'phone', text: string) { await this.post({ to, kind, purpose: 'notice', message: text }); }
  private async post(body: object) { const res = await fetch(this.url, { method: 'POST', headers: { 'content-type': 'application/json', ...(this.token ? { authorization: `Bearer ${this.token}` } : {}) }, body: JSON.stringify(body) }); if (!res.ok) throw new Error(`Envoi impossible (${res.status})`); }
  async sendCode(to: string, kind: 'email' | 'phone', code: string, purpose: string) {
    const res = await fetch(this.url, { method: 'POST', headers: { 'content-type': 'application/json', ...(this.token ? { authorization: `Bearer ${this.token}` } : {}) }, body: JSON.stringify({ to, kind, purpose, message: `KIVA : votre code de vérification est ${code}. Il expire dans 10 minutes.` }) });
    if (!res.ok) throw new Error(`Envoi du code impossible (${res.status})`);
  }
}
