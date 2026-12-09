export default function DashboardCard({ title, value, subtitle, icon: Icon, tone = 'navy' }) {
  const toneStyles = {
    navy: 'bg-[#17243A]/10 text-[#17243A]',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-700',
    red: 'bg-red-50 text-red-700',
    slate: 'bg-slate-100 text-slate-700',
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 flex items-start justify-between shadow-sm">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
        <p className="text-2xl font-bold text-[#17243A] mt-1.5">{value}</p>
        {subtitle && <p className="text-xs text-slate-500 mt-1">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`p-2.5 rounded-lg ${toneStyles[tone] || toneStyles.navy}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}
