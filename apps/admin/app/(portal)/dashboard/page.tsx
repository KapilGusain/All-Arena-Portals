'use client';

import { useState, useEffect } from 'react';

export default function AdminDashboardPage() {
  const [stats, setStats] = useState({
    totalTurfs: 12,
    activeOwners: 8,
    totalBookings: 142,
    totalRevenue: 284000,
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white tracking-tight">Admin Overview</h1>
        <p className="text-slate-400 text-sm mt-1">
          Monitor all turfs, owner registrations, system bookings, and platform revenue.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Turfs</span>
            <span className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl text-lg">⚽</span>
          </div>
          <p className="text-3xl font-extrabold text-white mt-3">{stats.totalTurfs}</p>
          <p className="text-xs text-emerald-400 mt-2 font-medium">↑ 100% active on platform</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Turf Owners</span>
            <span className="p-2 bg-teal-500/10 text-teal-400 rounded-xl text-lg">👤</span>
          </div>
          <p className="text-3xl font-extrabold text-white mt-3">{stats.activeOwners}</p>
          <p className="text-xs text-teal-400 mt-2 font-medium">Approved partners</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Bookings</span>
            <span className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl text-lg">📅</span>
          </div>
          <p className="text-3xl font-extrabold text-white mt-3">{stats.totalBookings}</p>
          <p className="text-xs text-emerald-400 mt-2 font-medium">Confirmed & completed</p>
        </div>

        <div className="bg-slate-900 border border-slate-800 p-5 rounded-2xl">
          <div className="flex justify-between items-start">
            <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Platform Revenue</span>
            <span className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl text-lg">₹</span>
          </div>
          <p className="text-3xl font-extrabold text-white mt-3">₹{stats.totalRevenue.toLocaleString()}</p>
          <p className="text-xs text-emerald-400 mt-2 font-medium">Gross booking volume</p>
        </div>
      </div>

      {/* Quick Status Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Approvals */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-lg text-white">Pending Owner Requests</h3>
            <span className="px-2.5 py-1 text-xs rounded-full bg-amber-500/10 text-amber-400 font-semibold border border-amber-500/20">
              2 Pending
            </span>
          </div>

          <div className="space-y-3">
            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <p className="font-semibold text-sm text-white">Apex Sports Arena</p>
                <p className="text-xs text-slate-400">Owner: Rajesh Kumar • Bangalore</p>
              </div>
              <div className="flex gap-2">
                <button className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs rounded-lg transition-colors">
                  Approve
                </button>
                <button className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs rounded-lg transition-colors">
                  Reject
                </button>
              </div>
            </div>

            <div className="p-4 bg-slate-950/60 rounded-xl border border-slate-800 flex items-center justify-between">
              <div>
                <p className="font-semibold text-sm text-white">Champions Turf Park</p>
                <p className="text-xs text-slate-400">Owner: Suresh Nair • Mumbai</p>
              </div>
              <div className="flex gap-2">
                <button className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-bold text-xs rounded-lg transition-colors">
                  Approve
                </button>
                <button className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs rounded-lg transition-colors">
                  Reject
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* System Health */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 space-y-4">
          <h3 className="font-bold text-lg text-white">System Architecture & Status</h3>
          <div className="space-y-3 text-xs">
            <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 flex justify-between items-center">
              <span className="text-slate-300 font-medium">Database (Aiven MySQL)</span>
              <span className="text-emerald-400 font-semibold">● Connected</span>
            </div>
            <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 flex justify-between items-center">
              <span className="text-slate-300 font-medium">Monorepo Packages (@turf/db, @turf/types, @turf/validation)</span>
              <span className="text-emerald-400 font-semibold">● Synced</span>
            </div>
            <div className="p-3 bg-slate-950/60 rounded-xl border border-slate-800 flex justify-between items-center">
              <span className="text-slate-300 font-medium">Express API & WebSocket Server</span>
              <span className="text-emerald-400 font-semibold">● Ready (Port 5000)</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
