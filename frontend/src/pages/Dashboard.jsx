import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building,
  BedDouble,
  UserCheck,
  Users,
  IndianRupee,
  AlertTriangle,
  Receipt,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import api from '../services/api';
import DashboardCard from '../components/ui/DashboardCard';
import StatusBadge from '../components/ui/StatusBadge';
import { LoadingState, ErrorState } from '../components/ui/StateViews';
import { formatCurrency, formatDate, getErrorMessage } from '../utils/formatters';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/dashboard');
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
  }, []);

  if (loading) return <LoadingState message="Loading dashboard overview..." />;
  if (error) return <ErrorState message={error} onRetry={fetchDashboard} />;

  const {
    summary,
    chartData,
    occupancyOverview,
    recentPayments,
    pendingPayments,
    upcomingCheckouts,
    recentEnquiries,
    pendingComplaints,
    recentActivities,
  } = data;

  return (
    <div className="space-y-6">
      {/* Checkout Reminder Alert (Residents expected to leave within 1 month) */}
      {upcomingCheckouts.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-amber-900">
                Checkout Reminder: {upcomingCheckouts.length} resident{upcomingCheckouts.length > 1 ? 's' : ''} expected to leave within 1 month
              </h3>
              <p className="text-xs text-amber-800 mt-0.5">
                {upcomingCheckouts
                  .map((r) => `${r.fullName} (Room ${r.currentBed?.room?.roomNumber || '—'} — ${formatDate(r.expectedCheckoutAt)})`)
                  .join(' • ')}
              </p>
            </div>
          </div>
          <Link
            to="/residents"
            className="text-xs font-medium text-amber-900 bg-amber-100 hover:bg-amber-200 px-3 py-1.5 rounded-lg shrink-0 self-start sm:self-center"
          >
            View Residents
          </Link>
        </div>
      )}

      {/* 8 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DashboardCard title="Total Rooms" value={summary.totalRooms} icon={Building} tone="navy" />
        <DashboardCard title="Total Beds" value={summary.totalBeds} subtitle={`${summary.occupancyRate}% Occupancy`} icon={BedDouble} tone="slate" />
        <DashboardCard title="Occupied Beds" value={summary.occupiedBeds} icon={UserCheck} tone="red" />
        <DashboardCard title="Available Beds" value={summary.availableBeds} subtitle={`${summary.maintenanceBeds} in maintenance`} icon={CheckCircle2} tone="green" />
        <DashboardCard title="Active Residents" value={summary.activeResidents} icon={Users} tone="navy" />
        <DashboardCard title="Monthly Rent Collected" value={formatCurrency(summary.monthlyRentCollection)} subtitle={`Expected Roll: ${formatCurrency(summary.monthlyRentRoll)}/mo`} icon={IndianRupee} tone="green" />
        <DashboardCard title="Pending Rent" value={formatCurrency(summary.pendingRent)} icon={AlertTriangle} tone="amber" />
        <DashboardCard title="Monthly Expenses" value={formatCurrency(summary.monthlyExpenses)} icon={Receipt} tone="red" />
      </div>

      {/* Chart + Occupancy Overview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[#17243A]">Monthly Rent Collection vs Expenses</h2>
              <p className="text-xs text-slate-500">Last 6 months cash comparison (excludes security deposits)</p>
            </div>
          </div>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 12, fill: '#64748B' }} />
                <Tooltip formatter={(val) => formatCurrency(val)} />
                <Legend />
                <Bar dataKey="rentCollected" name="Rent Collected" fill="#17243A" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expenses" name="Expenses" fill="#94A3B8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#17243A]">Occupancy Overview</h2>
            <Link to="/rooms" className="text-xs font-medium text-[#17243A] hover:underline">
              Manage Rooms
            </Link>
          </div>
          <div className="space-y-3 overflow-y-auto max-h-72 pr-1">
            {occupancyOverview.map((r) => (
              <div key={r.id} className="p-3 rounded-lg border border-slate-100 bg-slate-50/70">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-sm font-semibold text-slate-800">
                    Room {r.roomNumber} <span className="text-xs font-normal text-slate-500">({r.roomType})</span>
                  </span>
                  <StatusBadge status={r.status} />
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-600">
                  <span className="text-red-600 font-medium">{r.occupiedBeds} Occupied</span>
                  <span className="text-emerald-600 font-medium">{r.availableBeds} Available</span>
                  {r.maintenanceBeds > 0 && (
                    <span className="text-amber-600 font-medium">{r.maintenanceBeds} Maint.</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Recent & Pending Payments */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#17243A]">Recent Payments</h2>
            <Link to="/payments" className="text-xs font-medium text-[#17243A] hover:underline">
              View All
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {recentPayments.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">No payments recorded yet.</p>
            ) : (
              recentPayments.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-800">{p.resident?.fullName}</p>
                    <p className="text-xs text-slate-500">
                      {p.category.replace(/_/g, ' ')} • {formatDate(p.paymentDate)}
                    </p>
                  </div>
                  <span className="font-semibold text-emerald-700">{formatCurrency(p.amount)}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-[#17243A]">Pending & Overdue Rent</h2>
            <Link to="/payments" className="text-xs font-medium text-[#17243A] hover:underline">
              Collect Rent
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {pendingPayments.length === 0 ? (
              <p className="text-sm text-slate-500 py-4">All rent invoices are settled.</p>
            ) : (
              pendingPayments.map((inv) => (
                <div key={inv.id} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <p className="font-medium text-slate-800">{inv.resident?.fullName}</p>
                    <p className="text-xs text-slate-500">
                      {inv.invoiceNumber} • Due {formatDate(inv.dueDate)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-red-600">{formatCurrency(inv.outstanding)}</p>
                    <StatusBadge status={inv.status} />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Checkouts, Enquiries, Complaints, Activities */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-[#17243A] mb-3">Upcoming Checkouts (Next 1 Month)</h2>
          {upcomingCheckouts.length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming checkouts in the next 1 month.</p>
          ) : (
            <div className="space-y-2.5">
              {upcomingCheckouts.map((r) => (
                <div key={r.id} className="text-xs border-b border-slate-100 pb-2">
                  <p className="font-medium text-slate-800">{r.fullName}</p>
                  <p className="text-slate-500">
                    Room {r.currentBed?.room?.roomNumber || '—'} • {formatDate(r.expectedCheckoutAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#17243A]">Recent Enquiries</h2>
            <Link to="/enquiries" className="text-xs text-[#17243A] hover:underline">All</Link>
          </div>
          <div className="space-y-2.5">
            {recentEnquiries.map((e) => (
              <div key={e.id} className="text-xs border-b border-slate-100 pb-2 flex justify-between items-center">
                <div>
                  <p className="font-medium text-slate-800">{e.name}</p>
                  <p className="text-slate-500">{e.interestedRoomType} • {e.phone}</p>
                </div>
                <StatusBadge status={e.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-[#17243A]">Pending Complaints</h2>
            <Link to="/complaints" className="text-xs text-[#17243A] hover:underline">All</Link>
          </div>
          <div className="space-y-2.5">
            {pendingComplaints.length === 0 ? (
              <p className="text-xs text-slate-500">No pending complaints.</p>
            ) : (
              pendingComplaints.map((c) => (
                <div key={c.id} className="text-xs border-b border-slate-100 pb-2 flex justify-between items-center">
                  <div>
                    <p className="font-medium text-slate-800">{c.category} (Room {c.room?.roomNumber || '—'})</p>
                    <p className="text-slate-500 truncate max-w-[160px]">{c.description}</p>
                  </div>
                  <StatusBadge status={c.priority} />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-[#17243A] mb-3">Recent Activities</h2>
          <div className="space-y-2.5">
            {recentActivities.map((a) => (
              <div key={a.id} className="text-xs border-b border-slate-100 pb-2">
                <p className="text-slate-700">{a.description}</p>
                <p className="text-slate-400 mt-0.5">{formatDate(a.createdAt, 'DD MMM, hh:mm A')}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
