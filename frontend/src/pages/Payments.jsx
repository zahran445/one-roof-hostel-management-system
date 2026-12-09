import { useEffect, useState } from 'react';
import { Plus, FileText, Receipt, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import api from '../services/api';
import DataTable from '../components/ui/DataTable';
import SearchBar from '../components/ui/SearchBar';
import FilterDropdown from '../components/ui/FilterDropdown';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import ReceiptModal from '../components/ui/ReceiptModal';
import FormField, { inputClass } from '../components/ui/FormField';
import { formatCurrency, formatDate, getErrorMessage } from '../utils/formatters';

export default function Payments() {
  const [tab, setTab] = useState('invoices'); // invoices | history | deposits
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [deposits, setDeposits] = useState([]);
  const [residents, setResidents] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [genModal, setGenModal] = useState(false);
  const [genForm, setGenForm] = useState({
    month: dayjs().month() + 1,
    year: dayjs().year(),
  });

  const [payModal, setPayModal] = useState(false);
  const [payForm, setPayForm] = useState({
    residentId: '',
    invoiceId: '',
    amount: '',
    paymentDate: dayjs().format('YYYY-MM-DD'),
    paymentMethod: 'UPI',
    category: 'MONTHLY_RENT',
    transactionReference: '',
    notes: '',
  });

  const [receiptData, setReceiptData] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const resList = await api.get('/residents', { params: { limit: 100 } });
      setResidents(resList.data.data);

      if (tab === 'invoices') {
        const params = { page, limit: 12 };
        if (search) params.search = search;
        if (statusFilter) params.status = statusFilter;
        const res = await api.get('/payments/invoices', { params });
        setInvoices(res.data.data);
        setMeta(res.data.meta);
      } else if (tab === 'history') {
        const params = { page, limit: 12 };
        if (search) params.search = search;
        const res = await api.get('/payments', { params });
        setPayments(res.data.data);
        setMeta(res.data.meta);
      } else {
        const res = await api.get('/payments/deposits');
        setDeposits(res.data.data);
        setMeta(null);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [tab, page, search, statusFilter]);

  const handleGenerateInvoices = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.post('/payments/invoices/generate', genForm);
      toast.success(res.data.message);
      setGenModal(false);
      fetchData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openPayFromInvoice = (inv) => {
    setPayForm({
      residentId: String(inv.residentId),
      invoiceId: String(inv.id),
      amount: String(inv.outstanding),
      paymentDate: dayjs().format('YYYY-MM-DD'),
      paymentMethod: 'UPI',
      category: 'MONTHLY_RENT',
      transactionReference: '',
      notes: `Payment for ${inv.invoiceNumber}`,
    });
    setPayModal(true);
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/payments', payForm);
      toast.success('Payment recorded successfully');
      setPayModal(false);
      fetchData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openReceipt = async (paymentId) => {
    try {
      const res = await api.get(`/payments/${paymentId}/receipt`);
      setReceiptData(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const invoiceColumns = [
    {
      key: 'invoiceNumber',
      label: 'Invoice #',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.invoiceNumber}</span>,
    },
    {
      key: 'resident',
      label: 'Resident',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.resident?.fullName}</p>
          <p className="text-xs text-slate-500">
            {r.resident?.residentCode} {r.resident?.currentBed ? `• Room ${r.resident.currentBed.room?.roomNumber}` : ''}
          </p>
        </div>
      ),
    },
    {
      key: 'period',
      label: 'Billing Period',
      render: (r) => dayjs(new Date(r.billingYear, r.billingMonth - 1, 1)).format('MMM YYYY'),
    },
    {
      key: 'totalAmount',
      label: 'Total',
      render: (r) => formatCurrency(r.totalAmount),
    },
    {
      key: 'paidAmount',
      label: 'Paid',
      render: (r) => <span className="text-emerald-700">{formatCurrency(r.paidAmount)}</span>,
    },
    {
      key: 'outstanding',
      label: 'Pending',
      render: (r) => (
        <span className={r.outstanding > 0 ? 'font-semibold text-red-600' : 'text-slate-400'}>
          {formatCurrency(r.outstanding)}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      label: 'Action',
      render: (r) =>
        r.status !== 'PAID' && (
          <button
            type="button"
            onClick={() => openPayFromInvoice(r)}
            className="px-3 py-1 text-xs font-medium bg-[#17243A] text-white rounded-md hover:bg-[#1E2F4D]"
          >
            Collect
          </button>
        ),
    },
  ];

  const paymentColumns = [
    {
      key: 'paymentCode',
      label: 'Receipt #',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.paymentCode}</span>,
    },
    {
      key: 'resident',
      label: 'Resident',
      render: (r) => r.resident?.fullName,
    },
    {
      key: 'category',
      label: 'Category',
      render: (r) => <span className="text-xs">{r.category.replace(/_/g, ' ')}</span>,
    },
    {
      key: 'paymentMethod',
      label: 'Method',
      render: (r) => r.paymentMethod.replace(/_/g, ' '),
    },
    {
      key: 'paymentDate',
      label: 'Date',
      render: (r) => formatDate(r.paymentDate),
    },
    {
      key: 'amount',
      label: 'Amount',
      render: (r) => (
        <span className={`font-semibold ${r.category === 'REFUND' ? 'text-red-600' : 'text-emerald-700'}`}>
          {r.category === 'REFUND' ? '-' : ''}
          {formatCurrency(r.amount)}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Receipt',
      render: (r) => (
        <button
          type="button"
          onClick={() => openReceipt(r.id)}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#17243A] hover:underline"
        >
          <Receipt className="w-3.5 h-3.5" /> Receipt
        </button>
      ),
    },
  ];

  const depositColumns = [
    {
      key: 'resident',
      label: 'Resident',
      render: (r) => `${r.resident?.fullName} (${r.resident?.residentCode})`,
    },
    { key: 'amount', label: 'Deposit Held', render: (r) => formatCurrency(r.amount) },
    { key: 'deductedAmount', label: 'Deducted', render: (r) => formatCurrency(r.deductedAmount) },
    { key: 'refundedAmount', label: 'Refunded', render: (r) => formatCurrency(r.refundedAmount) },
    { key: 'receivedDate', label: 'Received Date', render: (r) => formatDate(r.receivedDate) },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <div className="space-y-5">
      {/* Tabs & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex gap-2 bg-white p-1 rounded-lg border border-slate-200 w-fit">
          {[
            { id: 'invoices', label: 'Rent Invoices' },
            { id: 'history', label: 'Payment History' },
            { id: 'deposits', label: 'Security Deposits' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setPage(1);
              }}
              className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors ${
                tab === t.id ? 'bg-[#17243A] text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setGenModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium border border-slate-300 bg-white text-slate-700 rounded-lg hover:bg-slate-50"
          >
            <RefreshCw className="w-4 h-4" /> Generate Monthly Dues
          </button>
          <button
            type="button"
            onClick={() => {
              setPayForm({
                residentId: '',
                invoiceId: '',
                amount: '',
                paymentDate: dayjs().format('YYYY-MM-DD'),
                paymentMethod: 'UPI',
                category: 'MONTHLY_RENT',
                transactionReference: '',
                notes: '',
              });
              setPayModal(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]"
          >
            <Plus className="w-4 h-4" /> Record Payment
          </button>
        </div>
      </div>

      {tab !== 'deposits' && (
        <div className="flex flex-wrap gap-3">
          <SearchBar
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search resident or reference..."
            className="w-64"
          />
          {tab === 'invoices' && (
            <FilterDropdown
              label="Status"
              value={statusFilter}
              onChange={(v) => {
                setStatusFilter(v);
                setPage(1);
              }}
              allLabel="All Statuses"
              options={[
                { value: 'PENDING', label: 'Pending' },
                { value: 'PARTIAL', label: 'Partial' },
                { value: 'OVERDUE', label: 'Overdue' },
                { value: 'PAID', label: 'Paid' },
              ]}
            />
          )}
        </div>
      )}

      {tab === 'invoices' && (
        <DataTable
          columns={invoiceColumns}
          data={invoices}
          loading={loading}
          meta={meta}
          onPageChange={setPage}
          emptyTitle="No rent invoices found"
          emptyDescription="Click 'Generate Monthly Dues' to create rent invoices for active residents."
        />
      )}

      {tab === 'history' && (
        <DataTable
          columns={paymentColumns}
          data={payments}
          loading={loading}
          meta={meta}
          onPageChange={setPage}
          emptyTitle="No payments recorded"
        />
      )}

      {tab === 'deposits' && (
        <DataTable
          columns={depositColumns}
          data={deposits}
          loading={loading}
          emptyTitle="No security deposits recorded"
        />
      )}

      {/* Generate Monthly Invoices Modal */}
      <Modal isOpen={genModal} onClose={() => setGenModal(false)} title="Generate Monthly Rent Dues" maxWidth="max-w-md">
        <form onSubmit={handleGenerateInvoices} className="space-y-4">
          <p className="text-xs text-slate-600">
            Generates rent invoices for all active residents for the selected month. Existing invoices for that month are automatically skipped to prevent duplicates.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Month" required>
              <select
                className={inputClass}
                value={genForm.month}
                onChange={(e) => setGenForm({ ...genForm, month: parseInt(e.target.value, 10) })}
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {dayjs(new Date(2026, i, 1)).format('MMMM')}
                  </option>
                ))}
              </select>
            </FormField>
            <FormField label="Year" required>
              <input
                type="number"
                required
                className={inputClass}
                value={genForm.year}
                onChange={(e) => setGenForm({ ...genForm, year: parseInt(e.target.value, 10) })}
              />
            </FormField>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setGenModal(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">
              {saving ? 'Generating...' : 'Generate Invoices'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal isOpen={payModal} onClose={() => setPayModal(false)} title="Record Payment">
        <form onSubmit={handleRecordPayment} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Resident" required className="sm:col-span-2">
            <select
              required
              className={inputClass}
              value={payForm.residentId}
              onChange={(e) => setPayForm({ ...payForm, residentId: e.target.value })}
            >
              <option value="">-- Select Resident --</option>
              {residents.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.fullName} ({r.residentCode})
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Payment Category" required>
            <select
              className={inputClass}
              value={payForm.category}
              onChange={(e) => setPayForm({ ...payForm, category: e.target.value })}
            >
              <option value="MONTHLY_RENT">Monthly Rent</option>
              <option value="SECURITY_DEPOSIT">Security Deposit</option>
              <option value="ADVANCE_RENT">Advance Rent</option>
              <option value="OTHER_CHARGES">Other Charges</option>
            </select>
          </FormField>
          <FormField label="Amount (₹)" required>
            <input
              type="number"
              required
              min={1}
              step="0.01"
              className={inputClass}
              value={payForm.amount}
              onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
            />
          </FormField>
          <FormField label="Payment Date" required>
            <input
              type="date"
              required
              className={inputClass}
              value={payForm.paymentDate}
              onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })}
            />
          </FormField>
          <FormField label="Payment Method" required>
            <select
              className={inputClass}
              value={payForm.paymentMethod}
              onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })}
            >
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="OTHER">Other</option>
            </select>
          </FormField>
          <FormField label="Transaction Reference">
            <input
              type="text"
              className={inputClass}
              value={payForm.transactionReference}
              onChange={(e) => setPayForm({ ...payForm, transactionReference: e.target.value })}
              placeholder="UPI Ref / UTR / Cheque #"
            />
          </FormField>
          <FormField label="Notes">
            <input
              type="text"
              className={inputClass}
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
            />
          </FormField>
          <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setPayModal(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">
              {saving ? 'Recording...' : 'Record Payment'}
            </button>
          </div>
        </form>
      </Modal>

      <ReceiptModal
        isOpen={Boolean(receiptData)}
        onClose={() => setReceiptData(null)}
        receiptData={receiptData}
      />
    </div>
  );
}
