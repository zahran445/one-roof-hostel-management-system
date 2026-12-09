import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, Paperclip } from 'lucide-react';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import api from '../services/api';
import DataTable from '../components/ui/DataTable';
import SearchBar from '../components/ui/SearchBar';
import FilterDropdown from '../components/ui/FilterDropdown';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import FormField, { inputClass } from '../components/ui/FormField';
import { formatCurrency, formatDate, getErrorMessage } from '../utils/formatters';

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    categoryId: '',
    description: '',
    amount: '',
    expenseDate: dayjs().format('YYYY-MM-DD'),
    paymentMethod: 'UPI',
    vendorName: '',
    notes: '',
  });
  const [billFile, setBillFile] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 12 };
      if (search) params.search = search;
      if (categoryFilter) params.categoryId = categoryFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const [expRes, setRes] = await Promise.all([
        api.get('/expenses', { params }),
        api.get('/settings'),
      ]);
      setExpenses(expRes.data.data);
      setMeta(expRes.data.meta);
      setCategories(setRes.data.data.expenseCategories || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, [page, search, categoryFilter, startDate, endDate]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      categoryId: categories[0]?.id ? String(categories[0].id) : '',
      description: '',
      amount: '',
      expenseDate: dayjs().format('YYYY-MM-DD'),
      paymentMethod: 'UPI',
      vendorName: '',
      notes: '',
    });
    setBillFile(null);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      categoryId: String(row.categoryId),
      description: row.description,
      amount: String(row.amount),
      expenseDate: dayjs(row.expenseDate).format('YYYY-MM-DD'),
      paymentMethod: row.paymentMethod,
      vendorName: row.vendorName || '',
      notes: row.notes || '',
    });
    setBillFile(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== '') fd.append(k, v);
      });
      if (billFile) fd.append('bill', billFile);

      if (editing) {
        await api.put(`/expenses/${editing.id}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Expense updated');
      } else {
        await api.post('/expenses', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Expense recorded');
      }
      setModalOpen(false);
      fetchExpenses();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await api.delete(`/expenses/${deleteTarget.id}`);
      toast.success('Expense deleted');
      setDeleteTarget(null);
      fetchExpenses();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'expenseCode',
      label: 'ID',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.expenseCode}</span>,
    },
    { key: 'category', label: 'Category', render: (r) => r.category?.name },
    {
      key: 'description',
      label: 'Description',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.description}</p>
          {r.vendorName && <p className="text-xs text-slate-500">Vendor: {r.vendorName}</p>}
        </div>
      ),
    },
    { key: 'expenseDate', label: 'Date', render: (r) => formatDate(r.expenseDate) },
    { key: 'paymentMethod', label: 'Method', render: (r) => r.paymentMethod.replace(/_/g, ' ') },
    {
      key: 'amount',
      label: 'Amount',
      render: (r) => <span className="font-semibold text-red-600">{formatCurrency(r.amount)}</span>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          {r.billFilePath && (
            <a
              href={r.billFilePath}
              target="_blank"
              rel="noreferrer"
              className="p-1.5 text-slate-500 hover:text-[#17243A] rounded"
              title="View Bill"
            >
              <Paperclip className="w-4 h-4" />
            </a>
          )}
          <button type="button" onClick={() => openEdit(r)} className="p-1.5 text-slate-500 hover:text-[#17243A] rounded">
            <Edit2 className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => setDeleteTarget(r)} className="p-1.5 text-slate-400 hover:text-red-600 rounded">
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search description or vendor..." className="w-60" />
          <FilterDropdown
            label="Category"
            value={categoryFilter}
            onChange={(v) => { setCategoryFilter(v); setPage(1); }}
            allLabel="All Categories"
            options={categories.map((c) => ({ value: String(c.id), label: c.name }))}
          />
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg" />
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg" />
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]"
        >
          <Plus className="w-4 h-4" /> Add Expense
        </button>
      </div>

      {/* Category Summary Chart */}
      {meta?.categorySummary?.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col justify-center">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">Filtered Total Expenses</p>
            <p className="text-3xl font-bold text-[#17243A] mt-2">{formatCurrency(meta.totalAmount)}</p>
            <p className="text-xs text-slate-500 mt-1">{meta.total} expense entries</p>
          </div>
          <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-[#17243A] mb-3">Category-wise Breakdown</h3>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={meta.categorySummary}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="category" tick={{ fontSize: 11, fill: '#64748B' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                  <Tooltip formatter={(val) => formatCurrency(val)} />
                  <Bar dataKey="amount" fill="#17243A" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      <DataTable
        columns={columns}
        data={expenses}
        loading={loading}
        meta={meta}
        onPageChange={setPage}
        emptyTitle="No expenses found"
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Expense' : 'Record Expense'}>
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Category" required>
            <select
              required
              className={inputClass}
              value={form.categoryId}
              onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
            >
              <option value="">-- Select Category --</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Amount (₹)" required>
            <input
              type="number"
              required
              min={1}
              step="0.01"
              className={inputClass}
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </FormField>
          <FormField label="Description" required className="sm:col-span-2">
            <input
              type="text"
              required
              className={inputClass}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </FormField>
          <FormField label="Expense Date" required>
            <input
              type="date"
              required
              className={inputClass}
              value={form.expenseDate}
              onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
            />
          </FormField>
          <FormField label="Payment Method" required>
            <select
              className={inputClass}
              value={form.paymentMethod}
              onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
            >
              <option value="UPI">UPI</option>
              <option value="CASH">Cash</option>
              <option value="BANK_TRANSFER">Bank Transfer</option>
              <option value="OTHER">Other</option>
            </select>
          </FormField>
          <FormField label="Vendor Name">
            <input
              type="text"
              className={inputClass}
              value={form.vendorName}
              onChange={(e) => setForm({ ...form, vendorName: e.target.value })}
            />
          </FormField>
          <FormField label="Bill Attachment (Image/PDF)">
            <input
              type="file"
              accept="image/*,application/pdf"
              className="text-xs text-slate-600"
              onChange={(e) => setBillFile(e.target.files[0])}
            />
          </FormField>
          <FormField label="Notes" className="sm:col-span-2">
            <textarea
              rows={2}
              className={inputClass}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </FormField>
          <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">
              {saving ? 'Saving...' : 'Save Expense'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Expense"
        message={`Delete expense "${deleteTarget?.description}"?`}
        confirmText="Delete"
        danger
        loading={saving}
      />
    </div>
  );
}
