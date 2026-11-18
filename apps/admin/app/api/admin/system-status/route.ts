import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import nodemailer from 'nodemailer';
import { authenticateAdmin } from '@/lib/auth-guard';

export async function GET(request: NextRequest) {
  const auth = await authenticateAdmin(request);
  if (!auth.success) return auth.response;
  const result: {
    database: { status: 'online' | 'offline'; latencyMs: number; details: string; ok: boolean };
    pool: { status: 'online' | 'warning' | 'offline'; active: number; limit: number; details: string; ok: boolean };
    email: { status: 'verified' | 'unconfigured' | 'error'; user?: string; details: string; ok: boolean };
    realtime: { status: 'online' | 'idle'; port: number; details: string; ok: boolean };
    timestamp: string;
  } = {
    database: { status: 'offline', latencyMs: 0, details: 'Connecting...', ok: false },
    pool: { status: 'offline', active: 0, limit: 10, details: 'Unknown', ok: false },
    email: { status: 'unconfigured', details: 'Not configured', ok: false },
    realtime: { status: 'idle', port: 5000, details: 'Offline', ok: false },
    timestamp: new Date().toISOString(),
  };

  // 1. Live Database Ping & Latency
  try {
    const dbStart = performance.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbLatency = Math.round(performance.now() - dbStart);
    result.database = {
      status: 'online',
      latencyMs: dbLatency,
      details: `TiDB Cloud Serverless (${dbLatency}ms round-trip)`,
      ok: true,
    };
  } catch (err: any) {
    result.database = {
      status: 'offline',
      latencyMs: -1,
      details: `Connection failed: ${err.message || 'Unknown error'}`,
      ok: false,
    };
  }

  // 2. Real Connection Pool & Threads
  try {
    const poolRows = await prisma.$queryRaw<Array<{ Variable_name: string; Value: string }>>`
      SHOW STATUS WHERE Variable_name IN ('Threads_connected', 'Max_used_connections')
    `;
    let threads = 1;
    for (const row of poolRows) {
      if (row.Variable_name === 'Threads_connected') {
        threads = parseInt(row.Value, 10) || 1;
      }
    }

    result.pool = {
      status: threads > 25 ? 'warning' : 'online',
      active: threads,
      limit: 10,
      details: `${threads} active connection${threads !== 1 ? 's' : ''} (pool limit 10)`,
      ok: true,
    };
  } catch {
    // If raw SHOW STATUS fails due to permissions, fallback to healthy based on successful query
    result.pool = {
      status: result.database.ok ? 'online' : 'offline',
      active: result.database.ok ? 1 : 0,
      limit: 10,
      details: result.database.ok ? 'Active (connection limit 10)' : 'Pool inactive',
      ok: result.database.ok,
    };
  }

  // 3. Live Email SMTP Handshake
  const gmailUser = process.env.GMAIL_USER;
  const gmailPass = process.env.GMAIL_APP_PASSWORD;

  if (gmailUser && gmailPass) {
    try {
      const transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: { user: gmailUser, pass: gmailPass },
      });

      // Verify connection with a 2.5s timeout promise
      const verifyPromise = transporter.verify();
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('SMTP timeout')), 2500)
      );

      await Promise.race([verifyPromise, timeoutPromise]);

      result.email = {
        status: 'verified',
        user: gmailUser,
        details: `Gmail SMTP Connected (${gmailUser})`,
        ok: true,
      };
    } catch (smtpErr: any) {
      result.email = {
        status: 'error',
        user: gmailUser,
        details: `SMTP Authentication failed: ${smtpErr.message}`,
        ok: false,
      };
    }
  } else {
    result.email = {
      status: 'unconfigured',
      details: 'GMAIL_USER or GMAIL_APP_PASSWORD not set in environment',
      ok: false,
    };
  }

  // 4. Live Realtime Server (Socket.IO) Check
  const socketApiUrl = process.env.SOCKET_API_URL || 'http://localhost:5000';
  const socketPollUrl = `${socketApiUrl}/socket.io/?EIO=4&transport=polling`;
  try {
    const socketRes = await fetch(socketPollUrl, {
      signal: AbortSignal.timeout(1500),
    });
    // Engine.IO responds with 200 or 400 when active
    if (socketRes.ok || socketRes.status === 400) {
      result.realtime = {
        status: 'online',
        port: 5000,
        details: `Socket.IO Server Online (${socketApiUrl})`,
        ok: true,
      };
    } else {
      result.realtime = {
        status: 'idle',
        port: 5000,
        details: `${socketApiUrl} responded with HTTP ${socketRes.status}`,
        ok: false,
      };
    }
  } catch {
    result.realtime = {
      status: 'idle',
      port: 5000,
      details: `Standby / Service unreachable at ${socketApiUrl}`,
      ok: false,
    };
  }

  return NextResponse.json(result);
}
