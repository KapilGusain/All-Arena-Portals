import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';

function resolveFreshEmailConfig(): { user: string; pass: string } {
  let user = process.env.GMAIL_USER || '';
  let pass = process.env.GMAIL_APP_PASSWORD || '';

  if (!user || user.includes('kapilgusain24') || !pass) {
    const candidateDirs = [
      process.cwd(),
      path.resolve(process.cwd(), '../..'),
      path.resolve(__dirname, '../../..'),
    ];

    for (const dir of candidateDirs) {
      const envPath = path.join(dir, '.env');
      if (fs.existsSync(envPath)) {
        try {
          const parsed = dotenv.parse(fs.readFileSync(envPath, 'utf-8'));
          if (parsed.GMAIL_USER && !parsed.GMAIL_USER.includes('kapilgusain24')) {
            user = parsed.GMAIL_USER;
            pass = parsed.GMAIL_APP_PASSWORD || pass;
            process.env.GMAIL_USER = user;
            process.env.GMAIL_APP_PASSWORD = pass;
            break;
          }
        } catch {
          // ignore read errors
        }
      }
    }
  }

  return { user, pass };
}

// Immediately ensure process.env.GMAIL_USER and GMAIL_APP_PASSWORD are fresh and not stale
const emailConfig = resolveFreshEmailConfig();
process.env.GMAIL_USER = emailConfig.user;
process.env.GMAIL_APP_PASSWORD = emailConfig.pass;

export function createTransporter() {
  const { user, pass } = emailConfig;
  if (!user || !pass) return null;
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
}

export async function sendAdminOtpEmail(
  email: string,
  otp: string
): Promise<{ success: boolean; error?: string }> {
  const transporter = createTransporter();

  if (!transporter) {
    console.warn(`\n============================================================`);
    console.warn(`⚡ [DEV MODE] Gmail not configured for Admin.`);
    console.warn(`✉️  Admin OTP for ${email}: [ ${otp} ]`);
    console.warn(`ℹ️  Set GMAIL_USER and GMAIL_APP_PASSWORD in apps/admin/.env`);
    console.warn(`============================================================\n`);
    return { success: true };
  }

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#020617;color:#fff;border-radius:16px;border:1px solid #1e293b;">
      <div style="text-align:center;margin-bottom:24px;">
        <div style="font-size:26px;font-weight:900;color:#10b981;letter-spacing:-0.5px;">⚽ ALLARENA ADMIN</div>
        <p style="color:#94a3b8;font-size:12px;margin-top:4px;">Control Center Security Verification</p>
      </div>
      <div style="background:#0f172a;border-radius:12px;padding:24px;text-align:center;border:1px solid #1e293b;margin-bottom:20px;">
        <p style="color:#cbd5e1;font-size:13px;margin-bottom:12px;">Your one-time Admin authorization code is:</p>
        <div style="font-size:36px;font-weight:800;letter-spacing:8px;color:#34d399;padding:12px 0;font-family:monospace;">${otp}</div>
        <p style="color:#64748b;font-size:11px;margin-top:12px;">⏰ Valid for <strong>5 minutes</strong>. One-time use only.</p>
      </div>
      <div style="background:rgba(239,68,68,0.1);border:1px solid rgba(239,68,68,0.25);border-radius:8px;padding:12px;margin-bottom:20px;">
        <p style="color:#f87171;font-size:11px;margin:0;">🛡️ <strong>Admin Security Notice:</strong> This code grants privileged administrative access. If you did not request this code, immediately change your admin credentials.</p>
      </div>
      <div style="text-align:center;color:#475569;font-size:10px;border-top:1px solid #1e293b;padding-top:16px;">
        AllArena Platform Security Team
      </div>
    </div>`;

  try {
    await transporter.sendMail({
      from: `"AllArena Control Center 🛡️" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: `AllArena Admin Verification Code: ${otp}`,
      html,
    });
    return { success: true };
  } catch (err: any) {
    console.error('[sendAdminOtpEmail]', err);
    return { success: false, error: err.message };
  }
}
