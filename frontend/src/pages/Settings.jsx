import { useEffect, useState } from 'react';
import { Plus, Trash2, Shield } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/ui/Modal';
import FormField, { inputClass } from '../components/ui/FormField';
import { LoadingState } from '../components/ui/StateViews';
import { getErrorMessage } from '../utils/formatters';

export default function Settings() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [hostel, setHostel] = useState({});
  const [logoFile, setLogoFile] = useState(null);
  const [roomTypes, setRoomTypes] = useState([]);
  const [expenseCategories, setExpenseCategories] = useState([]);
  const [complaintCategories, setComplaintCategories] = useState([]);
  const [adminUsers, setAdminUsers] = useState([]);

  const [newRoomType, setNewRoomType] = useState('');
  const [newExpCat, setNewExpCat] = useState('');
  const [newCmpCat, setNewCmpCat] = useState('');

  const [userModal, setUserModal] = useState(false);
  const [userForm, setUserForm] = useState({ fullName: '', email: '', phone: '', password: '', role: 'ADMIN' });
  const [saving, setSaving] = useState(false);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const res = await api.get('/settings');
      const d = res.data.data;
      setHostel(d.hostel || {});
      setRoomTypes(d.roomTypes || []);
      setExpenseCategories(d.expenseCategories || []);
      setComplaintCategories(d.complaintCategories || []);

      if (user?.role === 'OWNER') {
        const usersRes = await api.get('/auth/users');
        setAdminUsers(usersRes.data.data || []);
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  const handleSaveHostel = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      [
        'hostelName',
        'address',
        'contactNumber',
        'email',
        'defaultMonthlyRent',
        'paymentDueDay',
        'lateFeeEnabled',
        'lateFeeAmount',
        'lateFeeGraceDays',
        'currencySymbol',
      ].forEach((k) => {
        if (hostel[k] !== undefined && hostel[k] !== null) fd.append(k, hostel[k]);
      });
      if (logoFile) fd.append('logo', logoFile);

      await api.put('/settings/hostel', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Hostel settings saved');
      fetchSettings();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const addCategoryItem = async (endpoint, name, setter) => {
    if (!name.trim()) return;
    try {
      await api.post(endpoint, { name: name.trim() });
      setter('');
      toast.success('Added');
      fetchSettings();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const deleteCategoryItem = async (endpoint, id) => {
    try {
      await api.delete(`${endpoint}/${id}`);
      toast.success('Deleted');
      fetchSettings();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/auth/users', userForm);
      toast.success('Admin account created');
      setUserModal(false);
      setUserForm({ fullName: '', email: '', phone: '', password: '', role: 'ADMIN' });
      fetchSettings();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleUser = async (id) => {
    try {
      await api.patch(`/auth/users/${id}/toggle-status`);
      toast.success('Account status updated');
      fetchSettings();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading) return <LoadingState />;

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Hostel Details & Billing Configuration */}
      <form onSubmit={handleSaveHostel} className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-5">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="text-base font-semibold text-[#17243A]">Hostel Profile & Billing Rules</h2>
          {hostel.logoPath && (
            <img src={hostel.logoPath} alt="Hostel Logo" className="h-10 object-contain rounded" />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Hostel Name" required>
            <input type="text" required className={inputClass} value={hostel.hostelName || ''} onChange={(e) => setHostel({ ...hostel, hostelName: e.target.value })} />
          </FormField>
          <FormField label="Contact Number" required>
            <input type="text" required className={inputClass} value={hostel.contactNumber || ''} onChange={(e) => setHostel({ ...hostel, contactNumber: e.target.value })} />
          </FormField>
          <FormField label="Email" required>
            <input type="email" required className={inputClass} value={hostel.email || ''} onChange={(e) => setHostel({ ...hostel, email: e.target.value })} />
          </FormField>
          <FormField label="Hostel Logo (Optional)">
            <input type="file" accept="image/*" className="text-xs text-slate-600" onChange={(e) => setLogoFile(e.target.files[0])} />
          </FormField>
          <FormField label="Address" className="sm:col-span-2">
            <input type="text" className={inputClass} value={hostel.address || ''} onChange={(e) => setHostel({ ...hostel, address: e.target.value })} />
          </FormField>
          <FormField label="Default Monthly Rent (₹)">
            <input type="number" className={inputClass} value={hostel.defaultMonthlyRent || ''} onChange={(e) => setHostel({ ...hostel, defaultMonthlyRent: e.target.value })} />
          </FormField>
          <FormField label="Payment Due Day of Month (1-28)">
            <input type="number" min={1} max={28} className={inputClass} value={hostel.paymentDueDay || 5} onChange={(e) => setHostel({ ...hostel, paymentDueDay: e.target.value })} />
          </FormField>
          <FormField label="Late Fee Amount (₹)">
            <input type="number" className={inputClass} value={hostel.lateFeeAmount || 0} onChange={(e) => setHostel({ ...hostel, lateFeeAmount: e.target.value })} />
          </FormField>
          <FormField label="Late Fee Grace Days">
            <input type="number" className={inputClass} value={hostel.lateFeeGraceDays || 0} onChange={(e) => setHostel({ ...hostel, lateFeeGraceDays: e.target.value })} />
          </FormField>
        </div>

        <div className="flex items-center justify-between pt-2">
          <label className="inline-flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={Boolean(hostel.lateFeeEnabled)}
              onChange={(e) => setHostel({ ...hostel, lateFeeEnabled: e.target.checked })}
            />
            Enable Late Fee Tracking
          </label>
          <button type="submit" disabled={saving} className="px-5 py-2 text-sm font-medium bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]">
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Master Categories */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Room Types */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#17243A] mb-3">Room Types</h3>
          <div className="flex gap-2 mb-3">
            <input type="text" placeholder="Add room type..." className={inputClass} value={newRoomType} onChange={(e) => setNewRoomType(e.target.value)} />
            <button type="button" onClick={() => addCategoryItem('/settings/room-types', newRoomType, setNewRoomType)} className="px-3 bg-[#17243A] text-white rounded-lg">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-1.5 text-sm">
            {roomTypes.map((rt) => (
              <div key={rt.id} className="flex justify-between items-center px-2.5 py-1.5 bg-slate-50 rounded">
                <span>{rt.name}</span>
                {user?.role === 'OWNER' && (
                  <button type="button" onClick={() => deleteCategoryItem('/settings/room-types', rt.id)} className="text-slate-400 hover:text-red-600">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Expense Categories */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#17243A] mb-3">Expense Categories</h3>
          <div className="flex gap-2 mb-3">
            <input type="text" placeholder="Add category..." className={inputClass} value={newExpCat} onChange={(e) => setNewExpCat(e.target.value)} />
            <button type="button" onClick={() => addCategoryItem('/settings/expense-categories', newExpCat, setNewExpCat)} className="px-3 bg-[#17243A] text-white rounded-lg">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-1.5 text-sm max-h-56 overflow-y-auto">
            {expenseCategories.map((ec) => (
              <div key={ec.id} className="flex justify-between items-center px-2.5 py-1.5 bg-slate-50 rounded">
                <span>{ec.name}</span>
                {user?.role === 'OWNER' && (
                  <button type="button" onClick={() => deleteCategoryItem('/settings/expense-categories', ec.id)} className="text-slate-400 hover:text-red-600">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Complaint Categories */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#17243A] mb-3">Complaint Categories</h3>
          <div className="flex gap-2 mb-3">
            <input type="text" placeholder="Add category..." className={inputClass} value={newCmpCat} onChange={(e) => setNewCmpCat(e.target.value)} />
            <button type="button" onClick={() => addCategoryItem('/settings/complaint-categories', newCmpCat, setNewCmpCat)} className="px-3 bg-[#17243A] text-white rounded-lg">
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <div className="space-y-1.5 text-sm max-h-56 overflow-y-auto">
            {complaintCategories.map((cc) => (
              <div key={cc.id} className="flex justify-between items-center px-2.5 py-1.5 bg-slate-50 rounded">
                <span>{cc.name}</span>
                {user?.role === 'OWNER' && (
                  <button type="button" onClick={() => deleteCategoryItem('/settings/complaint-categories', cc.id)} className="text-slate-400 hover:text-red-600">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Admin Accounts Management (Owner Only) */}
      {user?.role === 'OWNER' && (
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-[#17243A] flex items-center gap-2">
              <Shield className="w-4 h-4" /> Admin Accounts Management
            </h3>
            <button
              type="button"
              onClick={() => setUserModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#17243A] text-white rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" /> Add Admin User
            </button>
          </div>
          <div className="divide-y divide-slate-100 text-sm">
            {adminUsers.map((u) => (
              <div key={u.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-medium text-slate-900">
                    {u.fullName} <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-700 ml-1">{u.role}</span>
                  </p>
                  <p className="text-xs text-slate-500">{u.email} • {u.phone || 'No phone'}</p>
                </div>
                {u.id !== user.id && (
                  <button
                    type="button"
                    onClick={() => handleToggleUser(u.id)}
                    className={`px-3 py-1 text-xs font-medium rounded-lg border ${
                      u.isActive ? 'border-red-200 text-red-600 hover:bg-red-50' : 'border-emerald-200 text-emerald-700 hover:bg-emerald-50'
                    }`}
                  >
                    {u.isActive ? 'Deactivate' : 'Activate'}
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <Modal isOpen={userModal} onClose={() => setUserModal(false)} title="Create Admin Account" maxWidth="max-w-md">
        <form onSubmit={handleCreateAdmin} className="space-y-4">
          <FormField label="Full Name" required>
            <input type="text" required className={inputClass} value={userForm.fullName} onChange={(e) => setUserForm({ ...userForm, fullName: e.target.value })} />
          </FormField>
          <FormField label="Email" required>
            <input type="email" required className={inputClass} value={userForm.email} onChange={(e) => setUserForm({ ...userForm, email: e.target.value })} />
          </FormField>
          <FormField label="Phone">
            <input type="text" className={inputClass} value={userForm.phone} onChange={(e) => setUserForm({ ...userForm, phone: e.target.value })} />
          </FormField>
          <FormField label="Password" required>
            <input type="password" required minLength={6} className={inputClass} value={userForm.password} onChange={(e) => setUserForm({ ...userForm, password: e.target.value })} />
          </FormField>
          <FormField label="Role" required>
            <select className={inputClass} value={userForm.role} onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}>
              <option value="ADMIN">Admin</option>
              <option value="OWNER">Owner</option>
            </select>
          </FormField>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setUserModal(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">Create</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
