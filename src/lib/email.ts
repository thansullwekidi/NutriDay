import dns from "node:dns/promises";
import nodemailer from "nodemailer";
import { Resend } from "resend";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

const DISPOSABLE_DOMAINS = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamail.org",
  "sharklasers.com",
  "10minutemail.com",
  "tempmail.com",
  "temp-mail.org",
  "yopmail.com",
  "yopmail.fr",
  "trashmail.com",
  "throwawaymail.com",
  "getnada.com",
  "maildrop.cc",
  "fakeinbox.com",
  "dispostable.com",
]);

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isEmailProviderConfigured(): boolean {
  const hasGmail = Boolean(
    process.env.GMAIL_SMTP_USER?.trim() && process.env.GMAIL_SMTP_APP_PASSWORD?.trim()
  );
  const hasResend = Boolean(process.env.RESEND_API_KEY?.trim());
  return hasGmail || hasResend;
}

export interface EmailDomainValidation {
  valid: boolean;
  reason?: string;
}

/**
 * Verifies that an email address belongs to a real domain with valid MX records
 * and is not from a known disposable/temporary mailbox service.
 */
export async function validateEmailDomain(email: string): Promise<EmailDomainValidation> {
  const parts = email.toLowerCase().trim().split("@");
  if (parts.length !== 2 || !parts[0] || !parts[1]) {
    return { valid: false, reason: "Format alamat email tidak valid." };
  }

  const domain = parts[1];
  if (DISPOSABLE_DOMAINS.has(domain)) {
    return {
      valid: false,
      reason: "Email sementara (disposable) tidak diizinkan. Gunakan alamat Gmail atau email aktif Anda.",
    };
  }

  // Skip live DNS lookup during unit tests
  if (process.env.NODE_ENV === "test" || process.env.VITEST) {
    return { valid: true };
  }

  try {
    const mxRecords = await Promise.race([
      dns.resolveMx(domain),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("DNS_TIMEOUT")), 3500)
      ),
    ]);
    if (Array.isArray(mxRecords) && mxRecords.length > 0) {
      return { valid: true };
    }
    return {
      valid: false,
      reason: `Domain email @${domain} tidak dapat menerima email. Periksa kembali penulisan email Anda.`,
    };
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOTFOUND" || code === "ENODATA" || code === "NXDOMAIN") {
      return {
        valid: false,
        reason: `Domain email @${domain} tidak ditemukan. Periksa kembali penulisan email Anda.`,
      };
    }
    // Temporary DNS timeout/network error: allow through to SMTP verification stage
    return { valid: true };
  }
}

export interface EmailSendResult {
  sent: boolean;
  provider?: "gmail" | "resend";
  error?: string;
  previewLink?: string;
}

async function dispatchEmail(params: {
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<EmailSendResult> {
  const gmailUser = process.env.GMAIL_SMTP_USER?.trim();
  const gmailPass = process.env.GMAIL_SMTP_APP_PASSWORD?.replace(/\s+/g, "").trim();
  const emailFrom =
    process.env.EMAIL_FROM?.trim() ||
    (gmailUser ? `NutriDay <${gmailUser}>` : "NutriDay <noreply@nutriday.id>");

  if (gmailUser && gmailPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: {
          user: gmailUser,
          pass: gmailPass,
        },
        connectionTimeout: 10_000,
        greetingTimeout: 10_000,
        socketTimeout: 15_000,
      });

      await transporter.sendMail({
        from: emailFrom,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
      });

      return { sent: true, provider: "gmail" };
    } catch (err) {
      console.error("[NutriDay Email] Gmail SMTP error:", err);
      return {
        sent: false,
        provider: "gmail",
        error: "Gagal mengirim email melalui Gmail SMTP.",
      };
    }
  }

  if (process.env.RESEND_API_KEY?.trim()) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY.trim());
      const res = await resend.emails.send({
        from: emailFrom,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
      });
      if (res.error) {
        console.error("[NutriDay Email] Resend API error:", res.error);
        return { sent: false, provider: "resend", error: res.error.message };
      }
      return { sent: true, provider: "resend" };
    } catch (err) {
      console.error("[NutriDay Email] Resend error:", err);
      return { sent: false, provider: "resend", error: "Gagal mengirim email via Resend." };
    }
  }

  return {
    sent: false,
    error: "Layanan pengirim email (Gmail SMTP / Resend) belum dikonfigurasi.",
  };
}

export async function sendVerificationEmail(
  to: string,
  fullName: string,
  rawToken: string
): Promise<EmailSendResult> {
  const verifyUrl = `${APP_URL}/verify-email?token=${encodeURIComponent(rawToken)}`;
  const safeName = escapeHtml(fullName);

  const result = await dispatchEmail({
    to,
    subject: "Verifikasi Email Akun NutriDay Anda",
    text: `Halo ${fullName},\n\nKlik tautan berikut untuk memverifikasi akun NutriDay Anda (berlaku 15 menit):\n${verifyUrl}\n\nJika Anda tidak merasa mendaftar di NutriDay, abaikan email ini.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111827; max-width: 540px; margin: 0 auto; padding: 28px; background: #F8FAF8; border-radius: 16px; border: 1px solid #E2E8F0;">
        <div style="margin-bottom: 18px;">
          <span style="display: inline-block; background: #0F5C43; color: #FFFFFF; padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 700;">NutriDay</span>
        </div>
        <h2 style="margin: 0 0 10px; color: #0F5C43; font-size: 22px;">Verifikasi Email Anda, ${safeName}</h2>
        <p style="line-height: 1.6; color: #475569; font-size: 14px;">
          Terima kasih telah mendaftar di <strong>NutriDay</strong>. Untuk memastikan alamat email ini benar-benar milik Anda, silakan klik tombol di bawah ini. Tautan ini berlaku selama <strong>15 menit</strong>.
        </p>
        <p style="margin: 26px 0;">
          <a href="${verifyUrl}" style="display: inline-block; background: #0F5C43; color: #FFFFFF; padding: 13px 26px; text-decoration: none; border-radius: 12px; font-weight: 600; font-size: 14px;">
            Verifikasi Email Sekarang
          </a>
        </p>
        <p style="font-size: 12px; color: #64748B; word-break: break-all;">
          Atau salin tautan ini ke browser Anda:<br/>
          <a href="${verifyUrl}" style="color: #0F5C43;">${verifyUrl}</a>
        </p>
        <hr style="border: none; border-top: 1px solid #E2E8F0; margin: 22px 0;" />
        <p style="font-size: 11px; color: #94A3B8; margin: 0;">
          Jika Anda tidak merasa mendaftar di NutriDay, abaikan email ini — akun tidak akan diaktifkan tanpa verifikasi.
        </p>
      </div>
    `,
  });

  if (!result.sent) {
    console.info(`[NutriDay Email Dev] Verify link for ${to}: ${verifyUrl}`);
    if (process.env.NODE_ENV !== "production") {
      return { ...result, previewLink: verifyUrl };
    }
  }

  return result;
}

export async function sendPasswordResetEmail(
  to: string,
  fullName: string,
  rawToken: string
): Promise<EmailSendResult> {
  const resetUrl = `${APP_URL}/reset-password?token=${encodeURIComponent(rawToken)}`;
  const safeName = escapeHtml(fullName);

  const result = await dispatchEmail({
    to,
    subject: "Atur Ulang Kata Sandi NutriDay",
    text: `Halo ${fullName},\n\nGunakan tautan sekali pakai berikut untuk mengatur ulang kata sandi NutriDay Anda (berlaku 15 menit):\n${resetUrl}\n\nJika Anda tidak meminta reset kata sandi, abaikan email ini.`,
    html: `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111827; max-width: 540px; margin: 0 auto; padding: 28px; background: #F8FAF8; border-radius: 16px; border: 1px solid #E2E8F0;">
        <div style="margin-bottom: 18px;">
          <span style="display: inline-block; background: #0F5C43; color: #FFFFFF; padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 700;">NutriDay</span>
        </div>
        <h2 style="margin: 0 0 10px; color: #0F5C43; font-size: 22px;">Permintaan Reset Kata Sandi</h2>
        <p style="line-height: 1.6; color: #475569; font-size: 14px;">
          Halo ${safeName}, gunakan tautan sekali pakai di bawah ini untuk membuat kata sandi baru. Tautan berlaku <strong>15 menit</strong> dan akan mengeluarkan semua sesi aktif setelah berhasil.
        </p>
        <p style="margin: 26px 0;">
          <a href="${resetUrl}" style="display: inline-block; background: #C45D3E; color: #FFFFFF; padding: 13px 26px; text-decoration: none; border-radius: 12px; font-weight: 600; font-size: 14px;">
            Atur Ulang Kata Sandi
          </a>
        </p>
        <p style="font-size: 12px; color: #64748B; word-break: break-all;">
          Atau salin tautan ini ke browser Anda:<br/>
          <a href="${resetUrl}" style="color: #C45D3E;">${resetUrl}</a>
        </p>
      </div>
    `,
  });

  if (!result.sent) {
    console.info(`[NutriDay Email Dev] Password reset link for ${to}: ${resetUrl}`);
    if (process.env.NODE_ENV !== "production") {
      return { ...result, previewLink: resetUrl };
    }
  }

  return result;
}
