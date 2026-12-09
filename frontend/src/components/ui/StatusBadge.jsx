const STATUS_STYLES = {
  // General / Resident
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CHECKED_OUT: 'bg-slate-100 text-slate-700 border-slate-200',
  ARCHIVED: 'bg-slate-100 text-slate-500 border-slate-200',
  // Rooms & Beds
  AVAILABLE: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  OCCUPIED: 'bg-red-50 text-red-700 border-red-200',
  FULL: 'bg-red-50 text-red-700 border-red-200',
  MAINTENANCE: 'bg-amber-50 text-amber-700 border-amber-200',
  // Invoices / Payments / Deposits
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PARTIAL: 'bg-amber-50 text-amber-700 border-amber-200',
  PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  OVERDUE: 'bg-red-50 text-red-700 border-red-200',
  WAIVED: 'bg-slate-100 text-slate-600 border-slate-200',
  HELD: 'bg-blue-50 text-blue-700 border-blue-200',
  REFUNDED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PARTIALLY_REFUNDED: 'bg-amber-50 text-amber-700 border-amber-200',
  FORFEITED: 'bg-red-50 text-red-700 border-red-200',
  // Enquiries
  NEW: 'bg-blue-50 text-blue-700 border-blue-200',
  CONTACTED: 'bg-slate-100 text-slate-700 border-slate-200',
  INTERESTED: 'bg-amber-50 text-amber-700 border-amber-200',
  CONFIRMED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CONVERTED: 'bg-emerald-100 text-emerald-800 border-emerald-300',
  REJECTED: 'bg-red-50 text-red-700 border-red-200',
  // Complaints
  IN_PROGRESS: 'bg-amber-50 text-amber-700 border-amber-200',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  CLOSED: 'bg-slate-100 text-slate-600 border-slate-200',
  LOW: 'bg-slate-100 text-slate-700 border-slate-200',
  MEDIUM: 'bg-blue-50 text-blue-700 border-blue-200',
  HIGH: 'bg-amber-50 text-amber-700 border-amber-200',
  URGENT: 'bg-red-50 text-red-700 border-red-200',
  // Inventory
  GOOD: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  FAIR: 'bg-amber-50 text-amber-700 border-amber-200',
  DAMAGED: 'bg-red-50 text-red-700 border-red-200',
  DISPOSED: 'bg-slate-100 text-slate-500 border-slate-200',
};

export default function StatusBadge({ status, label }) {
  const style = STATUS_STYLES[status] || 'bg-slate-100 text-slate-700 border-slate-200';
  const text = label || (status ? String(status).replace(/_/g, ' ') : '—');
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style}`}
    >
      {text}
    </span>
  );
}
