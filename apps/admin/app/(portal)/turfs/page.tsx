'use client';

export default function AdminTurfsPage() {
  const turfs = [
    { id: 'turf-01', name: 'Metro Arena Turf', city: 'Bangalore', surface: 'FIFA Certified 50mm Grass', price: 1200, status: 'Active' },
    { id: 'turf-02', name: 'Champions Park Turf', city: 'Bangalore', surface: 'Multi-sport Synthetic Grass', price: 1000, status: 'Active' },
    { id: 'turf-03', name: 'Thunderbolts Sports Hub', city: 'Bangalore', surface: 'Premium Monofilament Turf', price: 1500, status: 'Active' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Turfs Directory</h1>
          <p className="text-slate-400 text-sm mt-1">
            Manage all turf listings across all cities and monitor status.
          </p>
        </div>
        <button className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs rounded-xl transition-colors">
          + Add New Turf
        </button>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <table className="w-full text-left text-sm text-slate-300">
          <thead className="bg-slate-950 text-xs uppercase text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-4 font-semibold">Turf Name</th>
              <th className="p-4 font-semibold">City</th>
              <th className="p-4 font-semibold">Surface</th>
              <th className="p-4 font-semibold">Rate (/hr)</th>
              <th className="p-4 font-semibold">Status</th>
              <th className="p-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {turfs.map((turf) => (
              <tr key={turf.id} className="hover:bg-slate-800/40 transition-colors">
                <td className="p-4 font-bold text-white">{turf.name}</td>
                <td className="p-4">{turf.city}</td>
                <td className="p-4 text-xs text-slate-400">{turf.surface}</td>
                <td className="p-4 font-semibold text-emerald-400">₹{turf.price}</td>
                <td className="p-4">
                  <span className="px-2.5 py-1 text-xs rounded-full bg-emerald-500/10 text-emerald-400 font-semibold border border-emerald-500/20">
                    {turf.status}
                  </span>
                </td>
                <td className="p-4 text-right space-x-2">
                  <button className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-xs text-white rounded-lg transition-colors">
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
