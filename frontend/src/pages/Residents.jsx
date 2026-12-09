import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import {
  Plus,
  Eye,
  Edit2,
  LogOut as CheckoutIcon,
  Archive,
  FileText,
  Printer,
  IndianRupee,
} from 'lucide-react';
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
import { formatCurrency, formatDate, getErrorMessage } from '../utils/formatters';

const INITIAL_FORM = {
  fullName: '',
  phone: '',
  email: '',
  dateOfBirth: '',
  permanentAddress: '',
  emergencyContact: '',
  parentName: '',
  parentPhone: '',
  idProofType: 'AADHAAR',
  idProofNumber: '',
  joiningDate: dayjs().format('YYYY-MM-DD'),
  expectedCheckoutAt: '',
  monthlyRent: '2800',
  securityDeposit: '0',
  paidFirstMonthRent: true,
  advancePayment: '0',
  paymentMethod: 'CASH',
  bedId: '',
  notes: '',
  enquiryId: '',
};

export default function Residents() {
  const location = useLocation();
  const [residents, setResidents] = useState([]);
  const [meta, setMeta] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [availableBeds, setAvailableBeds] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ACTIVE');
  const [roomFilter, setRoomFilter] = useState('');
  const [page, setPage] = useState(1);

  const [formModal, setFormModal] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(INITIAL_FORM);
  const [idUploadMode, setIdUploadMode] = useState('photo'); // 'photo' | 'pdf'
  const [idFrontPhoto, setIdFrontPhoto] = useState(null);
  const [idBackPhoto, setIdBackPhoto] = useState(null);
  const [idDocument, setIdDocument] = useState(null);

  const [profileModal, setProfileModal] = useState(null);
  const [profileTab, setProfileTab] = useState('overview');

  const [checkoutModal, setCheckoutModal] = useState(null);
  const [checkoutForm, setCheckoutForm] = useState({
    checkoutDate: dayjs().format('YYYY-MM-DD'),
    depositDeduction: '0',
    deductionReason: '',
    refundMethod: 'BANK_TRANSFER',
    transactionReference: '',
    notes: '',
  });

  const [archiveTarget, setArchiveTarget] = useState(null);
  const [rentModal, setRentModal] = useState(null); // { mode: 'single' | 'bulk', resident?: object }
  const [rentForm, setRentForm] = useState({
    newRent: '2800',
    effectiveDate: dayjs().format('YYYY-MM-DD'),
    reason: '',
    updateUnpaidInvoices: true,
  });
  const [saving, setSaving] = useState(false);

  const fetchResidents = async () => {
    setLoading(true);
    try {
      const params = { page, limit: 12 };
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      if (roomFilter) params.roomId = roomFilter;

      const [resList, roomsRes, bedsRes] = await Promise.all([
        api.get('/residents', { params }),
        api.get('/rooms'),
        api.get('/rooms/beds/available'),
      ]);
      setResidents(resList.data.data);
      setMeta(resList.data.meta);
      setRooms(roomsRes.data.data);
      setAvailableBeds(bedsRes.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResidents();
  }, [page, search, statusFilter, roomFilter]);

  // Handle conversion from Enquiry page
  useEffect(() => {
    if (location.state?.fromEnquiry) {
      const enq = location.state.fromEnquiry;
      setEditingId(null);
      setForm({
        ...INITIAL_FORM,
        fullName: enq.name || '',
        phone: enq.phone || '',
        email: enq.email || '',
        joiningDate: enq.expectedJoiningDate
          ? dayjs(enq.expectedJoiningDate).format('YYYY-MM-DD')
          : dayjs().format('YYYY-MM-DD'),
        notes: enq.notes || '',
        enquiryId: String(enq.id),
      });
      setFormModal(true);
      window.history.replaceState({}, document.title);
    }
  }, [location.state]);

  const openAdd = () => {
    setEditingId(null);
    setForm(INITIAL_FORM);
    setIdUploadMode('photo');
    setIdFrontPhoto(null);
    setIdBackPhoto(null);
    setIdDocument(null);
    setFormModal(true);
  };

  const openEdit = (r) => {
    setEditingId(r.id);
    setForm({
      fullName: r.fullName || '',
      phone: r.phone || '',
      email: r.email || '',
      dateOfBirth: r.dateOfBirth ? dayjs(r.dateOfBirth).format('YYYY-MM-DD') : '',
      permanentAddress: r.permanentAddress || '',
      emergencyContact: r.emergencyContact || '',
      parentName: r.parentName || '',
      parentPhone: r.parentPhone || '',
      idProofType: r.idProofType || 'AADHAAR',
      idProofNumber: r.idProofNumber || '',
      joiningDate: r.joiningDate ? dayjs(r.joiningDate).format('YYYY-MM-DD') : '',
      expectedCheckoutAt: r.expectedCheckoutAt ? dayjs(r.expectedCheckoutAt).format('YYYY-MM-DD') : '',
      monthlyRent: String(r.monthlyRent || ''),
      securityDeposit: String(r.securityDeposit || '0'),
      advancePayment: String(r.advancePayment || '0'),
      bedId: '',
      notes: r.notes || '',
      enquiryId: '',
    });
    setIdUploadMode('photo');
    setIdFrontPhoto(null);
    setIdBackPhoto(null);
    setIdDocument(null);
    setFormModal(true);
  };

  const handleSaveResident = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) fd.append(k, v);
      });
      if (idUploadMode === 'pdf') {
        if (idDocument) fd.append('idDocument', idDocument);
      } else {
        if (idFrontPhoto) fd.append('idFrontPhoto', idFrontPhoto);
        if (idBackPhoto) fd.append('idBackPhoto', idBackPhoto);
      }

      if (editingId) {
        await api.put(`/residents/${editingId}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Resident updated');
      } else {
        await api.post('/residents', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        toast.success('Resident admitted successfully');
      }
      setFormModal(false);
      fetchResidents();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openProfile = async (id) => {
    try {
      const res = await api.get(`/residents/${id}`);
      setProfileModal(res.data.data);
      setProfileTab('overview');
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleViewDocument = async (residentId, doc) => {
    try {
      const res = await api.get(`/residents/${residentId}/documents/${doc.id}`, {
        responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      window.open(url, '_blank');
    } catch (err) {
      toast.error('Failed to open document');
    }
  };

  const openCheckout = async (r) => {
    try {
      const res = await api.get(`/residents/${r.id}`);
      setCheckoutModal(res.data.data);
      setCheckoutForm({
        checkoutDate: dayjs().format('YYYY-MM-DD'),
        depositDeduction: '0',
        deductionReason: '',
        refundMethod: 'BANK_TRANSFER',
        transactionReference: '',
        notes: '',
      });
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCheckout = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/residents/${checkoutModal.id}/checkout`, checkoutForm);
      toast.success('Resident checked out & bed released');
      setCheckoutModal(null);
      setProfileModal(null);
      fetchResidents();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    setSaving(true);
    try {
      await api.delete(`/residents/${archiveTarget.id}`);
      toast.success('Resident archived');
      setArchiveTarget(null);
      fetchResidents();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const openChangeRent = (resident = null) => {
    setRentModal(resident ? { mode: 'single', resident } : { mode: 'bulk' });
    setRentForm({
      newRent: resident ? String(resident.monthlyRent) : '2800',
      effectiveDate: dayjs().format('YYYY-MM-DD'),
      reason: '',
      updateUnpaidInvoices: true,
    });
  };

  const handleSaveRentChange = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (rentModal.mode === 'single') {
        await api.post(`/residents/${rentModal.resident.id}/change-rent`, rentForm);
        toast.success(`Rent updated for ${rentModal.resident.fullName}`);
      } else {
        const res = await api.post('/residents/bulk-change-rent', rentForm);
        toast.success(res.data.message);
      }
      setRentModal(null);
      setProfileModal(null);
      fetchResidents();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'residentCode',
      label: 'Resident ID',
      render: (r) => <span className="font-mono text-xs font-semibold text-[#17243A]">{r.residentCode}</span>,
    },
    {
      key: 'fullName',
      label: 'Name & Phone',
      render: (r) => (
        <div>
          <p className="font-medium text-slate-900">{r.fullName}</p>
          <p className="text-xs text-slate-500">{r.phone}</p>
        </div>
      ),
    },
    {
      key: 'room',
      label: 'Room / Bed',
      render: (r) =>
        r.currentBed ? (
          <span className="text-xs font-medium text-slate-700">
            Room {r.currentBed.room?.roomNumber} • {r.currentBed.bedNumber}
          </span>
        ) : (
          <span className="text-xs text-slate-400">Unassigned</span>
        ),
    },
    {
      key: 'monthlyRent',
      label: 'Monthly Rent',
      render: (r) => formatCurrency(r.monthlyRent),
    },
    {
      key: 'securityDeposit',
      label: 'Security Deposit',
      render: (r) => formatCurrency(r.securityDeposit),
    },
    {
      key: 'outstandingRent',
      label: 'Pending Due',
      render: (r) =>
        r.outstandingRent > 0 ? (
          <span className="font-semibold text-red-600">{formatCurrency(r.outstandingRent)}</span>
        ) : (
          <span className="text-emerald-600 text-xs font-medium">Clear</span>
        ),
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
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            type="button"
            onClick={() => openProfile(r.id)}
            className="p-1.5 text-slate-500 hover:text-[#17243A] hover:bg-slate-100 rounded"
            title="View Profile"
          >
            <Eye className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => openEdit(r)}
            className="p-1.5 text-slate-500 hover:text-[#17243A] hover:bg-slate-100 rounded"
            title="Edit"
          >
            <Edit2 className="w-4 h-4" />
          </button>
          {r.status === 'ACTIVE' && (
            <>
              <button
                type="button"
                onClick={() => openChangeRent(r)}
                className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded"
                title="Change Rent"
              >
                <IndianRupee className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => openCheckout(r)}
                className="p-1.5 text-amber-600 hover:bg-amber-50 rounded"
                title="Checkout"
              >
                <CheckoutIcon className="w-4 h-4" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setArchiveTarget(r)}
            className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded"
            title="Archive"
          >
            <Archive className="w-4 h-4" />
          </button>
        </div>
      ),
    },
  ];

  const heldDepositForCheckout =
    checkoutModal?.deposits
      ?.filter((d) => d.status === 'HELD')
      .reduce((s, d) => s + Number(d.amount), 0) || 0;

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
            placeholder="Search name, phone, or ID..."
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
              { value: 'ACTIVE', label: 'Active' },
              { value: 'CHECKED_OUT', label: 'Checked Out' },
            ]}
          />
          <FilterDropdown
            label="Room"
            value={roomFilter}
            onChange={(v) => {
              setRoomFilter(v);
              setPage(1);
            }}
            allLabel="All Rooms"
            options={rooms.map((rm) => ({ value: String(rm.id), label: `Room ${rm.roomNumber}` }))}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => openChangeRent(null)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium border border-slate-300 bg-white text-slate-700 rounded-lg hover:bg-slate-50"
          >
            <IndianRupee className="w-4 h-4" /> Bulk Update Rent
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]"
          >
            <Plus className="w-4 h-4" /> Admit Resident
          </button>
        </div>
      </div>

      <DataTable
        columns={columns}
        data={residents}
        loading={loading}
        meta={meta}
        onPageChange={setPage}
        onRowClick={(r) => openProfile(r.id)}
        emptyTitle="No residents found"
        emptyDescription="Add a resident or adjust your search filters."
      />

      {/* Add / Edit Resident Modal */}
      <Modal
        isOpen={formModal}
        onClose={() => setFormModal(false)}
        title={editingId ? 'Edit Resident' : 'New Resident Admission'}
        maxWidth="max-w-3xl"
      >
        <form onSubmit={handleSaveResident} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Full Name" required>
            <input
              type="text"
              required
              className={inputClass}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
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
          <FormField label="Date of Birth">
            <input
              type="date"
              className={inputClass}
              value={form.dateOfBirth}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
            />
          </FormField>
          <FormField label="Parent / Guardian Name" required>
            <input
              type="text"
              required
              className={inputClass}
              value={form.parentName}
              onChange={(e) => setForm({ ...form, parentName: e.target.value })}
            />
          </FormField>
          <FormField label="Parent / Guardian Phone" required>
            <input
              type="text"
              required
              className={inputClass}
              value={form.parentPhone}
              onChange={(e) => setForm({ ...form, parentPhone: e.target.value })}
            />
          </FormField>
          <FormField label="Emergency Contact" required>
            <input
              type="text"
              required
              className={inputClass}
              value={form.emergencyContact}
              onChange={(e) => setForm({ ...form, emergencyContact: e.target.value })}
            />
          </FormField>
          <FormField label="Joining Date" required>
            <input
              type="date"
              required
              disabled={Boolean(editingId)}
              className={inputClass}
              value={form.joiningDate}
              onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
            />
          </FormField>
          <FormField label="Permanent Address" required className="sm:col-span-2">
            <input
              type="text"
              required
              className={inputClass}
              value={form.permanentAddress}
              onChange={(e) => setForm({ ...form, permanentAddress: e.target.value })}
            />
          </FormField>
          <FormField label="ID Proof Type" required>
            <select
              className={inputClass}
              value={form.idProofType}
              onChange={(e) => setForm({ ...form, idProofType: e.target.value })}
            >
              <option value="AADHAAR">Aadhaar Card</option>
              <option value="PAN">PAN Card</option>
              <option value="PASSPORT">Passport</option>
              <option value="DRIVING_LICENSE">Driving License</option>
              <option value="VOTER_ID">Voter ID</option>
              <option value="OTHER">Other</option>
            </select>
          </FormField>
          <FormField label="ID Proof Upload (Photo or PDF)">
            <div className="space-y-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIdUploadMode('photo');
                    setIdDocument(null);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md border ${
                    idUploadMode === 'photo'
                      ? 'bg-[#17243A] text-white border-[#17243A]'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  Photo (Front &amp; Back)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIdUploadMode('pdf');
                    setIdFrontPhoto(null);
                    setIdBackPhoto(null);
                  }}
                  className={`px-3 py-1 text-xs font-medium rounded-md border ${
                    idUploadMode === 'pdf'
                      ? 'bg-[#17243A] text-white border-[#17243A]'
                      : 'bg-white text-slate-600 border-slate-300'
                  }`}
                >
                  PDF Document
                </button>
              </div>

              {idUploadMode === 'photo' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="block text-[11px] text-slate-500 mb-0.5">Front Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="text-xs text-slate-600 w-full"
                      onChange={(e) => setIdFrontPhoto(e.target.files[0])}
                    />
                  </div>
                  <div>
                    <span className="block text-[11px] text-slate-500 mb-0.5">Back Photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="text-xs text-slate-600 w-full"
                      onChange={(e) => setIdBackPhoto(e.target.files[0])}
                    />
                  </div>
                </div>
              ) : (
                <div className="pt-1">
                  <input
                    type="file"
                    accept="application/pdf"
                    className="text-xs text-slate-600 w-full"
                    onChange={(e) => setIdDocument(e.target.files[0])}
                  />
                </div>
              )}
            </div>
          </FormField>

          {!editingId && (
            <FormField label="Assign Bed (Optional)">
              <select
                className={inputClass}
                value={form.bedId}
                onChange={(e) => {
                  setForm({
                    ...form,
                    bedId: e.target.value,
                  });
                }}
              >
                <option value="">-- Assign Later --</option>
                {availableBeds.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.bedNumber} (Room {b.room.roomNumber} - {b.room.roomType} - {formatCurrency(b.room.monthlyRent)})
                  </option>
                ))}
              </select>
            </FormField>
          )}

          <FormField label="Monthly Rent (₹)" required>
            <input
              type="number"
              required
              min={0}
              className={inputClass}
              value={form.monthlyRent}
              onChange={(e) => setForm({ ...form, monthlyRent: e.target.value })}
            />
          </FormField>

          {!editingId && (
            <>
              <FormField label="Security Deposit (₹)">
                <input
                  type="number"
                  min={0}
                  className={inputClass}
                  value={form.securityDeposit}
                  onChange={(e) => setForm({ ...form, securityDeposit: e.target.value })}
                />
              </FormField>

              <FormField label="Payment Method">
                <select
                  className={inputClass}
                  value={form.paymentMethod}
                  onChange={(e) => setForm({ ...form, paymentMethod: e.target.value })}
                >
                  <option value="CASH">Cash</option>
                  <option value="UPI">UPI</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="OTHER">Other</option>
                </select>
              </FormField>

              <div className="sm:col-span-2 p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                <label className="flex items-center gap-2.5 text-sm font-medium text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.paidFirstMonthRent}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        paidFirstMonthRent: e.target.checked,
                        advancePayment: e.target.checked ? '0' : form.advancePayment,
                      })
                    }
                  />
                  <span>First month&apos;s rent ({formatCurrency(form.monthlyRent)}) paid in full on admission</span>
                </label>

                {!form.paidFirstMonthRent && (
                  <FormField label="Advance / Partial Rent Paid (₹) — Leave 0 if unpaid">
                    <input
                      type="number"
                      min={0}
                      max={form.monthlyRent}
                      className={inputClass}
                      value={form.advancePayment}
                      onChange={(e) => setForm({ ...form, advancePayment: e.target.value })}
                    />
                  </FormField>
                )}
              </div>
            </>
          )}

          <FormField label="Expected Checkout Date">
            <input
              type="date"
              className={inputClass}
              value={form.expectedCheckoutAt}
              onChange={(e) => setForm({ ...form, expectedCheckoutAt: e.target.value })}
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
            <button type="button" onClick={() => setFormModal(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]">
              {saving ? 'Saving...' : editingId ? 'Update Resident' : 'Admit Resident'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Resident Profile Modal */}
      <Modal
        isOpen={Boolean(profileModal)}
        onClose={() => setProfileModal(null)}
        title={`Resident Profile — ${profileModal?.residentCode || ''}`}
        maxWidth="max-w-3xl"
      >
        {profileModal && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
              <div className="flex items-center gap-4">
                {profileModal.profilePhotoUrl ? (
                  <img
                    src={profileModal.profilePhotoUrl}
                    alt={profileModal.fullName}
                    className="w-16 h-16 rounded-full object-cover border border-slate-200"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-full bg-[#17243A] text-white flex items-center justify-center text-xl font-bold">
                    {profileModal.fullName.charAt(0)}
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-lg font-bold text-[#17243A]">{profileModal.fullName}</h4>
                    <StatusBadge status={profileModal.status} />
                  </div>
                  <p className="text-sm text-slate-500">
                    {profileModal.phone} • {profileModal.email || 'No email'}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {profileModal.currentBed
                      ? `Room ${profileModal.currentBed.room?.roomNumber} • Bed ${profileModal.currentBed.bedNumber}`
                      : 'No active bed'}
                  </p>
                </div>
              </div>
              <div className="flex gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  <Printer className="w-3.5 h-3.5" /> Admission Summary
                </button>
                {profileModal.status === 'ACTIVE' && (
                  <button
                    type="button"
                    onClick={() => openCheckout(profileModal)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-amber-600 text-white rounded-lg hover:bg-amber-700"
                  >
                    <CheckoutIcon className="w-3.5 h-3.5" /> Checkout
                  </button>
                )}
              </div>
            </div>

            {/* Tabs */}
            <div className="flex gap-4 border-b border-slate-200 text-sm no-print">
              {['overview', 'payments', 'complaints', 'documents'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setProfileTab(t)}
                  className={`pb-2 capitalize font-medium border-b-2 ${
                    profileTab === t
                      ? 'border-[#17243A] text-[#17243A]'
                      : 'border-transparent text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            {profileTab === 'overview' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  <div><span className="text-slate-500">Joining Date:</span> <strong>{formatDate(profileModal.joiningDate)}</strong></div>
                  <div><span className="text-slate-500">Monthly Rent:</span> <strong>{formatCurrency(profileModal.monthlyRent)}</strong></div>
                  <div><span className="text-slate-500">Security Deposit:</span> <strong>{formatCurrency(profileModal.securityDeposit)}</strong></div>
                  <div><span className="text-slate-500">Outstanding Rent:</span> <strong className="text-red-600">{formatCurrency(profileModal.outstandingRent)}</strong></div>
                  <div><span className="text-slate-500">Parent/Guardian:</span> <strong>{profileModal.parentName} ({profileModal.parentPhone})</strong></div>
                  <div><span className="text-slate-500">Emergency Contact:</span> <strong>{profileModal.emergencyContact}</strong></div>
                  <div><span className="text-slate-500">ID Proof Type:</span> <strong>{profileModal.idProofType}</strong></div>
                  <div><span className="text-slate-500">Checkout Date:</span> <strong>{formatDate(profileModal.checkoutDate)}</strong></div>
                  <div className="sm:col-span-2"><span className="text-slate-500">Permanent Address:</span> <strong>{profileModal.permanentAddress}</strong></div>
                </div>
                {profileModal.rentRevisions?.length > 0 && (
                  <div className="border-t border-slate-200 pt-3">
                    <h5 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">Rent Revision History</h5>
                    <div className="space-y-1.5 text-xs">
                      {profileModal.rentRevisions.map((rev) => (
                        <div key={rev.id} className="flex justify-between items-center p-2 bg-slate-50 rounded">
                          <span>
                            {formatCurrency(rev.previousRent)} → <strong>{formatCurrency(rev.newRent)}</strong> (Effective {formatDate(rev.effectiveDate)})
                            {rev.reason ? ` • ${rev.reason}` : ''}
                          </span>
                          <span className="text-slate-400">by {rev.changedBy?.fullName}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {profileTab === 'payments' && (
              <div className="space-y-3 max-h-72 overflow-y-auto">
                {profileModal.payments?.length === 0 ? (
                  <p className="text-sm text-slate-500">No payments recorded.</p>
                ) : (
                  profileModal.payments.map((p) => (
                    <div key={p.id} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg text-sm">
                      <div>
                        <p className="font-medium text-slate-800">{p.paymentCode} — {p.category.replace(/_/g, ' ')}</p>
                        <p className="text-xs text-slate-500">{formatDate(p.paymentDate)} • {p.paymentMethod}</p>
                      </div>
                      <span className="font-semibold text-emerald-700">{formatCurrency(p.amount)}</span>
                    </div>
                  ))
                )}
              </div>
            )}

            {profileTab === 'complaints' && (
              <div className="space-y-3 max-h-72 overflow-y-auto">
                {profileModal.complaints?.length === 0 ? (
                  <p className="text-sm text-slate-500">No complaints registered.</p>
                ) : (
                  profileModal.complaints.map((c) => (
                    <div key={c.id} className="p-3 bg-slate-50 rounded-lg text-sm flex justify-between">
                      <div>
                        <p className="font-medium">{c.complaintCode} — {c.category}</p>
                        <p className="text-xs text-slate-600 mt-0.5">{c.description}</p>
                      </div>
                      <StatusBadge status={c.status} />
                    </div>
                  ))
                )}
              </div>
            )}

            {profileTab === 'documents' && (
              <div className="space-y-2">
                {profileModal.documents?.length === 0 ? (
                  <p className="text-sm text-slate-500">No uploaded documents.</p>
                ) : (
                  profileModal.documents.map((doc) => (
                    <div key={doc.id} className="flex items-center justify-between p-3 bg-slate-50 rounded-lg text-sm">
                      <span className="flex items-center gap-2">
                        <FileText className="w-4 h-4 text-slate-500" />
                        {doc.originalName} ({doc.documentType})
                      </span>
                      <button
                        type="button"
                        onClick={() => handleViewDocument(profileModal.id, doc)}
                        className="text-xs font-medium text-[#17243A] hover:underline"
                      >
                        View / Download
                      </button>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Checkout Modal */}
      <Modal
        isOpen={Boolean(checkoutModal)}
        onClose={() => setCheckoutModal(null)}
        title={`Resident Checkout — ${checkoutModal?.fullName || ''}`}
        maxWidth="max-w-lg"
      >
        {checkoutModal && (
          <form onSubmit={handleCheckout} className="space-y-4">
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-sm space-y-1.5">
              <div className="flex justify-between">
                <span className="text-slate-600">Outstanding Rent:</span>
                <strong className={checkoutModal.outstandingRent > 0 ? 'text-red-600' : 'text-emerald-700'}>
                  {formatCurrency(checkoutModal.outstandingRent)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Held Security Deposit:</span>
                <strong>{formatCurrency(heldDepositForCheckout)}</strong>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-1.5">
                <span className="text-slate-700 font-medium">Calculated Deposit Refund:</span>
                <strong className="text-emerald-700">
                  {formatCurrency(Math.max(0, heldDepositForCheckout - (parseFloat(checkoutForm.depositDeduction) || 0)))}
                </strong>
              </div>
            </div>

            <FormField label="Checkout Date" required>
              <input
                type="date"
                required
                className={inputClass}
                value={checkoutForm.checkoutDate}
                onChange={(e) => setCheckoutForm({ ...checkoutForm, checkoutDate: e.target.value })}
              />
            </FormField>
            <FormField label="Deposit Deduction (₹)">
              <input
                type="number"
                min={0}
                max={heldDepositForCheckout}
                className={inputClass}
                value={checkoutForm.depositDeduction}
                onChange={(e) => setCheckoutForm({ ...checkoutForm, depositDeduction: e.target.value })}
              />
            </FormField>
            <FormField label="Deduction Reason">
              <input
                type="text"
                className={inputClass}
                value={checkoutForm.deductionReason}
                onChange={(e) => setCheckoutForm({ ...checkoutForm, deductionReason: e.target.value })}
                placeholder="e.g., Damage repair or unpaid rent adjustment"
              />
            </FormField>
            <FormField label="Refund Method">
              <select
                className={inputClass}
                value={checkoutForm.refundMethod}
                onChange={(e) => setCheckoutForm({ ...checkoutForm, refundMethod: e.target.value })}
              >
                <option value="BANK_TRANSFER">Bank Transfer</option>
                <option value="UPI">UPI</option>
                <option value="CASH">Cash</option>
                <option value="OTHER">Other</option>
              </select>
            </FormField>
            <FormField label="Transaction Reference">
              <input
                type="text"
                className={inputClass}
                value={checkoutForm.transactionReference}
                onChange={(e) => setCheckoutForm({ ...checkoutForm, transactionReference: e.target.value })}
              />
            </FormField>

            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setCheckoutModal(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-amber-600 text-white rounded-lg hover:bg-amber-700">
                {saving ? 'Processing...' : 'Complete Checkout'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleArchive}
        title="Archive Resident"
        message={`Archive ${archiveTarget?.fullName}? Historical payments and invoices will be preserved. Residents currently occupying a bed must be checked out first.`}
        confirmText="Archive"
        danger
        loading={saving}
      />

      {/* Change Rent Modal (Single or Bulk) */}
      <Modal
        isOpen={Boolean(rentModal)}
        onClose={() => setRentModal(null)}
        title={
          rentModal?.mode === 'single'
            ? `Change Rent — ${rentModal.resident?.fullName}`
            : 'Bulk Update Monthly Rent (All Active Residents)'
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveRentChange} className="space-y-4">
          {rentModal?.mode === 'single' && (
            <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-lg">
              Current Monthly Rent: <strong>{formatCurrency(rentModal.resident?.monthlyRent)}</strong>
            </p>
          )}
          <FormField label="New Monthly Rent (₹)" required>
            <input
              type="number"
              required
              min={0}
              className={inputClass}
              value={rentForm.newRent}
              onChange={(e) => setRentForm({ ...rentForm, newRent: e.target.value })}
            />
          </FormField>
          <FormField label="Effective From Date" required>
            <input
              type="date"
              required
              className={inputClass}
              value={rentForm.effectiveDate}
              onChange={(e) => setRentForm({ ...rentForm, effectiveDate: e.target.value })}
            />
          </FormField>
          <FormField label="Reason / Note">
            <input
              type="text"
              className={inputClass}
              value={rentForm.reason}
              onChange={(e) => setRentForm({ ...rentForm, reason: e.target.value })}
              placeholder="e.g., Monthly rent revision"
            />
          </FormField>
          <label className="flex items-start gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={rentForm.updateUnpaidInvoices}
              onChange={(e) => setRentForm({ ...rentForm, updateUnpaidInvoices: e.target.checked })}
              className="mt-0.5"
            />
            <span>
              Automatically update unpaid/pending rent invoices on or after this effective date (Dashboard &amp; Reports will reflect immediately)
            </span>
          </label>
          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setRentModal(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]">
              {saving ? 'Updating...' : 'Apply Rent Change'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
