'use client';

export default function AdminOwnersPage() {
  const owners = [
    { id: 'owner-1', name: 'Vikram Sharma', phone: '+91 98765 43210', email: 'vikram@metroarena.in', status: 'APPROVED', turfsCount: 2 },
    { id: 'owner-2', name: 'Ananya Roy', phone: '+91 98123 45678', email: 'ananya@champions.in', status: 'APPROVED', turfsCount: 1 },
    { id: 'owner-3', name: 'Rajesh Kumar', phone: '+91 99887 76655', email: 'rajesh@apexsports.in', status: 'PENDING', turfsCount: 1 },
  ];

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white tracking-tight">Turf Owners</h1>
          <p className="text-slate-400 text-sm mt-1">
            Approve, manage, and verify turf owner profiles.
          </p>
        </div>
      </div>

      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden">
        <table className="w-full text-left text-sm text-slate-300">
          <thead className="bg-slate-950 text-xs uppercase text-slate-400 border-b border-slate-800">
            <tr>
              <th className="p-4 font-semibold">Owner Name</th>
              <th className="p-4 font-semibold">Contact Info</th>
              <th className="p-4 font-semibold">Turfs</th>
              <th className="p-4 font-semibold">Status</th>
              <th className="p-4 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {owners.map((owner) => (
              <tr key={owner.id} className="hover:bg-slate-800/40 transition-colors">
                <td className="p-4 font-bold text-white">{owner.name}</td>
                <td className="p-4 text-xs">
                  <p className="text-slate-200">{owner.phone}</p>
                  <p className="text-slate-400">{owner.email}</p>
                </td>
                <td className="p-4 font-semibold text-white">{owner.turfsCount} Turf(s)</td>
                <td className="p-4">
                  <span
                    className={`px-2.5 py-1 text-xs rounded-full font-semibold border ${
                      owner.status === 'APPROVED'
                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                        : 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                    }`}
                  >
                    {owner.status}
                  </span>
                </td>
                <td className="p-4 text-right space-x-2">
                  {owner.status === 'PENDING' ? (
                    <button className="px-3 py-1 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs rounded-lg transition-colors">
                      Approve
                    </button>
                  ) : (
                    <button className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-xs text-white rounded-lg transition-colors">
                      View Details
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
