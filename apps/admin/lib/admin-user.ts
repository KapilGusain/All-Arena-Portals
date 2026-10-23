import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';

const INSECURE_DEFAULT_EMAILS = ['admin@turf.com'];
const INSECURE_DEFAULT_PASSWORDS = ['admin123', 'admin', 'password', '12345678'];

/**
 * Ensures at least one admin User exists in the database.
 * In production, refuses to create an admin with missing or insecure default credentials.
 */
export async function ensureAdminUser() {
  const existingAdmin = await prisma.user.findFirst({
    where: { role: 'ADMIN' },
  });

  if (existingAdmin) {
    return existingAdmin;
  }

  const isProduction = process.env.NODE_ENV === 'production';
  const adminEmail = process.env.ADMIN_EMAIL?.trim();
  const adminPassword = process.env.ADMIN_PASSWORD;

  if (isProduction) {
    if (!adminEmail || !adminPassword) {
      throw new Error(
        'FATAL: ADMIN_EMAIL and ADMIN_PASSWORD environment variables are required to bootstrap an admin user in production.'
      );
    }
    if (
      INSECURE_DEFAULT_EMAILS.includes(adminEmail.toLowerCase()) ||
      INSECURE_DEFAULT_PASSWORDS.includes(adminPassword) ||
      adminPassword.length < 10
    ) {
      throw new Error(
        'FATAL: Insecure default admin credentials detected in production. You must configure a secure ADMIN_EMAIL and strong ADMIN_PASSWORD (min 10 chars).'
      );
    }
  }

  const effectiveEmail = (adminEmail || 'admin@turf.com').toLowerCase();
  const effectivePassword = adminPassword || 'admin123';

  if (!isProduction && (!adminEmail || !adminPassword)) {
    console.warn('[SECURITY WARNING] Initializing admin user with dev fallback credentials. Configure ADMIN_EMAIL and ADMIN_PASSWORD.');
  }

  // Check if user with effectiveEmail already exists
  const existingByEmail = await prisma.user.findUnique({
    where: { email: effectiveEmail },
  });

  const passwordHash = await bcrypt.hash(effectivePassword, 10);

  if (existingByEmail) {
    return prisma.user.update({
      where: { id: existingByEmail.id },
      data: {
        role: 'ADMIN',
        passwordHash: existingByEmail.passwordHash || passwordHash,
      },
    });
  }

  // Create brand new admin user
  return prisma.user.create({
    data: {
      name: 'Super Admin',
      email: effectiveEmail,
      phone: '+919999999999',
      passwordHash,
      emailVerified: true,
      role: 'ADMIN',
    },
  });
}
