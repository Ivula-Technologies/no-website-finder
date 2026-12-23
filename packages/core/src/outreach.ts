import { designFor } from "./design";
import type { Lead } from "./types";

export const COMPANY = "Ivula Technologies";
export type Template = { subject: string; message: string };

export const DEFAULT_TEMPLATE: Template = {
  subject: "A website design for {business}",
  message: `Hi {business} team,

We're ${COMPANY}, and we build websites for small businesses. We couldn't find a website for yours, so we designed one to show you what it could look like:

{link}

This is only a first idea, based on your public listing. Like it? Press "I like it" on the page, or reply to this message. If we haven't captured your brand, tell us what's missing, like your colors, logo, photos or services, and we'll build something closer to it.

If you'd like to go ahead, your website is $799, with a $400 deposit to get started. Looking is free, and there's no obligation.

{sender}`,
};

export const firstEmail = (l: Pick<Lead, "email">) => l.email.split(",")[0].trim().toLowerCase();

/** Why this template can't be sent, or null. */
export function templateProblem(t: Template): string | null {
  if (!t.subject.trim() || t.subject.length > 150) return "Write a subject of up to 150 characters.";
  if (!t.message.includes("{link}")) return "Keep {link} in the message, so they can open the design.";
  if (t.message.length > 3000) return "Keep the message under 3,000 characters.";
  return null;
}

/** Who signs the message, and a WhatsApp number clients can use. The company always signs. */
export type Sender = { name?: string; whatsapp?: string };
const signature = (s: Sender) => [s.name, COMPANY, s.whatsapp && `WhatsApp: +${s.whatsapp}`].filter(Boolean).join("\n");

export function fill(text: string, lead: Pick<Lead, "name" | "city">, link: string, sender: Sender = {}) {
  const values: Record<string, string> = { business: lead.name, city: lead.city || "your area", link, sender: signature(sender) };
  return text.replace(/\{(business|city|link|sender)\}/g, (_, k: string) => values[k]);
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** The finished email. The footer is always added: US law requires who sent it, a postal address and a way out. */
export function buildEmail(o: { template: Template; lead: Pick<Lead, "name" | "city" | "category">; link: string; stopLink: string; postalAddress: string; sender?: Sender }) {
  const { lead, link, stopLink } = o;
  const why = `This is an advertisement from ${COMPANY}, ${o.postalAddress}. We found this address in a public business listing.`;
  const { colors: c, headline } = designFor(lead);
  const card = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:20px 0"><tr><td style="background:${c.main};color:${c.onMain};padding:32px 28px;border-radius:8px">
<div style="font-size:15px">${esc(lead.name)}</div><div style="font-size:28px;line-height:1.2;font-weight:bold;margin:10px 0 22px">${esc(headline)}</div>
<a href="${esc(link)}" style="display:inline-block;background:${c.bg};color:${c.ink};padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold">See your design</a></td></tr></table>`;
  const html = fill(o.template.message, lead, "\u0000", o.sender).split(/\n{2,}/).map((p) => {
    if (p.trim() === "\u0000") return card;
    return `<p style="margin:0 0 16px">${esc(p).replace(/\n/g, "<br>").replaceAll("\u0000", `<a href="${esc(link)}">${esc(link)}</a>`)}</p>`;
  }).join("");
  return {
    subject: fill(o.template.subject, lead, link, o.sender).replace(/\s+/g, " ").trim(),
    text: `${fill(o.template.message, lead, link, o.sender)}\n\n--\n${why}\nDon't want to hear from us? ${stopLink}`,
    html: `<div style="max-width:560px;font:16px/1.55 Arial,sans-serif;color:#222">${html}<p style="margin:28px 0 0;padding-top:14px;border-top:1px solid #ddd;font-size:13px;color:#666">${esc(why)}<br><a href="${esc(stopLink)}" style="color:#666">Don't contact us again</a></p></div>`,
  };
}
