import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Edit2, Trash2, UserCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import api from '../services/api';
import DataTable from '../components/ui/DataTable';
import SearchBar from '../components/ui/SearchBar';
import FilterDropdown from '../components/ui/FilterDropdown';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import FormField, { inputClass } from '../components/ui/FormField';
import { formatDate, getErrorMessage } from '../utils/formatters';

const INITIAL_FORM = {
  name: '',
  phone: '',
  email: '',
  interestedRoomType: 'Double',
  expectedJoiningDate: '',
  source: 'Walk-in',
  followUpDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
  status: 'NEW',
  notes: '',
};

export default function Enquiries() {
  const navigate = useNavigate();
  const [enquiries, setEnquiries] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchEnquiries = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 12 };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const res = await api.get('/enquiries', { params });
      setEnquiries(res.data.data);
      setMeta(res.data.meta);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEnquiries();
  }, [page, search, statusFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      name: row.name,
      phone: row.phone,
      email: row.email || '',
      interestedRoomType: row.interestedRoomType,
      expectedJoiningDate: row.expectedJoiningDate ? dayjs(row.expectedJoiningDate).format('YYYY-MM-DD') : '',
      source: row.source,
      followUpDate: row.followUpDate ? dayjs(row.followUpDate).format('YYYY-MM-DD') : '',
      status: row.status,
      notes: row.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/enquiries/${editing.id}`, form);
        toast.success('Enquiry updated');
      } else {
        await api.post('/enquiries', form);
        toast.success('Enquiry added');
      }
      setModalOpen(false);
      fetchEnquiries();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      await api.delete(`/enquiries/${deleteTarget.id}`);
      toast.success('Enquiry deleted');
      setDeleteTarget(null);
      fetchEnquiries();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'name',
      label: 'Prospect',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.name}</p>
          <p className="text-xs text-slate-500">{r.phone}</p>
        </div>
      ),
    },
    { key: 'interestedRoomType', label: 'Room Type' },
    { key: 'source', label: 'Source' },
    {
      key: 'followUpDate',
      label: 'Follow-up',
      render: (r) => formatDate(r.followUpDate),
    },
    {
      key: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {r.status !== 'CONVERTED' && r.status !== 'REJECTED' && (
            <button
              type="button"
              onClick={() => navigate('/residents', { state: { fromEnquiry: r } })}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md hover:bg-emerald-100"
              title="Convert to Resident Admission"
            >
              <UserCheck className="w-3.5 h-3.5" /> Convert
            </button>
          )}
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="p-1.5 text-slate-500 hover:text-[#17243A] hover:bg-slate-100 rounded"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setDeleteTarget(r)}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
          >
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
          <SearchBar
            value={search}
            onChange={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="Search name or phone..."
            className="w-64"
          />
          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={(v) => {
              setStatusFilter(v);
              setPage(1);
            }}
            allLabel="All Statuses"
            options={[
              { value: 'NEW', label: 'New' },
              { value: 'CONTACTED', label: 'Contacted' },
              { value: 'INTERESTED', label: 'Interested' },
              { value: 'CONFIRMED', label: 'Confirmed' },
              { value: 'CONVERTED', label: 'Converted' },
              { value: 'REJECTED', label: 'Rejected' },
            ]}
          />
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]"
        >
          <Plus className="w-4 h-4" /> Add Enquiry
        </button>
      </div>

      <DataTable
        columns={columns}
        data={enquiries}
        loading={loading}
        meta={meta}
        onPageChange={setPage}
        emptyTitle="No enquiries found"
        emptyDescription="Add prospective resident enquiries to track follow-ups and conversions."
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Enquiry' : 'New Enquiry'}>
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Full Name" required>
            <input
              type="text"
              required
              className={inputClass}
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </FormField>
          <FormField label="Phone Number" required>
            <input
              type="text"
              required
              className={inputClass}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
            />
          </FormField>
          <FormField label="Email">
            <input
              type="email"
              className={inputClass}
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </FormField>
          <FormField label="Interested Room Type" required>
            <select
              className={inputClass}
              value={form.interestedRoomType}
              onChange={(e) => setForm({ ...form, interestedRoomType: e.target.value })}
            >
              <option value="Single">Single</option>
              <option value="Double">Double</option>
              <option value="Triple">Triple</option>
              <option value="Four Sharing">Four Sharing</option>
            </select>
          </FormField>
          <FormField label="Expected Joining Date">
            <input
              type="date"
              className={inputClass}
              value={form.expectedJoiningDate}
              onChange={(e) => setForm({ ...form, expectedJoiningDate: e.target.value })}
            />
          </FormField>
          <FormField label="Follow-up Date">
            <input
              type="date"
              className={inputClass}
              value={form.followUpDate}
              onChange={(e) => setForm({ ...form, followUpDate: e.target.value })}
            />
          </FormField>
          <FormField label="Source">
            <select
              className={inputClass}
              value={form.source}
              onChange={(e) => setForm({ ...form, source: e.target.value })}
            >
              <option value="Walk-in">Walk-in</option>
              <option value="Phone">Phone</option>
              <option value="Website">Website</option>
              <option value="Referral">Referral</option>
              <option value="Social Media">Social Media</option>
            </select>
          </FormField>
          <FormField label="Status">
            <select
              className={inputClass}
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
            >
              <option value="NEW">New</option>
              <option value="CONTACTED">Contacted</option>
              <option value="INTERESTED">Interested</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="REJECTED">Rejected</option>
            </select>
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
              {saving ? 'Saving...' : 'Save Enquiry'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Enquiry"
        message={`Delete enquiry from ${deleteTarget?.name}?`}
        confirmText="Delete"
        danger
        loading={saving}
      />
    </div>
  );
}
