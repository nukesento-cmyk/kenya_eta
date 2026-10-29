import nodemailer, { type Transporter } from "nodemailer";

// Provider-agnostic: any SMTP service works (Resend, Postmark, SES, ...).
//   Local:      SMTP_URL=smtp://127.0.0.1:54325   → view at http://127.0.0.1:54324
//   Production: SMTP_URL=smtps://user:pass@smtp.provider.com:465
// With SMTP_URL unset, emails are printed to the server console instead.

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
  html?: string;
}

let transporter: Transporter | null | undefined;

function getTransport() {
  if (transporter === undefined) {
    const url = process.env.SMTP_URL;
    transporter = url ? nodemailer.createTransport(url) : null;
  }
  return transporter;
}

export async function sendEmail(message: EmailMessage) {
  const transport = getTransport();
  if (!transport) {
    console.info(
      `[email:not-sent] to=${message.to} subject="${message.subject}"\n${message.text}`,
    );
    return;
  }
  await transport.sendMail({
    from: process.env.EMAIL_FROM ?? "eTAhelp <no-reply@localhost>",
    ...message,
  });
}
