import { useEffect, useState } from 'react';
import { Download, Printer, FileSpreadsheet } from 'lucide-react';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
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

export default function Reports() {
  const [startDate, setStartDate] = useState(dayjs().startOf('month').format('YYYY-MM-DD'));
  const [endDate, setEndDate] = useState(dayjs().endOf('month').format('YYYY-MM-DD'));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('financial');

  const fetchReports = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/reports', { params: { startDate, endDate } });
      setData(res.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [startDate, endDate]);

  const setPreset = (type) => {
    if (type === 'month') {
      setStartDate(dayjs().startOf('month').format('YYYY-MM-DD'));
      setEndDate(dayjs().endOf('month').format('YYYY-MM-DD'));
    } else if (type === 'year') {
      setStartDate(dayjs().startOf('year').format('YYYY-MM-DD'));
      setEndDate(dayjs().endOf('year').format('YYYY-MM-DD'));
    }
  };

  const handleExportPdf = () => {
    if (!data) return;
    const doc = new jsPDF();
    doc.setFontSize(16);
    doc.setTextColor(23, 36, 58);
    doc.text("ONE ROOF Men's Hostel — Management Report", 14, 18);
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(`Period: ${formatDate(startDate)} to ${formatDate(endDate)}`, 14, 25);

    const fs = data.financialSummary;
    autoTable(doc, {
      startY: 32,
      head: [['Financial Metric', 'Amount (INR)']],
      body: [
        ['Rent Income Collected', Number(fs.rentIncome).toLocaleString('en-IN')],
        ['Operating Expenses', Number(fs.operatingExpenses).toLocaleString('en-IN')],
        ['Net Operating Surplus (Rent - Expenses)', Number(fs.netOperatingSurplus).toLocaleString('en-IN')],
        ['Pending Rent Receivable', Number(fs.pendingRentReceivable).toLocaleString('en-IN')],
        ['Security Deposits Collected (Liability)', Number(fs.securityDepositsCollected).toLocaleString('en-IN')],
        ['Total Security Deposit Held (Liability)', Number(fs.securityDepositLiabilityHeld).toLocaleString('en-IN')],
        ['Refunds Issued', Number(fs.refundsIssued).toLocaleString('en-IN')],
      ],
    });

    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 10,
      head: [['Room #', 'Floor', 'Type', 'Capacity', 'Occupied', 'Available', 'Status']],
      body: data.occupancy.roomOccupancy.map((r) => [
        r.roomNumber,
        r.floor,
        r.roomType,
        r.capacity,
        r.occupied,
        r.available,
        r.status,
      ]),
    });

    doc.save(`ONE_ROOF_Report_${startDate}_to_${endDate}.pdf`);
  };

  const handleExportExcel = () => {
    if (!data) return;
    const wb = XLSX.utils.book_new();
    const fs = data.financialSummary;

    const summarySheet = XLSX.utils.json_to_sheet([
      { Metric: 'Rent Income Collected', Amount: fs.rentIncome },
      { Metric: 'Operating Expenses', Amount: fs.operatingExpenses },
      { Metric: 'Net Operating Surplus (Rent - Expenses)', Amount: fs.netOperatingSurplus },
      { Metric: 'Pending Rent Receivable', Amount: fs.pendingRentReceivable },
      { Metric: 'Security Deposits Held (Liability)', Amount: fs.securityDepositLiabilityHeld },
      { Metric: 'Refunds Issued', Amount: fs.refundsIssued },
    ]);
    XLSX.utils.book_append_sheet(wb, summarySheet, 'Financial Summary');

    const occSheet = XLSX.utils.json_to_sheet(data.occupancy.roomOccupancy);
    XLSX.utils.book_append_sheet(wb, occSheet, 'Room Occupancy');

    const paySheet = XLSX.utils.json_to_sheet(
      data.rentPayments.map((p) => ({
        PaymentCode: p.paymentCode,
        Resident: p.resident?.fullName,
        Category: p.category,
        Method: p.paymentMethod,
        Amount: Number(p.amount),
        Date: formatDate(p.paymentDate),
      }))
    );
    XLSX.utils.book_append_sheet(wb, paySheet, 'Rent Payments');

    const expSheet = XLSX.utils.json_to_sheet(
      data.expenses.map((e) => ({
        ExpenseCode: e.expenseCode,
        Category: e.category?.name,
        Description: e.description,
        Amount: Number(e.amount),
        Date: formatDate(e.expenseDate),
        Vendor: e.vendorName || '',
      }))
    );
    XLSX.utils.book_append_sheet(wb, expSheet, 'Expenses');

    XLSX.writeFile(wb, `ONE_ROOF_Report_${startDate}_to_${endDate}.xlsx`);
  };

  if (loading) return <LoadingState message="Generating reports..." />;
  if (error) return <ErrorState message={error} onRetry={fetchReports} />;

  const { financialSummary: fs, occupancy, monthlyTrend, categoryWiseExpenses } = data;

  return (
    <div className="space-y-6">
      {/* Filters & Export Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 no-print">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="text-xs text-slate-500 block">From</label>
            <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div>
            <label className="text-xs text-slate-500 block">To</label>
            <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg" />
          </div>
          <div className="flex gap-2 pt-4">
            <button type="button" onClick={() => setPreset('month')} className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50">
              This Month
            </button>
            <button type="button" onClick={() => setPreset('year')} className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50">
              This Year
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50">
            <Printer className="w-4 h-4" /> Print
          </button>
          <button type="button" onClick={handleExportExcel} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-emerald-600 text-emerald-700 rounded-lg hover:bg-emerald-50">
            <FileSpreadsheet className="w-4 h-4" /> Export Excel
          </button>
          <button type="button" onClick={handleExportPdf} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]">
            <Download className="w-4 h-4" /> Export PDF
          </button>
        </div>
      </div>

      {/* Financial Summary Cards (Distinguishing Rent Income, Deposits, Refunds, Expenses) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <DashboardCard title="Rent Income" value={formatCurrency(fs.rentIncome)} subtitle={`Expected Roll: ${formatCurrency(fs.monthlyRentRoll)}/mo`} tone="green" />
        <DashboardCard title="Operating Expenses" value={formatCurrency(fs.operatingExpenses)} tone="red" />
        <DashboardCard title="Operating Surplus" value={formatCurrency(fs.netOperatingSurplus)} subtitle="Rent Income minus Expenses" tone="navy" />
        <DashboardCard title="Deposit Liability Held" value={formatCurrency(fs.securityDepositLiabilityHeld)} subtitle={`Refunded in period: ${formatCurrency(fs.refundsIssued)}`} tone="amber" />
      </div>

      {/* Report Section Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 no-print">
        {[
          { id: 'financial', label: 'Income vs Expenses' },
          { id: 'occupancy', label: `Occupancy (${occupancy.occupancyRate}%)` },
          { id: 'pending', label: `Pending Rent (${data.pendingInvoices.length})` },
          { id: 'operations', label: 'Admissions, Enquiries & Complaints' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 text-sm font-medium border-b-2 ${
              tab === t.id ? 'border-[#17243A] text-[#17243A]' : 'border-transparent text-slate-500'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'financial' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-[#17243A] mb-4">Rent Income vs Operating Expenses (6 Months)</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                  <Legend />
                  <Bar dataKey="rentIncome" name="Rent Income" fill="#17243A" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="expenses" name="Expenses" fill="#EF4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-[#17243A] mb-4">Category-wise Expenses</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryWiseExpenses}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(v) => formatCurrency(v)} />
                  <Bar dataKey="amount" name="Expense" fill="#64748B" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {tab === 'occupancy' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-semibold text-[#17243A] mb-3">Room Occupancy Report</h3>
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                  <th className="py-2">Room</th>
                  <th className="py-2">Type</th>
                  <th className="py-2">Occupied / Cap</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {occupancy.roomOccupancy.map((r) => (
                  <tr key={r.roomNumber}>
                    <td className="py-2 font-medium">Room {r.roomNumber} (F{r.floor})</td>
                    <td className="py-2">{r.roomType}</td>
                    <td className="py-2">{r.occupied} / {r.capacity}</td>
                    <td className="py-2"><StatusBadge status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-semibold text-[#17243A] mb-3">Available Beds ({occupancy.availableBeds})</h3>
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                  <th className="py-2">Bed</th>
                  <th className="py-2">Room</th>
                  <th className="py-2">Type</th>
                  <th className="py-2">Rent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {occupancy.availableBedsList.map((b) => (
                  <tr key={b.bedId}>
                    <td className="py-2 font-medium text-emerald-700">{b.bedNumber}</td>
                    <td className="py-2">Room {b.roomNumber}</td>
                    <td className="py-2">{b.roomType}</td>
                    <td className="py-2">{formatCurrency(b.monthlyRent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'pending' && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
          <h3 className="text-sm font-semibold text-[#17243A] mb-3">
            Pending Rent Report (Total Receivable: {formatCurrency(fs.pendingRentReceivable)})
          </h3>
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                <th className="py-2">Invoice</th>
                <th className="py-2">Resident</th>
                <th className="py-2">Due Date</th>
                <th className="py-2">Pending Amount</th>
                <th className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.pendingInvoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="py-2 font-mono text-xs">{inv.invoiceNumber}</td>
                  <td className="py-2">{inv.resident?.fullName} ({inv.resident?.phone})</td>
                  <td className="py-2">{formatDate(inv.dueDate)}</td>
                  <td className="py-2 font-semibold text-red-600">{formatCurrency(inv.outstanding)}</td>
                  <td className="py-2"><StatusBadge status={inv.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'operations' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-[#17243A] mb-2">Admissions &amp; Checkouts</h3>
              <p className="text-xs text-slate-600">Admissions in period: <strong>{data.admissions.length}</strong></p>
              <p className="text-xs text-slate-600 mt-1">Checkouts in period: <strong>{data.checkouts.length}</strong></p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-[#17243A] mb-2">Enquiry Conversion</h3>
              <p className="text-xs text-slate-600">Total Enquiries: <strong>{data.enquiryStats.total}</strong></p>
              <p className="text-xs text-slate-600 mt-1">Converted: <strong>{data.enquiryStats.converted}</strong> ({data.enquiryStats.conversionRate}%)</p>
            </div>
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
              <h3 className="text-sm font-semibold text-[#17243A] mb-2">Complaints Summary</h3>
              <p className="text-xs text-slate-600">Total Logged: <strong>{data.complaintsSummary.total}</strong></p>
              <p className="text-xs text-slate-600 mt-1">Resolved: <strong>{data.complaintsSummary.resolved}</strong> | Open: <strong>{data.complaintsSummary.open}</strong></p>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h3 className="text-sm font-semibold text-[#17243A] mb-3">
              Rent Revisions Effective in Selected Period ({data.rentRevisions?.length || 0})
            </h3>
            {!data.rentRevisions?.length ? (
              <p className="text-xs text-slate-500">No rent changes effective in this date range.</p>
            ) : (
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500 uppercase">
                    <th className="py-2">Resident</th>
                    <th className="py-2">Previous Rent</th>
                    <th className="py-2">New Rent</th>
                    <th className="py-2">Effective Date</th>
                    <th className="py-2">Reason</th>
                    <th className="py-2">Changed By</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.rentRevisions.map((rev) => (
                    <tr key={rev.id}>
                      <td className="py-2 font-medium">{rev.resident?.fullName} ({rev.resident?.residentCode})</td>
                      <td className="py-2 text-slate-500">{formatCurrency(rev.previousRent)}</td>
                      <td className="py-2 font-semibold text-emerald-700">{formatCurrency(rev.newRent)}</td>
                      <td className="py-2">{formatDate(rev.effectiveDate)}</td>
                      <td className="py-2 text-slate-600">{rev.reason || '—'}</td>
                      <td className="py-2 text-slate-500">{rev.changedBy?.fullName}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
