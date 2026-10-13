import nodemailer from 'nodemailer';

/**
 * Creates a reusable Nodemailer transporter using Gmail + App Password.
 * All credentials come from environment variables (never hardcoded).
 */
function createTransporter() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD;

  if (!user || !pass) {
    return null;
  }

  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user, pass },
  });
}

export async function sendOtpEmail(
  email: string,
  otp: string
): Promise<{ success: boolean; error?: string }> {
  const transporter = createTransporter();

  // Dev / unconfigured fallback — prints OTP to server console
  if (!transporter) {
    console.warn(`\n============================================================`);
    console.warn(`⚡ [DEV MODE] Gmail not configured.`);
    console.warn(`✉️  OTP for ${email}: [ ${otp} ]`);
    console.warn(`ℹ️  Set GMAIL_USER and GMAIL_APP_PASSWORD in .env to send real emails.`);
    console.warn(`============================================================\n`);
    return { success: true };
  }

  const fromAddress = `"TURF ⚽" <${process.env.GMAIL_USER}>`;

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background-color: #0d0f14; color: #ffffff; border-radius: 16px; border: 1px solid rgba(255,255,255,0.1);">
      <div style="text-align: center; margin-bottom: 24px;">
        <div style="font-size: 28px; font-weight: 900; color: #00e676; letter-spacing: -0.5px;">⚽ TURF</div>
        <p style="color: #9ca3af; font-size: 13px; margin-top: 4px;">Player Authentication &amp; Ground Booking</p>
      </div>

      <div style="background-color: #161b22; border-radius: 12px; padding: 24px; text-align: center; border: 1px solid #30363d; margin-bottom: 20px;">
        <p style="color: #d1d5db; font-size: 14px; margin-bottom: 12px;">Your one-time verification code is:</p>
        <div style="font-size: 36px; font-weight: 800; letter-spacing: 8px; color: #00e676; padding: 12px 0; font-family: monospace;">
          ${otp}
        </div>
        <p style="color: #9ca3af; font-size: 12px; margin-top: 12px;">⏰ This code expires in <strong>5 minutes</strong>.</p>
      </div>

      <div style="background-color: rgba(255, 82, 82, 0.08); border: 1px solid rgba(255, 82, 82, 0.2); border-radius: 8px; padding: 12px; margin-bottom: 20px;">
        <p style="color: #ff5252; font-size: 11px; margin: 0; line-height: 1.5;">
          🛡️ <strong>Security Tip:</strong> Never share this code with anyone. TURF staff will never ask for your verification code.
        </p>
      </div>

      <div style="text-align: center; color: #6b7280; font-size: 11px; border-top: 1px solid #21262d; padding-top: 16px;">
        If you did not request this verification code, you can safely ignore this email.
      </div>
    </div>
  `;

  try {
    await transporter.sendMail({
      from: fromAddress,
      to: email,
      subject: `Your TURF Verification Code: ${otp}`,
      html: htmlBody,
    });

    return { success: true };
  } catch (err: any) {
    console.error('[sendOtpEmail exception]', err);
    return { success: false, error: err.message || 'Failed to dispatch email' };
  }
}
