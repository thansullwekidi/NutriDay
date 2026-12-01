import { Resend } from "resend";

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
const EMAIL_FROM = process.env.EMAIL_FROM || "NutriDay <noreply@nutriday.id>";

export interface EmailSendResult {
  sent: boolean;
  previewLink?: string;
}

export async function sendVerificationEmail(
  to: string,
  fullName: string,
  rawToken: string
): Promise<EmailSendResult> {
  const verifyUrl = `${APP_URL}/verify-email?token=${encodeURIComponent(rawToken)}`;

  if (process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: EMAIL_FROM,
        to,
        subject: "Verifikasi Email Akun NutriDay Anda",
        html: `
          <div style="font-family: Georgia, serif; color: #1C1B18; max-width: 520px; margin: 0 auto; padding: 24px; background: #F7F5F0;">
            <h2 style="color: #1E4D3B;">Selamat datang di NutriDay, ${fullName}</h2>
            <p style="font-family: sans-serif; line-height: 1.6; color: #5E5B52;">
              Klik tombol di bawah ini untuk memverifikasi alamat email Anda. Tautan ini berlaku selama <strong>15 menit</strong>.
            </p>
            <p style="margin: 24px 0;">
              <a href="${verifyUrl}" style="background: #1E4D3B; color: #FFFDF9; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-family: sans-serif; font-weight: 600;">
                Verifikasi Email
              </a>
            </p>
            <p style="font-family: sans-serif; font-size: 12px; color: #7A756B;">
              Jika Anda tidak merasa mendaftar di NutriDay, abaikan email ini.
            </p>
          </div>
        `,
      });
      return { sent: true };
    } catch (err) {
      console.error("[NutriDay Email] Resend verify error:", err);
    }
  }

  console.info(`[NutriDay Email Dev] Verify link for ${to}: ${verifyUrl}`);
  return {
    sent: false,
    previewLink: process.env.NODE_ENV !== "production" ? verifyUrl : undefined,
  };
}

export async function sendPasswordResetEmail(
  to: string,
  fullName: string,
  rawToken: string
): Promise<EmailSendResult> {
  const resetUrl = `${APP_URL}/reset-password?token=${encodeURIComponent(rawToken)}`;

  if (process.env.RESEND_API_KEY) {
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      await resend.emails.send({
        from: EMAIL_FROM,
        to,
        subject: "Atur Ulang Kata Sandi NutriDay",
        html: `
          <div style="font-family: Georgia, serif; color: #1C1B18; max-width: 520px; margin: 0 auto; padding: 24px; background: #F7F5F0;">
            <h2 style="color: #1E4D3B;">Permintaan Reset Kata Sandi</h2>
            <p style="font-family: sans-serif; line-height: 1.6; color: #5E5B52;">
              Halo ${fullName}, gunakan tautan sekali pakai di bawah ini untuk membuat kata sandi baru. Tautan berlaku <strong>15 menit</strong> dan akan mengeluarkan semua sesi aktif setelah berhasil.
            </p>
            <p style="margin: 24px 0;">
              <a href="${resetUrl}" style="background: #C45D3E; color: #FFFDF9; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-family: sans-serif; font-weight: 600;">
                Atur Ulang Kata Sandi
              </a>
            </p>
          </div>
        `,
      });
      return { sent: true };
    } catch (err) {
      console.error("[NutriDay Email] Resend reset error:", err);
    }
  }

  console.info(`[NutriDay Email Dev] Password reset link for ${to}: ${resetUrl}`);
  return {
    sent: false,
    previewLink: process.env.NODE_ENV !== "production" ? resetUrl : undefined,
  };
}
