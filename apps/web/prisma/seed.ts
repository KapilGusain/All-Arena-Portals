import dotenv from "dotenv";
import path from "path";

dotenv.config();
dotenv.config({ path: path.resolve(__dirname, "../../../.env") });
dotenv.config({ path: path.resolve(process.cwd(), ".env") });

import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

function slugify(text: string): string {
  if (!text) return '';
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w\-]+/g, '')
    .replace(/\-\-+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '');
}

const OWNERS = [
  {
    id: "owner-01",
    name: "Green Arena Sports",
    phone: "9876500001",
    email: "greenarena@example.com",
    status: "APPROVED" as const,
  },
  {
    id: "owner-02",
    name: "SportZone Management",
    phone: "9876500002",
    email: "sportzone@example.com",
    status: "APPROVED" as const,
  },
  {
    id: "owner-03",
    name: "Metro Sports Group",
    phone: "9876500003",
    email: "metrosports@example.com",
    status: "APPROVED" as const,
  },
  {
    id: "owner-04",
    name: "Elite Turf Management",
    phone: "9876500004",
    email: "eliteturf@example.com",
    status: "APPROVED" as const,
  }
];

const TURFS = [
  {
    id: 'turf-01',
    name: 'Green Arena',
    tagline: 'Professional quality, neighbourhood price',
    location: 'Sector 18, Noida',
    city: 'Noida',
    mapUrl: 'https://maps.google.com/?q=Sector+18+Noida',
    rating: 4.8,
    reviewCount: 312,
    pricePerHour: 1200,
    surface: 'Artificial Turf',
    size: '5-a-side',
    dimensions: '40m × 25m',
    capacity: '10 Players',
    images: JSON.stringify([
      'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=800&q=80',
      'https://images.unsplash.com/photo-1518604666860-9ed391f76460?w=800&q=80',
      'https://images.unsplash.com/photo-1540747913346-19212a729e97?w=800&q=80',
    ]),
    amenities: JSON.stringify([
      { icon: '💡', label: 'Floodlights' },
      { icon: '🚿', label: 'Changing Room' },
      { icon: '🅿️', label: 'Parking' },
      { icon: '🥤', label: 'Refreshments' },
      { icon: '📹', label: 'CCTV' },
    ]),
    sports: JSON.stringify(['Football', 'Cricket']),
    openHour: 6,
    closeHour: 23,
    description: "Green Arena features a premium FIFA-standard artificial turf with state-of-the-art floodlights for night games. Located in the heart of Sector 18, it's easily accessible by metro.",
    featured: true,
    badge: '🔥 Most Booked',
    isActive: true,
    approvalStatus: 'APPROVED' as const,
    ownerId: 'owner-01',
  },
  {
    id: 'turf-02',
    name: 'SportZone Elite',
    tagline: 'Where champions train',
    location: 'DLF Phase 2, Gurgaon',
    city: 'Gurgaon',
    mapUrl: 'https://maps.google.com/?q=DLF+Phase+2+Gurgaon',
    rating: 4.6,
    reviewCount: 198,
    pricePerHour: 1800,
    surface: 'Hybrid',
    size: '7-a-side',
    dimensions: '60m × 40m',
    capacity: '14 Players',
    images: JSON.stringify([
      'https://images.unsplash.com/photo-1489944440615-453fc2b6a9a9?w=800&q=80',
      'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=800&q=80',
      'https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?w=800&q=80',
    ]),
    amenities: JSON.stringify([
      { icon: '💡', label: 'Floodlights' },
      { icon: '🚿', label: 'Changing Room' },
      { icon: '🅿️', label: 'Parking' },
      { icon: '👟', label: 'Equipment Rental' },
      { icon: '🏥', label: 'First Aid' },
    ]),
    sports: JSON.stringify(['Football', 'Hockey']),
    openHour: 5,
    closeHour: 23,
    description: "SportZone Elite is a premium facility offering world-class playing surfaces with a hybrid grass system. Perfect for clubs and serious players looking for professional-grade pitches.",
    featured: true,
    badge: '⭐ Top Rated',
    ownerId: 'owner-02',
  },
  {
    id: 'turf-03',
    name: 'Kick Off Ground',
    tagline: 'Your local football paradise',
    location: 'Lajpat Nagar, Delhi',
    city: 'Delhi',
    mapUrl: 'https://maps.google.com/?q=Lajpat+Nagar+Delhi',
    rating: 4.4,
    reviewCount: 256,
    pricePerHour: 900,
    surface: 'Artificial Turf',
    size: '5-a-side',
    dimensions: '38m × 22m',
    capacity: '10 Players',
    images: JSON.stringify([
      'https://images.unsplash.com/photo-1551958219-acbc608c6377?w=800&q=80',
      'https://images.unsplash.com/photo-1560272564-c83b66b1ad12?w=800&q=80',
      'https://images.unsplash.com/photo-1575361204480-aadea25e6e68?w=800&q=80',
    ]),
    amenities: JSON.stringify([
      { icon: '💡', label: 'Floodlights' },
      { icon: '🚿', label: 'Changing Room' },
      { icon: '🅿️', label: 'Parking' },
      { icon: '📶', label: 'Free WiFi' },
    ]),
    sports: JSON.stringify(['Football']),
    openHour: 6,
    closeHour: 22,
    description: "Kick Off Ground is the go-to spot for football lovers in South Delhi.",
    featured: false,
    ownerId: 'owner-03',
  },
  {
    id: 'turf-04',
    name: 'PlayPro Arena',
    tagline: 'Professional turf, casual vibes',
    location: 'Koramangala, Bangalore',
    city: 'Bangalore',
    mapUrl: 'https://maps.google.com/?q=Koramangala+Bangalore',
    rating: 4.7,
    reviewCount: 427,
    pricePerHour: 1500,
    surface: 'Artificial Turf',
    size: '7-a-side',
    dimensions: '55m × 35m',
    capacity: '14 Players',
    images: JSON.stringify([
      'https://images.unsplash.com/photo-1546481072-6b0bc0e0d7e5?w=800&q=80',
      'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&q=80',
      'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=800&q=80',
    ]),
    amenities: JSON.stringify([
      { icon: '💡', label: 'Floodlights' },
      { icon: '🚿', label: 'Changing Room' },
      { icon: '🅿️', label: 'Parking' },
      { icon: '🥤', label: 'Refreshments' },
      { icon: '📶', label: 'Free WiFi' },
      { icon: '📹', label: 'CCTV' },
    ]),
    sports: JSON.stringify(['Football', 'Cricket', 'Volleyball']),
    openHour: 6,
    closeHour: 23,
    description: "PlayPro Arena is Bangalore's most loved sports venue with multiple turf pitches.",
    featured: true,
    badge: '🆕 New Facility',
    ownerId: 'owner-04',
  },
  {
    id: 'turf-05',
    name: 'The Pitch Hub',
    tagline: 'Small pitch, big dreams',
    location: 'Andheri West, Mumbai',
    city: 'Mumbai',
    mapUrl: 'https://maps.google.com/?q=Andheri+West+Mumbai',
    rating: 4.3,
    reviewCount: 189,
    pricePerHour: 2000,
    surface: 'Synthetic',
    size: '5-a-side',
    dimensions: '42m × 26m',
    capacity: '10 Players',
    images: JSON.stringify([
      'https://images.unsplash.com/photo-1606925797300-0b35e9d1794e?w=800&q=80',
      'https://images.unsplash.com/photo-1530118622689-9d49aa4e35f3?w=800&q=80',
      'https://images.unsplash.com/photo-1551958219-acbc608c6377?w=800&q=80',
    ]),
    amenities: JSON.stringify([
      { icon: '💡', label: 'Floodlights' },
      { icon: '🚿', label: 'Changing Room' },
      { icon: '🥤', label: 'Refreshments' },
      { icon: '🏥', label: 'First Aid' },
    ]),
    sports: JSON.stringify(['Football', 'Futsal']),
    openHour: 7,
    closeHour: 23,
    description: "The Pitch Hub is Mumbai's premium futsal destination.",
    featured: false,
    ownerId: 'owner-01',
  },
  {
    id: 'turf-06',
    name: 'Champions Field',
    tagline: 'Train like a champion',
    location: 'Banjara Hills, Hyderabad',
    city: 'Hyderabad',
    mapUrl: 'https://maps.google.com/?q=Banjara+Hills+Hyderabad',
    rating: 4.9,
    reviewCount: 534,
    pricePerHour: 1100,
    surface: 'Natural Grass',
    size: '11-a-side',
    dimensions: '100m × 65m',
    capacity: '22 Players',
    images: JSON.stringify([
      'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=800&q=80',
      'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=800&q=80',
      'https://images.unsplash.com/photo-1518604666860-9ed391f76460?w=800&q=80',
    ]),
    amenities: JSON.stringify([
      { icon: '💡', label: 'Floodlights' },
      { icon: '🚿', label: 'Changing Room' },
      { icon: '🅿️', label: 'Parking' },
      { icon: '🥤', label: 'Refreshments' },
      { icon: '👟', label: 'Equipment Rental' },
      { icon: '📹', label: 'CCTV' },
      { icon: '🏥', label: 'First Aid' },
    ]),
    sports: JSON.stringify(['Football', 'Cricket', 'Rugby']),
    openHour: 5,
    closeHour: 22,
    description: "Champions Field is a full-size natural grass pitch — a rare gem in the city.",
    featured: true,
    badge: '🏆 Premium',
    ownerId: 'owner-02',
  },
  {
    id: 'turf-07',
    name: 'Urban Kick',
    tagline: 'Street football elevated',
    location: 'Salt Lake, Kolkata',
    city: 'Kolkata',
    mapUrl: 'https://maps.google.com/?q=Salt+Lake+Kolkata',
    rating: 4.2,
    reviewCount: 143,
    pricePerHour: 700,
    surface: 'Artificial Turf',
    size: '5-a-side',
    dimensions: '36m × 20m',
    capacity: '10 Players',
    images: JSON.stringify([
      'https://images.unsplash.com/photo-1543351611-58f69d7c1781?w=800&q=80',
      'https://images.unsplash.com/photo-1489944440615-453fc2b6a9a9?w=800&q=80',
      'https://images.unsplash.com/photo-1560272564-c83b66b1ad12?w=800&q=80',
    ]),
    amenities: JSON.stringify([
      { icon: '💡', label: 'Floodlights' },
      { icon: '🅿️', label: 'Parking' },
      { icon: '📶', label: 'Free WiFi' },
    ]),
    sports: JSON.stringify(['Football']),
    openHour: 6,
    closeHour: 22,
    description: "Urban Kick brings affordable, fun football to the streets of Kolkata.",
    featured: false,
    ownerId: 'owner-03',
  },
  {
    id: 'turf-08',
    name: 'Premier Grounds',
    tagline: 'Where legends play',
    location: 'Aundh, Pune',
    city: 'Pune',
    mapUrl: 'https://maps.google.com/?q=Aundh+Pune',
    rating: 4.5,
    reviewCount: 311,
    pricePerHour: 1300,
    surface: 'Artificial Turf',
    size: '7-a-side',
    dimensions: '58m × 38m',
    capacity: '14 Players',
    images: JSON.stringify([
      'https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?w=800&q=80',
      'https://images.unsplash.com/photo-1575361204480-aadea25e6e68?w=800&q=80',
      'https://images.unsplash.com/photo-1551958219-acbc608c6377?w=800&q=80',
    ]),
    amenities: JSON.stringify([
      { icon: '💡', label: 'Floodlights' },
      { icon: '🚿', label: 'Changing Room' },
      { icon: '🅿️', label: 'Parking' },
      { icon: '🥤', label: 'Refreshments' },
      { icon: '📹', label: 'CCTV' },
    ]),
    sports: JSON.stringify(['Football', 'Hockey', 'Cricket']),
    openHour: 6,
    closeHour: 23,
    description: "Premier Grounds is Pune's most versatile sports facility.",
    featured: false,
    ownerId: 'owner-04',
  },
  {
    id: 'turf-09',
    name: 'Night Owl Turf',
    tagline: 'Late night games, all night long',
    location: 'Indiranagar, Bangalore',
    city: 'Bangalore',
    mapUrl: 'https://maps.google.com/?q=Indiranagar+Bangalore',
    rating: 4.6,
    reviewCount: 267,
    pricePerHour: 1600,
    surface: 'Artificial Turf',
    size: '5-a-side',
    dimensions: '40m × 24m',
    capacity: '10 Players',
    images: JSON.stringify([
      'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&q=80',
      'https://images.unsplash.com/photo-1546481072-6b0bc0e0d7e5?w=800&q=80',
      'https://images.unsplash.com/photo-1535131749006-b7f58c99034b?w=800&q=80',
    ]),
    amenities: JSON.stringify([
      { icon: '💡', label: 'Floodlights' },
      { icon: '🚿', label: 'Changing Room' },
      { icon: '🥤', label: 'Refreshments' },
      { icon: '📶', label: 'Free WiFi' },
      { icon: '📹', label: 'CCTV' },
    ]),
    sports: JSON.stringify(['Football', 'Futsal']),
    openHour: 12,
    closeHour: 3,
    description: "Night Owl Turf is Bangalore's only 3 AM turf.",
    featured: false,
    badge: '🌙 Open Late',
    ownerId: 'owner-01',
  },
  {
    id: 'turf-10',
    name: 'GoalZone Plus',
    tagline: "More than a game, it's a lifestyle",
    location: 'Powai, Mumbai',
    city: 'Mumbai',
    mapUrl: 'https://maps.google.com/?q=Powai+Mumbai',
    rating: 4.7,
    reviewCount: 389,
    pricePerHour: 1700,
    surface: 'Hybrid',
    size: '7-a-side',
    dimensions: '56m × 36m',
    capacity: '14 Players',
    images: JSON.stringify([
      'https://images.unsplash.com/photo-1530118622689-9d49aa4e35f3?w=800&q=80',
      'https://images.unsplash.com/photo-1606925797300-0b35e9d1794e?w=800&q=80',
      'https://images.unsplash.com/photo-1543351611-58f69d7c1781?w=800&q=80',
    ]),
    amenities: JSON.stringify([
      { icon: '💡', label: 'Floodlights' },
      { icon: '🚿', label: 'Changing Room' },
      { icon: '🅿️', label: 'Parking' },
      { icon: '🥤', label: 'Refreshments' },
      { icon: '👟', label: 'Equipment Rental' },
      { icon: '📶', label: 'Free WiFi' },
      { icon: '📹', label: 'CCTV' },
    ]),
    sports: JSON.stringify(['Football', 'Cricket', 'Badminton']),
    openHour: 6,
    closeHour: 23,
    description: "GoalZone Plus is the crown jewel of Powai's sports scene.",
    featured: true,
    ownerId: 'owner-02',
  },
  {
    id: 'turf-11',
    name: 'Turf Republic',
    tagline: 'Everyone plays here',
    location: 'Whitefield, Bangalore',
    city: 'Bangalore',
    mapUrl: 'https://maps.google.com/?q=Whitefield+Bangalore',
    rating: 4.4,
    reviewCount: 201,
    pricePerHour: 1000,
    surface: 'Artificial Turf',
    size: '5-a-side',
    dimensions: '38m × 23m',
    capacity: '10 Players',
    images: JSON.stringify([
      'https://images.unsplash.com/photo-1518604666860-9ed391f76460?w=800&q=80',
      'https://images.unsplash.com/photo-1529900748604-07564a03e7a6?w=800&q=80',
      'https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=800&q=80',
    ]),
    amenities: JSON.stringify([
      { icon: '💡', label: 'Floodlights' },
      { icon: '🚿', label: 'Changing Room' },
      { icon: '🅿️', label: 'Parking' },
      { icon: '📶', label: 'Free WiFi' },
    ]),
    sports: JSON.stringify(['Football', 'Cricket']),
    openHour: 6,
    closeHour: 22,
    description: "Turf Republic is the community hub for football lovers in Whitefield.",
    featured: false,
    ownerId: 'owner-03',
  },
  {
    id: 'turf-12',
    name: 'Ace Sports Arena',
    tagline: 'Elevate your game',
    location: 'Vijay Nagar, Indore',
    city: 'Indore',
    mapUrl: 'https://maps.google.com/?q=Vijay+Nagar+Indore',
    rating: 4.8,
    reviewCount: 174,
    pricePerHour: 800,
    surface: 'Artificial Turf',
    size: '7-a-side',
    dimensions: '52m × 34m',
    capacity: '14 Players',
    images: JSON.stringify([
      'https://images.unsplash.com/photo-1489944440615-453fc2b6a9a9?w=800&q=80',
      'https://images.unsplash.com/photo-1431324155629-1a6deb1dec8d?w=800&q=80',
      'https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=800&q=80',
    ]),
    amenities: JSON.stringify([
      { icon: '💡', label: 'Floodlights' },
      { icon: '🚿', label: 'Changing Room' },
      { icon: '🅿️', label: 'Parking' },
      { icon: '🥤', label: 'Refreshments' },
      { icon: '🏥', label: 'First Aid' },
    ]),
    sports: JSON.stringify(['Football', 'Cricket', 'Kabaddi']),
    openHour: 5,
    closeHour: 23,
    description: "Ace Sports Arena is Indore's finest multi-sport facility.",
    featured: false,
    ownerId: 'owner-04',
  },
];

async function main() {
  console.log("🌱 Seeding owners...");

  for (const owner of OWNERS) {
    await prisma.owner.upsert({
      where: { id: owner.id },
      update: owner,
      create: owner,
    });

    console.log(`  ✓ ${owner.name}`);
  }

  console.log("\n🌱 Seeding turfs...");

  for (const turf of TURFS) {
    const { ownerId, ...turfData } = turf;

    await prisma.turf.upsert({
      where: { id: turf.id },

      update: {
        ...turfData,
        slug: (turfData as { slug?: string }).slug || slugify(turf.name),
        isActive: true,
        approvalStatus: 'APPROVED',
        owner: {
          connect: {
            id: ownerId,
          },
        },
      },

      create: {
        ...turfData,
        slug: (turfData as { slug?: string }).slug || slugify(turf.name),
        isActive: true,
        approvalStatus: 'APPROVED',
        owner: {
          connect: {
            id: ownerId,
          },
        },
      },
    });

    console.log(`  ✓ ${turf.name}`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
