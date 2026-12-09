import { useEffect, useState } from 'react';
import { Plus, Trash2, CheckCircle2, Circle, Megaphone, BellRing } from 'lucide-react';
import toast from 'react-hot-toast';
import dayjs from 'dayjs';
import api from '../services/api';
import Modal from '../components/ui/Modal';
import StatusBadge from '../components/ui/StatusBadge';
import FormField, { inputClass } from '../components/ui/FormField';
import { LoadingState } from '../components/ui/StateViews';
import { formatCurrency, formatDate, getErrorMessage } from '../utils/formatters';

export default function Notifications() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [annModal, setAnnModal] = useState(false);
  const [annForm, setAnnForm] = useState({
    title: '',
    message: '',
    announcementDate: dayjs().format('YYYY-MM-DD'),
    expiryDate: dayjs().add(7, 'day').format('YYYY-MM-DD'),
  });

  const [remModal, setRemModal] = useState(false);
  const [remForm, setRemForm] = useState({
    title: '',
    description: '',
    dueDate: dayjs().add(1, 'day').format('YYYY-MM-DD'),
    type: 'GENERAL',
  });
  const [saving, setSaving] = useState(false);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const res = await api.get('/notifications');
      setData(res.data.data);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const handleCreateAnnouncement = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/notifications/announcements', annForm);
      toast.success('Announcement created');
      setAnnModal(false);
      setAnnForm({ title: '', message: '', announcementDate: dayjs().format('YYYY-MM-DD'), expiryDate: dayjs().add(7, 'day').format('YYYY-MM-DD') });
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAnnouncement = async (id) => {
    try {
      await api.delete(`/notifications/announcements/${id}`);
      toast.success('Announcement deleted');
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleCreateReminder = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/notifications/reminders', remForm);
      toast.success('Reminder added');
      setRemModal(false);
      setRemForm({ title: '', description: '', dueDate: dayjs().add(1, 'day').format('YYYY-MM-DD'), type: 'GENERAL' });
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleReminder = async (id) => {
    try {
      await api.patch(`/notifications/reminders/${id}/toggle`);
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const deleteReminder = async (id) => {
    try {
      await api.delete(`/notifications/reminders/${id}`);
      fetchAll();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  if (loading || !data) return <LoadingState />;

  const { announcements, reminders, systemAlerts } = data;

  return (
    <div className="space-y-6">
      {/* System Automated Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#17243A] mb-3">Pending Rent Reminders</h3>
          {systemAlerts.rentReminders.length === 0 ? (
            <p className="text-xs text-slate-500">No pending rent dues.</p>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {systemAlerts.rentReminders.map((r) => (
                <div key={r.id} className="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex justify-between items-center">
                  <div>
                    <p className="font-medium text-slate-800">{r.resident?.fullName}</p>
                    <p className="text-slate-500">Due {formatDate(r.dueDate)} • {r.resident?.phone}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-red-600">{formatCurrency(r.outstanding)}</p>
                    <StatusBadge status={r.status} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#17243A] mb-3">Upcoming Checkouts (7 Days)</h3>
          {systemAlerts.checkoutReminders.length === 0 ? (
            <p className="text-xs text-slate-500">No upcoming checkouts.</p>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {systemAlerts.checkoutReminders.map((r) => (
                <div key={r.id} className="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                  <p className="font-medium text-slate-800">{r.fullName}</p>
                  <p className="text-slate-500">
                    Room {r.currentBed?.room?.roomNumber || '—'} • Expected {formatDate(r.expectedCheckoutAt)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <h3 className="text-sm font-semibold text-[#17243A] mb-3">Enquiry Follow-ups Due</h3>
          {systemAlerts.enquiryFollowUps.length === 0 ? (
            <p className="text-xs text-slate-500">No enquiry follow-ups due.</p>
          ) : (
            <div className="space-y-2.5 max-h-60 overflow-y-auto">
              {systemAlerts.enquiryFollowUps.map((e) => (
                <div key={e.id} className="text-xs p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex justify-between items-center">
                  <div>
                    <p className="font-medium text-slate-800">{e.name}</p>
                    <p className="text-slate-500">{e.phone} • {formatDate(e.followUpDate)}</p>
                  </div>
                  <StatusBadge status={e.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Announcements & Internal Admin Reminders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-[#17243A] flex items-center gap-2">
              <Megaphone className="w-4 h-4" /> Announcements
            </h3>
            <button
              type="button"
              onClick={() => setAnnModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#17243A] text-white rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" /> New Announcement
            </button>
          </div>
          <div className="space-y-3">
            {announcements.length === 0 ? (
              <p className="text-sm text-slate-500">No announcements created.</p>
            ) : (
              announcements.map((a) => (
                <div key={a.id} className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/60">
                  <div className="flex justify-between items-start">
                    <h4 className="text-sm font-semibold text-[#17243A]">{a.title}</h4>
                    <button
                      type="button"
                      onClick={() => handleDeleteAnnouncement(a.id)}
                      className="text-slate-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-slate-600 mt-1">{a.message}</p>
                  <p className="text-[11px] text-slate-400 mt-2">
                    Posted {formatDate(a.announcementDate)} • Expires {formatDate(a.expiryDate)}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-base font-semibold text-[#17243A] flex items-center gap-2">
              <BellRing className="w-4 h-4" /> Internal Admin Reminders
            </h3>
            <button
              type="button"
              onClick={() => setRemModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#17243A] text-white rounded-lg"
            >
              <Plus className="w-3.5 h-3.5" /> Add Reminder
            </button>
          </div>
          <div className="space-y-2.5">
            {reminders.length === 0 ? (
              <p className="text-sm text-slate-500">No reminders yet.</p>
            ) : (
              reminders.map((r) => (
                <div key={r.id} className="p-3 rounded-lg border border-slate-200 flex items-start justify-between gap-3">
                  <button type="button" onClick={() => toggleReminder(r.id)} className="mt-0.5 text-[#17243A]">
                    {r.isCompleted ? <CheckCircle2 className="w-4 h-4 text-emerald-600" /> : <Circle className="w-4 h-4" />}
                  </button>
                  <div className="flex-1">
                    <p className={`text-sm font-medium ${r.isCompleted ? 'line-through text-slate-400' : 'text-slate-800'}`}>
                      {r.title}
                    </p>
                    {r.description && <p className="text-xs text-slate-500">{r.description}</p>}
                    <p className="text-[11px] text-slate-400 mt-1">Due: {formatDate(r.dueDate)} • {r.type}</p>
                  </div>
                  <button type="button" onClick={() => deleteReminder(r.id)} className="text-slate-400 hover:text-red-600 p-1">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Modals */}
      <Modal isOpen={annModal} onClose={() => setAnnModal(false)} title="Create Announcement" maxWidth="max-w-md">
        <form onSubmit={handleCreateAnnouncement} className="space-y-4">
          <FormField label="Title" required>
            <input type="text" required className={inputClass} value={annForm.title} onChange={(e) => setAnnForm({ ...annForm, title: e.target.value })} />
          </FormField>
          <FormField label="Message" required>
            <textarea rows={3} required className={inputClass} value={annForm.message} onChange={(e) => setAnnForm({ ...annForm, message: e.target.value })} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Start Date">
              <input type="date" className={inputClass} value={annForm.announcementDate} onChange={(e) => setAnnForm({ ...annForm, announcementDate: e.target.value })} />
            </FormField>
            <FormField label="Expiry Date">
              <input type="date" className={inputClass} value={annForm.expiryDate} onChange={(e) => setAnnForm({ ...annForm, expiryDate: e.target.value })} />
            </FormField>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setAnnModal(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">Save</button>
          </div>
        </form>
      </Modal>

      <Modal isOpen={remModal} onClose={() => setRemModal(false)} title="Add Admin Reminder" maxWidth="max-w-md">
        <form onSubmit={handleCreateReminder} className="space-y-4">
          <FormField label="Title" required>
            <input type="text" required className={inputClass} value={remForm.title} onChange={(e) => setRemForm({ ...remForm, title: e.target.value })} />
          </FormField>
          <FormField label="Description">
            <textarea rows={2} className={inputClass} value={remForm.description} onChange={(e) => setRemForm({ ...remForm, description: e.target.value })} />
          </FormField>
          <div className="grid grid-cols-2 gap-3">
            <FormField label="Due Date" required>
              <input type="date" required className={inputClass} value={remForm.dueDate} onChange={(e) => setRemForm({ ...remForm, dueDate: e.target.value })} />
            </FormField>
            <FormField label="Type">
              <select className={inputClass} value={remForm.type} onChange={(e) => setRemForm({ ...remForm, type: e.target.value })}>
                <option value="GENERAL">General</option>
                <option value="RENT">Rent</option>
                <option value="CHECKOUT">Checkout</option>
                <option value="ENQUIRY_FOLLOWUP">Enquiry Follow-up</option>
                <option value="MAINTENANCE">Maintenance</option>
              </select>
            </FormField>
          </div>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setRemModal(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancel</button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
