import { useEffect, useState } from 'react';
import { Plus, Edit2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import DataTable from '../components/ui/DataTable';
import SearchBar from '../components/ui/SearchBar';
import FilterDropdown from '../components/ui/FilterDropdown';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import FormField, { inputClass } from '../components/ui/FormField';
import { formatDate, getErrorMessage } from '../utils/formatters';

export default function Complaints() {
  const [complaints, setComplaints] = useState([]);
  const [residents, setResidents] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [page, setPage] = useState(1);

  const [addModal, setAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    residentId: '',
    roomId: '',
    category: 'Electricity',
    description: '',
    priority: 'MEDIUM',
  });
  const [photo, setPhoto] = useState(null);

  const [editModal, setEditModal] = useState(null);
  const [editForm, setEditForm] = useState({
    status: 'NEW',
    priority: 'MEDIUM',
    resolutionDetails: '',
  });
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 12 };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;

      const [cmpRes, resRes, roomRes, setRes] = await Promise.all([
        api.get('/complaints', { params }),
        api.get('/residents', { params: { status: 'ACTIVE', limit: 100 } }),
        api.get('/rooms'),
        api.get('/settings'),
      ]);
      setComplaints(cmpRes.data.data);
      setMeta(cmpRes.data.meta);
      setResidents(resRes.data.data);
      setRooms(roomRes.data.data);
      setCategories(setRes.data.data.complaintCategories || []);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [page, search, statusFilter, priorityFilter]);

  const handleAdd = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(addForm).forEach(([k, v]) => {
        if (v !== '') fd.append(k, v);
      });
      if (photo) fd.append('photo', photo);
      await api.post('/complaints', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Complaint registered');
      setAddModal(false);
      setPhoto(null);
      fetchData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (row) => {
    setEditModal(row);
    setEditForm({
      status: row.status,
      priority: row.priority,
      resolutionDetails: row.resolutionDetails || '',
    });
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put(`/complaints/${editModal.id}`, editForm);
      toast.success('Complaint updated');
      setEditModal(null);
      fetchData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'complaintCode',
      label: 'ID',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.complaintCode}</span>,
    },
    {
      key: 'resident',
      label: 'Resident & Room',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.resident?.fullName || 'Hostel / Room Maintenance'}</p>
          <p className="text-xs text-slate-500">Room {r.room?.roomNumber || '—'}</p>
        </div>
      ),
    },
    { key: 'category', label: 'Category' },
    {
      key: 'description',
      label: 'Issue',
      render: (r) => <p className="max-w-xs truncate">{r.description}</p>,
    },
    { key: 'complaintDate', label: 'Date', render: (r) => formatDate(r.complaintDate) },
    { key: 'priority', label: 'Priority', render: (r) => <StatusBadge status={r.priority} /> },
    { key: 'status', label: 'Status', render: (r) => <StatusBadge status={r.status} /> },
    {
      key: 'actions',
      label: 'Update',
      render: (r) => (
        <button
          type="button"
          onClick={() => openEdit(r)}
          className="p-1.5 text-slate-500 hover:text-[#17243A] hover:bg-slate-100 rounded"
        >
          <Edit2 className="w-4 h-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search ID, resident, issue..." className="w-60" />
          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={(v) => { setStatusFilter(v); setPage(1); }}
            allLabel="All Statuses"
            options={[
              { value: 'NEW', label: 'New' },
              { value: 'IN_PROGRESS', label: 'In Progress' },
              { value: 'RESOLVED', label: 'Resolved' },
              { value: 'CLOSED', label: 'Closed' },
            ]}
          />
          <FilterDropdown
            label="Priority"
            value={priorityFilter}
            onChange={(v) => { setPriorityFilter(v); setPage(1); }}
            allLabel="All Priorities"
            options={[
              { value: 'LOW', label: 'Low' },
              { value: 'MEDIUM', label: 'Medium' },
              { value: 'HIGH', label: 'High' },
              { value: 'URGENT', label: 'Urgent' },
            ]}
          />
        </div>
        <button
          type="button"
          onClick={() => setAddModal(true)}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]"
        >
          <Plus className="w-4 h-4" /> Register Complaint
        </button>
      </div>

      <DataTable
        columns={columns}
        data={complaints}
        loading={loading}
        meta={meta}
        onPageChange={setPage}
        emptyTitle="No complaints found"
      />

      <Modal isOpen={addModal} onClose={() => setAddModal(false)} title="Register Complaint">
        <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Resident (Optional for room maintenance)">
            <select
              className={inputClass}
              value={addForm.residentId}
              onChange={(e) => {
                const res = residents.find((r) => String(r.id) === e.target.value);
                setAddForm({
                  ...addForm,
                  residentId: e.target.value,
                  roomId: res?.currentBed?.room?.id ? String(res.currentBed.room.id) : addForm.roomId,
                });
              }}
            >
              <option value="">-- General / Room Maintenance --</option>
              {residents.map((r) => (
                <option key={r.id} value={r.id}>{r.fullName} ({r.residentCode})</option>
              ))}
            </select>
          </FormField>
          <FormField label="Room">
            <select
              className={inputClass}
              value={addForm.roomId}
              onChange={(e) => setAddForm({ ...addForm, roomId: e.target.value })}
            >
              <option value="">-- Select Room --</option>
              {rooms.map((rm) => (
                <option key={rm.id} value={rm.id}>Room {rm.roomNumber}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Category" required>
            <select
              className={inputClass}
              value={addForm.category}
              onChange={(e) => setAddForm({ ...addForm, category: e.target.value })}
            >
              {categories.length > 0
                ? categories.map((c) => <option key={c.id} value={c.name}>{c.name}</option>)
                : ['Electricity', 'Water', 'Wi-Fi', 'Bathroom', 'Cleaning', 'Furniture', 'Plumbing', 'Other'].map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
            </select>
          </FormField>
          <FormField label="Priority" required>
            <select
              className={inputClass}
              value={addForm.priority}
              onChange={(e) => setAddForm({ ...addForm, priority: e.target.value })}
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="URGENT">Urgent</option>
            </select>
          </FormField>
          <FormField label="Description" required className="sm:col-span-2">
            <textarea
              rows={3}
              required
              className={inputClass}
              value={addForm.description}
              onChange={(e) => setAddForm({ ...addForm, description: e.target.value })}
            />
          </FormField>
          <FormField label="Photo Attachment (Optional)" className="sm:col-span-2">
            <input type="file" accept="image/*" className="text-xs text-slate-600" onChange={(e) => setPhoto(e.target.files[0])} />
          </FormField>
          <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setAddModal(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">
              {saving ? 'Submitting...' : 'Submit Complaint'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(editModal)} onClose={() => setEditModal(null)} title={`Update Complaint — ${editModal?.complaintCode}`} maxWidth="max-w-lg">
        {editModal && (
          <form onSubmit={handleUpdate} className="space-y-4">
            <p className="text-sm text-slate-700 bg-slate-50 p-3 rounded-lg">{editModal.description}</p>
            {editModal.attachments?.length > 0 && (
              <a href={editModal.attachments[0].filePath} target="_blank" rel="noreferrer" className="text-xs text-[#17243A] underline block">
                View Attached Photo
              </a>
            )}
            <div className="grid grid-cols-2 gap-3">
              <FormField label="Status">
                <select className={inputClass} value={editForm.status} onChange={(e) => setEditForm({ ...editForm, status: e.target.value })}>
                  <option value="NEW">New</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="RESOLVED">Resolved</option>
                  <option value="CLOSED">Closed</option>
                </select>
              </FormField>
              <FormField label="Priority">
                <select className={inputClass} value={editForm.priority} onChange={(e) => setEditForm({ ...editForm, priority: e.target.value })}>
                  <option value="LOW">Low</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="HIGH">High</option>
                  <option value="URGENT">Urgent</option>
                </select>
              </FormField>
            </div>
            <FormField label="Resolution Details">
              <textarea
                rows={3}
                className={inputClass}
                value={editForm.resolutionDetails}
                onChange={(e) => setEditForm({ ...editForm, resolutionDetails: e.target.value })}
                placeholder="Notes on work done or resolution..."
              />
            </FormField>
            <div className="flex justify-end gap-3">
              <button type="button" onClick={() => setEditModal(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">Save Update</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
