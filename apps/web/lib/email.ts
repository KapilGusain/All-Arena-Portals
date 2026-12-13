import nodemailer from 'nodemailer';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { SITE_CONTACT } from '@/lib/site-config';

function resolveFreshEmailConfig(): { user: string; pass: string } {
  let user = process.env.GMAIL_USER || '';
  let pass = process.env.GMAIL_APP_PASSWORD || '';

  // If user is empty or stale kapilgusain24 address, read authentic .env file directly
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

// ─────────────────────────────────────────────────────────────────────────────
// OTP Email
// ─────────────────────────────────────────────────────────────────────────────

export async function sendOtpEmail(
  email: string,
  otp: string
): Promise<{ success: boolean; error?: string }> {
  const transporter = createTransporter();

  if (!transporter) {
    console.warn(`\n============================================================`);
    console.warn(`⚡ [DEV MODE] Gmail not configured.`);
    console.warn(`✉️  OTP for ${email}: [ ${otp} ]`);
    console.warn(`ℹ️  Set GMAIL_USER and GMAIL_APP_PASSWORD in .env`);
    console.warn(`============================================================\n`);
    return { success: true };
  }

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;background:#120B0E;color:#fff;border-radius:16px;border:1px solid rgba(255,255,255,0.1);">
      <div style="text-align:center;margin-bottom:24px;">
        <div style="font-size:28px;font-weight:900;color:#FF5A5F;">⚽ AllArena</div>
        <p style="color:#9ca3af;font-size:13px;margin-top:4px;">Player Authentication &amp; Ground Booking</p>
      </div>
      <div style="background:#21141A;border-radius:12px;padding:24px;text-align:center;border:1px solid #30363d;margin-bottom:20px;">
        <p style="color:#d1d5db;font-size:14px;margin-bottom:12px;">Your one-time verification code:</p>
        <div style="font-size:36px;font-weight:800;letter-spacing:8px;color:#FF5A5F;padding:12px 0;font-family:monospace;">${otp}</div>
        <p style="color:#9ca3af;font-size:12px;margin-top:12px;">⏰ Expires in <strong>5 minutes</strong>.</p>
      </div>
      <div style="background:rgba(255,82,82,0.08);border:1px solid rgba(255,82,82,0.2);border-radius:8px;padding:12px;margin-bottom:20px;">
        <p style="color:#ff5252;font-size:11px;margin:0;">🛡️ <strong>Security Tip:</strong> Never share this code. AllArena staff will never ask for it.</p>
      </div>
      <div style="text-align:center;color:#6b7280;font-size:11px;border-top:1px solid #21262d;padding-top:16px;">
        If you did not request this, you can safely ignore this email.
      </div>
    </div>`;

  try {
    await transporter.sendMail({
      from: `"AllArena ⚽" <${process.env.GMAIL_USER}>`,
      to: email,
      subject: `Your AllArena Verification Code: ${otp}`,
      html,
    });
    return { success: true };
  } catch (err: any) {
    console.error('[sendOtpEmail]', err);
    return { success: false, error: err.message };
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Booking Confirmation Email
// ─────────────────────────────────────────────────────────────────────────────

export interface BookingEmailData {
  bookingRef: string;
  turfName: string;
  turfLocation: string;
  turfCity: string;
  date: string;
  courtNumber?: number;
  courtCount?: number;
  slots: number[];          // e.g. [18, 19, 20]
  totalAmount: number;
  paidOnline?: number;
  dueAtVenue?: number;
  userName: string;
  userPhone: string;
  userEmail?: string | null;
  ownerName: string;
  ownerEmail?: string | null;
}

function formatHour(h: number): string {
  const period = h >= 12 ? 'PM' : 'AM';
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display}:00 ${period}`;
}

function buildBookingHtml(data: BookingEmailData, recipient: 'user' | 'owner'): string {
  const slotsSorted = [...data.slots].sort((a, b) => a - b);
  const startTime = formatHour(slotsSorted[0]);
  const endTime = formatHour(slotsSorted[slotsSorted.length - 1] + 1);
  const duration = slotsSorted.length;
  const formattedDate = new Date(data.date + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
  });

  const title = recipient === 'user'
    ? `Your booking is confirmed! 🎉`
    : `New booking received for ${data.turfName}`;

  return `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:0;background:#120B0E;color:#fff;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.1);">

    <!-- Header -->
    <div style="background:linear-gradient(135deg,#FF5A5F,#00b0ff);padding:28px 32px;text-align:center;">
      <div style="font-size:32px;font-weight:900;color:#000;letter-spacing:-1px;">⚽ AllArena</div>
      <div style="font-size:13px;color:rgba(0,0,0,0.7);margin-top:4px;font-weight:600;text-transform:uppercase;letter-spacing:1px;">Booking Confirmation</div>
    </div>

    <!-- Body -->
    <div style="padding:28px 32px;">
      <h2 style="color:#fff;font-size:18px;font-weight:800;margin:0 0 6px;">${title}</h2>
      <p style="color:#9ca3af;font-size:13px;margin:0 0 24px;">
        ${recipient === 'user'
          ? `Hi ${data.userName}, your slot is locked in. See you on the turf!`
          : `Hi ${data.ownerName}, a new booking has been placed at your venue.`}
      </p>

      <!-- Booking Ref -->
      <div style="background:#21141A;border:1px solid #30363d;border-radius:12px;padding:16px 20px;text-align:center;margin-bottom:20px;">
        <div style="color:#9ca3af;font-size:11px;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">Booking Reference</div>
        <div style="color:#FF5A5F;font-size:28px;font-weight:900;font-family:monospace;letter-spacing:4px;">${data.bookingRef}</div>
      </div>

      <!-- Details Grid -->
      <div style="background:#21141A;border:1px solid #30363d;border-radius:12px;overflow:hidden;margin-bottom:20px;">
        ${[
          { icon: '🏟️', label: 'Venue', value: data.turfName },
          ...((data.courtCount ?? 1) > 1 ? [{ icon: '🏸', label: 'Court', value: `Court ${data.courtNumber ?? 1}` }] : []),
          { icon: '📍', label: 'Location', value: `${data.turfLocation}, ${data.turfCity}` },
          { icon: '📅', label: 'Date', value: formattedDate },
          { icon: '⏰', label: 'Time', value: `${startTime} – ${endTime} (${duration} hour${duration > 1 ? 's' : ''})` },
          { icon: '👤', label: 'Player', value: `${data.userName} · +91 ${data.userPhone}` },
          { icon: '💰', label: 'Total Amount', value: `₹${data.totalAmount.toLocaleString('en-IN')}` },
          ...(data.paidOnline !== undefined && data.paidOnline > 0 ? [
            { icon: '✅', label: 'Paid Online (Booking Fee)', value: `₹${data.paidOnline.toLocaleString('en-IN')}` },
            { icon: '🏟️', label: 'Due at Venue (To Owner)', value: `₹${(data.dueAtVenue ?? (data.totalAmount - data.paidOnline)).toLocaleString('en-IN')}` },
          ] : []),
        ].map(({ icon, label, value }, i) => `
          <div style="display:flex;align-items:center;gap:14px;padding:14px 20px;${i > 0 ? 'border-top:1px solid rgba(255,255,255,0.06);' : ''}">
            <span style="font-size:18px;width:24px;text-align:center;flex-shrink:0;">${icon}</span>
            <div style="flex:1;min-width:0;">
              <div style="color:#6b7280;font-size:10px;text-transform:uppercase;letter-spacing:1px;margin-bottom:2px;">${label}</div>
              <div style="color:#fff;font-size:13px;font-weight:600;">${value}</div>
            </div>
          </div>
        `).join('')}
      </div>

      <!-- Note -->
      <div style="background:rgba(255,90,95,0.08);border:1px solid rgba(255,90,95,0.2);border-radius:8px;padding:14px 16px;margin-bottom:20px;">
        <p style="color:#FF5A5F;font-size:12px;margin:0;line-height:1.5;">
          ✅ <strong>Instant Confirmation:</strong> No approval needed — your slot is guaranteed. Show your booking reference at the venue.
        </p>
      </div>
    </div>

    <!-- Footer -->
    <div style="background:#21141A;border-top:1px solid #21262d;padding:16px 32px;text-align:center;">
      <p style="color:#6b7280;font-size:11px;margin:0;">TURF · Your Sports Ground Booking Platform</p>
      <p style="color:#374151;font-size:10px;margin:6px 0 0;">If you did not make this booking, please contact support.</p>
    </div>
  </div>`;
}

export async function sendBookingConfirmationEmail(
  data: BookingEmailData
): Promise<void> {
  const transporter = createTransporter();

  if (!transporter) {
    console.warn(`[sendBookingConfirmationEmail] Gmail not configured — skipping email. Booking: ${data.bookingRef}`);
    return;
  }

  const courtSuffix = (data.courtCount ?? 1) > 1 ? ` · Court ${data.courtNumber ?? 1}` : '';
  const subjectUser = `✅ Booking Confirmed — ${data.bookingRef} | ${data.turfName}${courtSuffix}`;
  const subjectOwner = `📋 New Booking — ${data.bookingRef} at ${data.turfName}${courtSuffix}`;

  const emailJobs: Promise<any>[] = [];

  // Email to user
  if (data.userEmail) {
    emailJobs.push(
      transporter.sendMail({
        from: `"AllArena ⚽" <${process.env.GMAIL_USER}>`,
        to: data.userEmail,
        subject: subjectUser,
        html: buildBookingHtml(data, 'user'),
      }).catch((err) => console.warn('[BookingEmail:user]', err))
    );
  }

  // Email to owner
  if (data.ownerEmail) {
    emailJobs.push(
      transporter.sendMail({
        from: `"AllArena 🏟️" <${process.env.GMAIL_USER}>`,
        to: data.ownerEmail,
        subject: subjectOwner,
        html: buildBookingHtml(data, 'owner'),
      }).catch((err) => console.warn('[BookingEmail:owner]', err))
    );
  }

  await Promise.all(emailJobs);
}

// ─────────────────────────────────────────────────────────────────────────────
// Booking Cancellation Email
// ─────────────────────────────────────────────────────────────────────────────

export interface BookingCancellationEmailData {
  bookingRef: string;
  turfName: string;
  turfLocation: string;
  turfCity: string;
  date: string;
  slots: number[];
  totalAmount: number;
  paidOnline?: number;
  userName: string;
  userPhone: string;
  userEmail?: string | null;
  cancelledAt?: Date;
  supportEmail?: string;
}

function buildCancellationHtml(data: BookingCancellationEmailData): string {
  const slotsSorted = [...data.slots].sort((a, b) => a - b);
  const startTime = formatHour(slotsSorted[0]);
  const endTime = formatHour(slotsSorted[slotsSorted.length - 1] + 1);
  const duration = slotsSorted.length;
  const formattedDate = new Date(data.date + 'T00:00:00').toLocaleDateString('en-IN', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const cancelledAtFormatted = (data.cancelledAt ?? new Date()).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
  const supportEmail = data.supportEmail || SITE_CONTACT.email;

  return `
  <div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:0;background:#120B0E;color:#fff;border-radius:16px;overflow:hidden;border:1px solid rgba(255,255,255,0.1);">

    <!-- Header -->
    <div style="background:linear-gradient(135deg,#E5484D,#FF5A5F);padding:28px 32px;text-align:center;">
      <div style="font-size:32px;font-weight:900;color:#fff;letter-spacing:-1px;">⚽ AllArena</div>
      <div style="font-size:13px;color:rgba(255,255,255,0.85);margin-top:4px;font-weight:600;text-transform:uppercase;letter-spacing:1px;">Booking Cancelled</div>
    </div>

    <!-- Body -->
    <div style="padding:28px 32px;">
      <h2 style="color:#fff;font-size:18px;font-weight:800;margin:0 0 6px;">Your booking has been cancelled</h2>
      <p style="color:#9ca3af;font-size:13px;margin:0 0 24px;">
        Hi ${data.userName}, your reservation at ${data.turfName} has been cancelled and the slots have been released.
      </p>

      <!-- Booking Ref -->
      <div style="background:#21141A;border:1px solid #30363d;border-radius:12px;padding:16px 20px;text-align:center;margin-bottom:20px;">
        <div style="color:#9ca3af;font-size:11px;text-transform:uppercase;letter-spacing:1px;margin-bottom:6px;">Cancelled Booking Reference</div>
        <div style="color:#E5484D;font-size:28px;font-weight:900;font-family:monospace;letter-spacing:4px;">${data.bookingRef}</div>
      </div>

      <!-- Details Grid -->
      <div style="background:#21141A;border:1px solid #30363d;border-radius:12px;overflow:hidden;margin-bottom:20px;">
        ${[
          { icon: '🏟️', label: 'Venue', value: data.turfName },
          { icon: '📍', label: 'Location', value: `${data.turfLocation}${data.turfCity ? `, ${data.turfCity}` : ''}` },
          { icon: '📅', label: 'Date', value: formattedDate },
          { icon: '⏰', label: 'Time', value: `${startTime} – ${endTime} (${duration} hour${duration > 1 ? 's' : ''})` },
          { icon: '👤', label: 'Player', value: `${data.userName} · +91 ${data.userPhone}` },
          { icon: '💰', label: 'Booking Amount', value: `₹${data.totalAmount.toLocaleString('en-IN')}` },
          ...(data.paidOnline !== undefined && data.paidOnline > 0
            ? [{ icon: '💳', label: 'Paid Online', value: `₹${data.paidOnline.toLocaleString('en-IN')}` }]
            : []),
          { icon: '🕒', label: 'Cancelled On', value: cancelledAtFormatted },
        ]
          .map(
            ({ icon, label, value }, i) => `
          <div style="display:flex;align-items:center;gap:14px;padding:14px 20px;${i > 0 ? 'border-top:1px solid rgba(255,255,255,0.06);' : ''}">
            <span style="font-size:18px;width:24px;text-align:center;flex-shrink:0;">${icon}</span>
            <div style="flex:1;min-width:0;">
              <div style="color:#6b7280;font-size:10px;text-transform:uppercase;letter-spacing:1px;margin-bottom:2px;">${label}</div>
              <div style="color:#fff;font-size:13px;font-weight:600;">${value}</div>
            </div>
          </div>
        `
          )
          .join('')}
      </div>

      <!-- Support Box -->
      <div style="background:rgba(255,90,95,0.08);border:1px solid rgba(255,90,95,0.25);border-radius:10px;padding:14px 16px;margin-bottom:8px;">
        <p style="color:#f3f4f6;font-size:12px;margin:0 0 6px;font-weight:700;">Need help or have a refund question?</p>
        <p style="color:#d1d5db;font-size:12px;margin:0;line-height:1.6;">
          Contact our support team at
          <a href="mailto:${supportEmail}" style="color:#FF5A5F;font-weight:700;text-decoration:underline;">${supportEmail}</a>
          with your booking reference <strong>${data.bookingRef}</strong>.
        </p>
      </div>
    </div>

    <!-- Footer -->
    <div style="background:#21141A;border-top:1px solid #21262d;padding:16px 32px;text-align:center;">
      <p style="color:#6b7280;font-size:11px;margin:0;">${SITE_CONTACT.brandName} · Support: <a href="mailto:${supportEmail}" style="color:#9ca3af;text-decoration:none;">${supportEmail}</a></p>
      <p style="color:#4b5563;font-size:10px;margin:6px 0 0;">If you did not request this cancellation, please reach out to ${supportEmail} immediately.</p>
    </div>
  </div>`;
}

export async function sendBookingCancellationEmail(
  data: BookingCancellationEmailData
): Promise<void> {
  const transporter = createTransporter();

  if (!transporter) {
    console.warn(`[sendBookingCancellationEmail] Gmail not configured — skipping email. Booking: ${data.bookingRef}`);
    return;
  }

  if (!data.userEmail) {
    console.warn(`[sendBookingCancellationEmail] No user email on file — skipping email. Booking: ${data.bookingRef}`);
    return;
  }

  const subject = `❌ Booking Cancelled — ${data.bookingRef} | ${data.turfName}`;

  try {
    await transporter.sendMail({
      from: `"AllArena ⚽" <${process.env.GMAIL_USER}>`,
      to: data.userEmail,
      replyTo: data.supportEmail || SITE_CONTACT.email,
      subject,
      html: buildCancellationHtml(data),
    });
  } catch (err) {
    console.warn('[BookingCancellationEmail:user]', err);
  }
}
