import nodemailer from "nodemailer";
import { COMPANY, type Sender } from "@finder/core";

/** Outreach goes out from your own mailbox, because services like Resend don't allow cold email. */
const NEEDED = ["SITE_URL", "SMTP_HOST", "SMTP_USER", "SMTP_PASS", "OUTREACH_ADDRESS"] as const;

export const missingSettings = () => NEEDED.filter((k) => !process.env[k]?.trim());
export const siteUrl = () => process.env.SITE_URL!.trim().replace(/\/+$/, "");
export const replyAddress = () => process.env.SMTP_USER?.trim();

export const sender = (): Sender => ({
  name: process.env.OUTREACH_NAME?.trim() || undefined,
  whatsapp: process.env.OUTREACH_WHATSAPP?.replace(/\D/g, "") || undefined,
});
/** Where news about interested clients goes. */
export const ownerEmail = () => (process.env.OWNER_EMAIL || process.env.ALLOWED_EMAILS || "").split(",")[0].trim();

export type Sent = { status: "sent" } | { status: "failed" | "unsure"; error: string; stop: boolean };

export async function sendMail(m: { to: string; subject: string; text: string; html: string; stopUrl?: string }): Promise<Sent> {
  const port = Number(process.env.SMTP_PORT) || 465;
  const mailer = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port, secure: port === 465, requireTLS: port !== 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 30_000,
  });
  // Checking the login first means any failure here is certain: nothing was sent.
  let connected = false;
  try {
    await mailer.verify();
    connected = true;
    await mailer.sendMail({
      from: { name: [sender().name, COMPANY].filter(Boolean).join(", "), address: process.env.SMTP_USER! },
      to: { name: "", address: m.to }, subject: m.subject, text: m.text, html: m.html,
      headers: m.stopUrl ? { "List-Unsubscribe": `<${m.stopUrl}>`, "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : {},
    });
    return { status: "sent" };
  } catch (e) {
    const { message, responseCode, command } = e as Error & { responseCode?: number; command?: string };
    // Without a clear refusal the message may have gone out, so it must not be sent again.
    return {
      status: !connected || responseCode ? "failed" : "unsure", error: message,
      stop: !/^RCPT/.test(command ?? ""), // one bad address is no reason to stop, but a broken mailbox is
    };
  } finally {
    mailer.close();
  }
}
