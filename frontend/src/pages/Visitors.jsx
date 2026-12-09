import { useEffect, useState } from 'react';
import { Plus, LogOut } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import DataTable from '../components/ui/DataTable';
import SearchBar from '../components/ui/SearchBar';
import FilterDropdown from '../components/ui/FilterDropdown';
import Modal from '../components/ui/Modal';
import FormField, { inputClass } from '../components/ui/FormField';
import { formatDateTime, getErrorMessage } from '../utils/formatters';

export default function Visitors() {
  const [visitors, setVisitors] = useState([]);
  const [residents, setResidents] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [residentFilter, setResidentFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    visitorName: '',
    phone: '',
    residentId: '',
    purpose: '',
    notes: '',
  });
  const [saving, setSaving] = useState(false);

  const fetchVisitors = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 12 };
      if (search) params.search = search;
      if (dateFilter) params.date = dateFilter;
      if (residentFilter) params.residentId = residentFilter;

      const [visRes, resRes] = await Promise.all([
        api.get('/visitors', { params }),
        api.get('/residents', { params: { status: 'ACTIVE', limit: 100 } }),
      ]);
      setVisitors(visRes.data.data);
      setMeta(visRes.data.meta);
      setResidents(resRes.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVisitors();
  }, [page, search, dateFilter, residentFilter]);

  const handleRegister = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/visitors', form);
      toast.success('Visitor entry recorded');
      setModalOpen(false);
      setForm({ visitorName: '', phone: '', residentId: '', purpose: '', notes: '' });
      fetchVisitors();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleMarkExit = async (id) => {
    try {
      await api.patch(`/visitors/${id}/exit`, {});
      toast.success('Visitor exit recorded');
      fetchVisitors();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const columns = [
    {
      key: 'visitorName',
      label: 'Visitor',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.visitorName}</p>
          <p className="text-xs text-slate-500">{r.phone}</p>
        </div>
      ),
    },
    {
      key: 'resident',
      label: 'Visiting Resident',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-800">{r.resident?.fullName}</p>
          <p className="text-xs text-slate-500">
            Room {r.resident?.currentBed?.room?.roomNumber || '—'}
          </p>
        </div>
      ),
    },
    { key: 'purpose', label: 'Purpose' },
    { key: 'entryTime', label: 'Entry Time', render: (r) => formatDateTime(r.entryTime) },
    {
      key: 'exitTime',
      label: 'Exit Time',
      render: (r) =>
        r.exitTime ? (
          formatDateTime(r.exitTime)
        ) : (
          <span className="text-xs font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full border border-amber-200">
            Inside
          </span>
        ),
    },
    {
      key: 'actions',
      label: 'Action',
      render: (r) =>
        !r.exitTime && (
          <button
            type="button"
            onClick={() => handleMarkExit(r.id)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-[#17243A] text-white rounded-md hover:bg-[#1E2F4D]"
          >
            <LogOut className="w-3.5 h-3.5" /> Mark Exit
          </button>
        ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search visitor or resident..." className="w-60" />
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
          />
          <FilterDropdown
            label="Resident"
            value={residentFilter}
            onChange={(v) => { setResidentFilter(v); setPage(1); }}
            allLabel="All Residents"
            options={residents.map((r) => ({ value: String(r.id), label: r.fullName }))}
          />
        </div>
        <button
          type="button"
          onClick={() => setModalOpen(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]"
        >
          <Plus className="w-4 h-4" /> Register Visitor
        </button>
      </div>

      <DataTable
        columns={columns}
        data={visitors}
        loading={loading}
        meta={meta}
        onPageChange={setPage}
        emptyTitle="No visitor records"
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title="Register Visitor" maxWidth="max-w-lg">
        <form onSubmit={handleRegister} className="space-y-4">
          <FormField label="Visitor Name" required>
            <input type="text" required className={inputClass} value={form.visitorName} onChange={(e) => setForm({ ...form, visitorName: e.target.value })} />
          </FormField>
          <FormField label="Phone Number" required>
            <input type="text" required className={inputClass} value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </FormField>
          <FormField label="Resident Being Visited" required>
            <select required className={inputClass} value={form.residentId} onChange={(e) => setForm({ ...form, residentId: e.target.value })}>
              <option value="">-- Select Resident --</option>
              {residents.map((r) => (
                <option key={r.id} value={r.id}>{r.fullName} ({r.residentCode})</option>
              ))}
            </select>
          </FormField>
          <FormField label="Purpose of Visit" required>
            <input type="text" required className={inputClass} value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} placeholder="e.g., Parent visit, Delivery, Friend" />
          </FormField>
          <FormField label="Notes">
            <input type="text" className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </FormField>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">
              {saving ? 'Recording...' : 'Record Entry'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
