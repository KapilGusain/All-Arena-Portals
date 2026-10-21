import prisma from '@/lib/prisma';
import bcrypt from 'bcryptjs';

const DEFAULT_ADMIN_EMAIL = process.env.ADMIN_EMAIL || 'admin@turf.com';
const DEFAULT_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

/**
 * Ensures at least one admin User exists in the database.
 * If not, creates the default admin user with role: ADMIN and hashed password.
 */
export async function ensureAdminUser() {
  const existingAdmin = await prisma.user.findFirst({
    where: { role: 'ADMIN' },
  });

  if (existingAdmin) {
    return existingAdmin;
  }

  // Check if user with DEFAULT_ADMIN_EMAIL already exists as USER role
  const existingByEmail = await prisma.user.findUnique({
    where: { email: DEFAULT_ADMIN_EMAIL.toLowerCase() },
  });

  const passwordHash = await bcrypt.hash(DEFAULT_ADMIN_PASSWORD, 10);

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
      email: DEFAULT_ADMIN_EMAIL.toLowerCase(),
      phone: '+919999999999',
      passwordHash,
      emailVerified: true,
      role: 'ADMIN',
    },
  });
}
