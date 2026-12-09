import { useEffect, useState } from 'react';
import { Plus, Edit2, ArrowUpDown, AlertTriangle } from 'lucide-react';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import api from '../services/api';
import DataTable from '../components/ui/DataTable';
import SearchBar from '../components/ui/SearchBar';
import FilterDropdown from '../components/ui/FilterDropdown';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import FormField, { inputClass } from '../components/ui/FormField';
import { formatCurrency, getErrorMessage } from '../utils/formatters';

const CATEGORIES = [
  'Beds',
  'Mattresses',
  'Pillows',
  'Fans',
  'Lights',
  'Tables',
  'Chairs',
  'Cupboards',
  'Other equipment',
];

export default function Inventory() {
  const [items, setItems] = useState([]);
  const [rooms, setRooms] = useState([]);
  const [meta, setMeta] = useState(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [roomFilter, setRoomFilter] = useState('');
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    itemName: '',
    category: 'Beds',
    quantity: 1,
    minStockLevel: 2,
    purchaseDate: dayjs().format('YYYY-MM-DD'),
    purchasePrice: '',
    roomId: '',
    locationLabel: 'Store Room',
    condition: 'GOOD',
    notes: '',
  });

  const [txnModal, setTxnModal] = useState(null);
  const [txnForm, setTxnForm] = useState({ type: 'ADJUSTMENT', quantityDelta: 1, notes: '' });
  const [saving, setSaving] = useState(false);

  const fetchInventory = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 12 };
      if (search) params.search = search;
      if (categoryFilter) params.category = categoryFilter;
      if (roomFilter) params.roomId = roomFilter;

      const [invRes, roomRes] = await Promise.all([
        api.get('/inventory', { params }),
        api.get('/rooms'),
      ]);
      setItems(invRes.data.data);
      setMeta(invRes.data.meta);
      setRooms(roomRes.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, [page, search, categoryFilter, roomFilter]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      itemName: '',
      category: 'Beds',
      quantity: 1,
      minStockLevel: 2,
      purchaseDate: dayjs().format('YYYY-MM-DD'),
      purchasePrice: '',
      roomId: '',
      locationLabel: 'Store Room',
      condition: 'GOOD',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditing(row);
    setForm({
      itemName: row.itemName,
      category: row.category,
      quantity: row.quantity,
      minStockLevel: row.minStockLevel,
      purchaseDate: row.purchaseDate ? dayjs(row.purchaseDate).format('YYYY-MM-DD') : '',
      purchasePrice: row.purchasePrice ? String(row.purchasePrice) : '',
      roomId: row.roomId ? String(row.roomId) : '',
      locationLabel: row.locationLabel || '',
      condition: row.condition,
      notes: row.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await api.put(`/inventory/${editing.id}`, form);
        toast.success('Item updated');
      } else {
        await api.post('/inventory', form);
        toast.success('Inventory item added');
      }
      setModalOpen(false);
      fetchInventory();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTxn = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/inventory/${txnModal.id}/transaction`, txnForm);
      toast.success('Stock updated');
      setTxnModal(null);
      fetchInventory();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'itemCode',
      label: 'Item ID',
      render: (r) => <span className="font-mono text-xs font-semibold">{r.itemCode}</span>,
    },
    { key: 'itemName', label: 'Item Name', render: (r) => <span className="font-medium text-slate-900">{r.itemName}</span> },
    { key: 'category', label: 'Category' },
    {
      key: 'location',
      label: 'Room / Location',
      render: (r) => (r.room ? `Room ${r.room.roomNumber}` : r.locationLabel || '—'),
    },
    {
      key: 'quantity',
      label: 'Quantity',
      render: (r) => (
        <span className="inline-flex items-center gap-1.5 font-semibold">
          {r.quantity}
          {r.quantity <= r.minStockLevel && (
            <span className="text-[11px] font-medium text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 inline-flex items-center gap-0.5">
              <AlertTriangle className="w-3 h-3" /> Low
            </span>
          )}
        </span>
      ),
    },
    { key: 'purchasePrice', label: 'Unit Price', render: (r) => (r.purchasePrice ? formatCurrency(r.purchasePrice) : '—') },
    { key: 'condition', label: 'Condition', render: (r) => <StatusBadge status={r.condition} /> },
    {
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => {
              setTxnModal(r);
              setTxnForm({ type: 'DAMAGED', quantityDelta: 1, notes: '' });
            }}
            className="p-1.5 text-slate-500 hover:text-[#17243A] hover:bg-slate-100 rounded"
            title="Adjust / Mark Damaged or Disposed"
          >
            <ArrowUpDown className="w-4 h-4" />
          </button>
          <button type="button" onClick={() => openEdit(r)} className="p-1.5 text-slate-500 hover:text-[#17243A] hover:bg-slate-100 rounded">
            <Edit2 className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBar value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search item name or code..." className="w-60" />
          <FilterDropdown
            label="Category"
            value={categoryFilter}
            onChange={(v) => { setCategoryFilter(v); setPage(1); }}
            allLabel="All Categories"
            options={CATEGORIES.map((c) => ({ value: c, label: c }))}
          />
          <FilterDropdown
            label="Room"
            value={roomFilter}
            onChange={(v) => { setRoomFilter(v); setPage(1); }}
            allLabel="All Locations"
            options={rooms.map((rm) => ({ value: String(rm.id), label: `Room ${rm.roomNumber}` }))}
          />
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]"
        >
          <Plus className="w-4 h-4" /> Add Asset
        </button>
      </div>

      <DataTable
        columns={columns}
        data={items}
        loading={loading}
        meta={meta}
        onPageChange={setPage}
        emptyTitle="No inventory items found"
      />

      <Modal isOpen={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Edit Inventory Item' : 'Add Inventory Item'}>
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Item Name" required>
            <input type="text" required className={inputClass} value={form.itemName} onChange={(e) => setForm({ ...form, itemName: e.target.value })} />
          </FormField>
          <FormField label="Category" required>
            <select className={inputClass} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </FormField>
          {!editing && (
            <FormField label="Initial Quantity" required>
              <input type="number" required min={0} className={inputClass} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} />
            </FormField>
          )}
          <FormField label="Low Stock Alert Threshold">
            <input type="number" min={0} className={inputClass} value={form.minStockLevel} onChange={(e) => setForm({ ...form, minStockLevel: e.target.value })} />
          </FormField>
          <FormField label="Room (Optional)">
            <select className={inputClass} value={form.roomId} onChange={(e) => setForm({ ...form, roomId: e.target.value })}>
              <option value="">-- Store / Common Area --</option>
              {rooms.map((rm) => <option key={rm.id} value={rm.id}>Room {rm.roomNumber}</option>)}
            </select>
          </FormField>
          <FormField label="Location Label">
            <input type="text" className={inputClass} value={form.locationLabel} onChange={(e) => setForm({ ...form, locationLabel: e.target.value })} />
          </FormField>
          <FormField label="Purchase Date">
            <input type="date" className={inputClass} value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} />
          </FormField>
          <FormField label="Purchase Price (₹)">
            <input type="number" min={0} className={inputClass} value={form.purchasePrice} onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })} />
          </FormField>
          <FormField label="Condition">
            <select className={inputClass} value={form.condition} onChange={(e) => setForm({ ...form, condition: e.target.value })}>
              <option value="NEW">New</option>
              <option value="GOOD">Good</option>
              <option value="FAIR">Fair</option>
              <option value="DAMAGED">Damaged</option>
              <option value="DISPOSED">Disposed</option>
            </select>
          </FormField>
          <FormField label="Notes" className="sm:col-span-2">
            <textarea rows={2} className={inputClass} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </FormField>
          <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">Save</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={Boolean(txnModal)} onClose={() => setTxnModal(null)} title={`Update Stock — ${txnModal?.itemName}`} maxWidth="max-w-md">
        <form onSubmit={handleTxn} className="space-y-4">
          <FormField label="Transaction Type" required>
            <select className={inputClass} value={txnForm.type} onChange={(e) => setTxnForm({ ...txnForm, type: e.target.value })}>
              <option value="PURCHASE">Add Stock (Purchase)</option>
              <option value="ADJUSTMENT">Manual Adjustment (+/-)</option>
              <option value="DAMAGED">Record Damaged (Deducts)</option>
              <option value="DISPOSED">Record Disposed (Deducts)</option>
            </select>
          </FormField>
          <FormField label="Quantity" required>
            <input type="number" required className={inputClass} value={txnForm.quantityDelta} onChange={(e) => setTxnForm({ ...txnForm, quantityDelta: parseInt(e.target.value, 10) })} />
          </FormField>
          <FormField label="Notes">
            <input type="text" className={inputClass} value={txnForm.notes} onChange={(e) => setTxnForm({ ...txnForm, notes: e.target.value })} />
          </FormField>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setTxnModal(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">Apply</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
