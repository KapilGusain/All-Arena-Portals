'use client';

export default function AdminBookingsPage() {
  const bookings = [
    { id: 'b1', ref: 'TRF-A1B2C3', turf: 'Metro Arena Turf', user: 'Rahul Verma', phone: '9876543210', date: '2026-10-02', slots: '18:00 - 20:00', amount: 2400, status: 'CONFIRMED' },
    { id: 'b2', ref: 'TRF-X9Y8Z7', turf: 'Champions Park Turf', user: 'Sneha Patel', phone: '9812345678', date: '2026-10-02', slots: '07:00 - 08:00', amount: 1000, status: 'CONFIRMED' },
    { id: 'b3', ref: 'TRF-M4N5P6', turf: 'Thunderbolts Sports Hub', user: 'Amit Kumar', phone: '9988776655', date: '2026-10-01', slots: '20:00 - 21:00', amount: 1500, status: 'COMPLETED' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">System Bookings</h1>
        <p className="text-slate-400 text-sm mt-1">
          Complete log of customer bookings auto-confirmed via MySQL database.
        </p>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <table className="w-full text-left text-sm text-slate-300">
          <thead className="bg-slate-950 text-xs uppercase text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-4 font-semibold">Ref</th>
              <th className="p-4 font-semibold">Turf</th>
              <th className="p-4 font-semibold">Customer</th>
              <th className="p-4 font-semibold">Date & Time</th>
              <th className="p-4 font-semibold">Amount</th>
              <th className="p-4 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {bookings.map((b) => (
              <tr key={b.id} className="hover:bg-slate-800/40 transition-colors">
                <td className="p-4 font-mono text-xs font-bold text-emerald-400">{b.ref}</td>
                <td className="p-4 font-semibold text-white">{b.turf}</td>
                <td className="p-4 text-xs">
                  <p className="text-white font-medium">{b.user}</p>
                  <p className="text-slate-400">{b.phone}</p>
                </td>
                <td className="p-4 text-xs text-slate-300">
                  <p className="font-semibold text-white">{b.date}</p>
                  <p className="text-slate-400">{b.slots}</p>
                </td>
                <td className="p-4 font-bold text-white">₹{b.amount}</td>
                <td className="p-4">
                  <span
                    className={`px-2.5 py-1 text-xs rounded-full font-semibold border ${
                      b.status === 'CONFIRMED'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-teal-500/10 text-teal-400 border-teal-500/20'
                    }`}
                  >
                    {b.status}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
