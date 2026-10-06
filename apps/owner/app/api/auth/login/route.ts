import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { phone, email, name } = body;

    if (!phone?.trim() && !email?.trim()) {
      return NextResponse.json({ error: 'Phone or email is required' }, { status: 400 });
    }

    const trimmedPhone = phone?.trim() || `9900${Math.floor(100000 + Math.random() * 900000)}`;
    const trimmedEmail = email?.trim() || `owner_${trimmedPhone}@turf.com`;
    const trimmedName = name?.trim() || `Owner ${trimmedPhone.slice(-4)}`;

    // Try finding by phone or email
    let owner = await prisma.owner.findFirst({
      where: {
        OR: [
          { phone: trimmedPhone },
          { email: trimmedEmail },
        ],
      },
      include: { turfs: true },
    });

    if (!owner) {
      // Create new Owner
      owner = await prisma.owner.create({
        data: {
          name: trimmedName,
          phone: trimmedPhone,
          email: trimmedEmail,
          status: 'APPROVED',
        },
        include: { turfs: true },
      });
    }

    // Ensure owner has at least one Turf for testing
    let turfs = owner.turfs;
    if (turfs.length === 0) {
      // Check if there's any unassigned turf or create one
      const defaultTurf = await prisma.turf.findFirst({ where: { ownerId: owner.id } });
      if (defaultTurf) {
        turfs = [defaultTurf];
      } else {
        const createdTurf = await prisma.turf.create({
          data: {
            name: `${trimmedName}'s Arena`,
            tagline: 'Premium Sports Turf',
            location: 'Sector 62, Noida',
            city: 'Noida',
            address: 'Plot 12, Main Road',
            pricePerHour: 1500,
            openHour: 6,
            closeHour: 23,
            surface: 'Artificial Turf',
            size: '5-a-side',
            sports: JSON.stringify(['Football', 'Cricket']),
            amenities: JSON.stringify([{ icon: '🅿️', label: 'Parking' }, { icon: '💡', label: 'Floodlights' }]),
            images: JSON.stringify(['https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=800']),
            badge: 'Verified Owner',
            rating: 4.8,
            reviewCount: 12,
            featured: true,
            isActive: true,
            ownerId: owner.id,
          },
        });
        turfs = [createdTurf];
      }
    }

    return NextResponse.json({
      success: true,
      owner: {
        id: owner.id,
        name: owner.name,
        phone: owner.phone,
        email: owner.email,
        status: owner.status,
        turfs: turfs.map((t) => ({ id: t.id, name: t.name })),
      },
    });
  } catch (err) {
    console.error('[POST /api/auth/login (owner)]', err);
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}
