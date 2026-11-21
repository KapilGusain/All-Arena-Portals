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

function createTransporter() {
  const { user, pass } = emailConfig;
  if (!user || !pass) return null;
  return nodemailer.createTransport({ service: 'gmail', auth: { user, pass } });
}

export async function sendOtpEmail(
  email: string,
  otp: string
): Promise<{ success: boolean; error?: string }> {
  const transporter = createTransporter();

  if (!transporter) {
    console.warn(`\n============================================================`);
    console.warn(`⚡ [DEV MODE] Gmail not configured.`);
    console.warn(`✉️  Owner OTP for ${email}: [ ${otp} ]`);
    console.warn(`ℹ️  Set GMAIL_USER and GMAIL_APP_PASSWORD in .env`);
    console.warn(`============================================================\n`);
    return { success: true };
  }

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#0d0f14;color:#fff;border-radius:16px;border:1px solid rgba(255,255,255,0.1);">
      <div style="text-align:center;margin-bottom:24px;">
        <div style="font-size:28px;font-weight:900;color:#00e676;">🏟️ AllArena Owner Portal</div>
        <p style="color:#9ca3af;font-size:13px;margin-top:4px;">Secure access for venue managers</p>
      </div>
      <div style="background:#161b22;border-radius:12px;padding:24px;text-align:center;border:1px solid #30363d;margin-bottom:20px;">
        <p style="color:#d1d5db;font-size:14px;margin-bottom:12px;">Your one-time verification code:</p>
        <div style="font-size:36px;font-weight:800;letter-spacing:8px;color:#00e676;padding:12px 0;font-family:monospace;">${otp}</div>
        <p style="color:#9ca3af;font-size:12px;margin-top:12px;">⏰ Expires in <strong>5 minutes</strong>.</p>
      </div>
      <div style="background:rgba(255,82,82,0.08);border:1px solid rgba(255,82,82,0.2);border-radius:8px;padding:12px;margin-bottom:20px;">
        <p style="color:#ff5252;font-size:11px;margin:0;line-height:1.5;">🛡️ <strong>Security:</strong> Never share this code. AllArena staff will never ask for it.</p>
      </div>
      <div style="text-align:center;color:#6b7280;font-size:11px;border-top:1px solid #21262d;padding-top:16px;">
        If you did not request this, ignore this email.
      </div>
    </div>`;

  try {
    await transporter.sendMail({
      from: `"AllArena Owner Portal 🏟️" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: `AllArena Owner Portal Verification Code: ${otp}`,
      html,
    });
    return { success: true };
  } catch (err: any) {
    console.error('[sendOtpEmail owner]', err);
    return { success: false, error: err.message };
  }
}
