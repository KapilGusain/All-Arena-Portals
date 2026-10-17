import { redirect } from 'next/navigation';

// Legacy redirect: /bookings → /dashboard
export default function BookingsPage() {
  redirect('/dashboard');
}
