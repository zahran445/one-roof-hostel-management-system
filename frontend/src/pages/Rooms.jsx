import { useEffect, useState } from 'react';
import { Plus, Edit2, Trash2, ArrowRightLeft, UserPlus, BedDouble, Wrench } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../services/api';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import SearchBar from '../components/ui/SearchBar';
import FilterDropdown from '../components/ui/FilterDropdown';
import FormField, { inputClass } from '../components/ui/FormField';
import { LoadingState, EmptyState, ErrorState } from '../components/ui/StateViews';
import { formatCurrency, getErrorMessage } from '../utils/formatters';

export default function Rooms() {
  const [rooms, setRooms] = useState([]);
  const [allFloors, setAllFloors] = useState([]);
  const [residents, setResidents] = useState([]);
  const [availableBeds, setAvailableBeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [floorFilter, setFloorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [roomModal, setRoomModal] = useState(false);
  const [editingRoom, setEditingRoom] = useState(null);
  const [roomForm, setRoomForm] = useState({
    roomNumber: '',
    floor: 1,
    section: 'First Floor',
    roomType: 'Double',
    capacity: 2,
    doubleCots: 0,
    singleCots: 0,
    attachedBathroom: false,
    amenities: '',
    monthlyRent: 8000,
    description: '',
    status: 'AVAILABLE',
  });

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteBedTarget, setDeleteBedTarget] = useState(null);
  const [allocateModal, setAllocateModal] = useState(null); // bed object
  const [selectedResidentId, setSelectedResidentId] = useState('');

  const [transferModal, setTransferModal] = useState(null); // { resident, currentBed }
  const [targetBedId, setTargetBedId] = useState('');
  const [transferNote, setTransferNote] = useState('');

  const [bedModalRoom, setBedModalRoom] = useState(null);
  const [newBedNumber, setNewBedNumber] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (search) params.search = search;
      if (floorFilter !== '') params.floor = floorFilter;
      if (statusFilter) params.status = statusFilter;

      const [roomsRes, resListRes, availRes] = await Promise.all([
        api.get('/rooms', { params }),
        api.get('/residents', { params: { status: 'ACTIVE', limit: 100 } }),
        api.get('/rooms/beds/available'),
      ]);
      setRooms(roomsRes.data.data);
      if (!search && floorFilter === '' && !statusFilter) {
        const uniqueFloors = [...new Set(roomsRes.data.data.map((r) => r.floor))].sort((a, b) => a - b);
        setAllFloors(uniqueFloors);
      }
      setResidents(resListRes.data.data);
      setAvailableBeds(availRes.data.data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [search, floorFilter, statusFilter]);

  const openAddRoom = () => {
    setEditingRoom(null);
    setRoomForm({
      roomNumber: '',
      floor: 1,
      section: 'First Floor',
      roomType: 'Double',
      capacity: 2,
      doubleCots: 0,
      singleCots: 0,
      attachedBathroom: false,
      amenities: '',
      monthlyRent: 8000,
      description: '',
      status: 'AVAILABLE',
    });
    setRoomModal(true);
  };

  const openEditRoom = (room) => {
    setEditingRoom(room);
    setRoomForm({
      roomNumber: room.roomNumber,
      floor: room.floor,
      section: room.section || `Floor ${room.floor}`,
      roomType: room.roomType,
      capacity: room.capacity,
      doubleCots: room.doubleCots || 0,
      singleCots: room.singleCots || 0,
      attachedBathroom: Boolean(room.attachedBathroom),
      amenities: room.amenities || '',
      monthlyRent: Number(room.monthlyRent),
      description: room.description || '',
      status: room.status,
    });
    setRoomModal(true);
  };

  const handleSaveRoom = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingRoom) {
        await api.put(`/rooms/${editingRoom.id}`, roomForm);
        toast.success('Room updated');
      } else {
        await api.post('/rooms', roomForm);
        toast.success('Room & beds created');
      }
      setRoomModal(false);
      fetchData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRoom = async () => {
    setSaving(true);
    try {
      await api.delete(`/rooms/${deleteTarget.id}`);
      toast.success('Room deleted');
      setDeleteTarget(null);
      fetchData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddBed = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post(`/rooms/${bedModalRoom.id}/beds`, { bedNumber: newBedNumber });
      toast.success('Bed added');
      setBedModalRoom(null);
      setNewBedNumber('');
      fetchData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteBed = async () => {
    setSaving(true);
    try {
      await api.delete(`/rooms/beds/${deleteBedTarget.id}`);
      toast.success(`Bed ${deleteBedTarget.bedNumber} deleted`);
      setDeleteBedTarget(null);
      fetchData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggleBedMaintenance = async (bed) => {
    try {
      const nextStatus = bed.status === 'MAINTENANCE' ? 'AVAILABLE' : 'MAINTENANCE';
      await api.patch(`/rooms/beds/${bed.id}/status`, { status: nextStatus });
      toast.success(`Bed ${bed.bedNumber} marked ${nextStatus}`);
      fetchData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  const handleAllocate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/rooms/allocate', {
        residentId: parseInt(selectedResidentId, 10),
        bedId: allocateModal.id,
      });
      toast.success('Bed allocated successfully');
      setAllocateModal(null);
      setSelectedResidentId('');
      fetchData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleTransfer = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post('/rooms/transfer', {
        residentId: transferModal.resident.id,
        targetBedId: parseInt(targetBedId, 10),
        transferNote,
      });
      toast.success('Resident transferred successfully');
      setTransferModal(null);
      setTargetBedId('');
      setTransferNote('');
      fetchData();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const unassignedResidents = residents.filter((r) => !r.currentBed);
  const floors = allFloors.length > 0 ? allFloors : [...new Set(rooms.map((r) => r.floor))].sort((a, b) => a - b);

  const bedColors = {
    AVAILABLE: 'border-emerald-300 bg-emerald-50/70 text-emerald-900',
    OCCUPIED: 'border-red-300 bg-red-50/70 text-red-900',
    MAINTENANCE: 'border-amber-300 bg-amber-50/70 text-amber-900',
  };

  const dotColors = {
    AVAILABLE: 'bg-emerald-500',
    OCCUPIED: 'bg-red-500',
    MAINTENANCE: 'bg-amber-500',
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <SearchBar value={search} onChange={setSearch} placeholder="Search room number..." className="w-60" />
          <FilterDropdown
            label="Floor"
            value={floorFilter}
            onChange={setFloorFilter}
            allLabel="All Floors"
            options={floors.map((f) => ({
              value: String(f),
              label: f === 0 ? 'Separate House (Floor 0)' : `Floor ${f}`,
            }))}
          />
          <FilterDropdown
            label="Status"
            value={statusFilter}
            onChange={setStatusFilter}
            allLabel="All Statuses"
            options={[
              { value: 'AVAILABLE', label: 'Available' },
              { value: 'FULL', label: 'Full' },
              { value: 'MAINTENANCE', label: 'Maintenance' },
            ]}
          />
        </div>
        <button
          type="button"
          onClick={openAddRoom}
          className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]"
        >
          <Plus className="w-4 h-4" /> Add Room
        </button>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-5 text-xs text-slate-600 bg-white px-4 py-2.5 rounded-lg border border-slate-200">
        <span className="font-medium text-slate-700">Bed Status Legend:</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Available
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> Occupied
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Maintenance
        </span>
      </div>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <ErrorState message={error} onRetry={fetchData} />
      ) : rooms.length === 0 ? (
        <EmptyState title="No rooms found" description="Add rooms to start managing beds and occupancy." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {rooms.map((room) => (
            <div key={room.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex flex-col">
              <div className="flex items-start justify-between mb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-bold text-[#17243A]">Room {room.roomNumber}</h3>
                    <StatusBadge status={room.status} />
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {room.section || `Floor ${room.floor}`} • {room.roomType} • {room.beds.length} Beds
                    {room.doubleCots > 0 ? ` • ${room.doubleCots} Double Cots` : ''}
                    {room.singleCots > 0 ? ` • ${room.singleCots} Single Cots` : ''}
                  </p>
                  {(room.attachedBathroom || room.amenities) && (
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {room.attachedBathroom ? 'Attached Bath' : ''}
                      {room.attachedBathroom && room.amenities ? ' • ' : ''}
                      {room.amenities || ''}
                    </p>
                  )}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      setBedModalRoom(room);
                      setNewBedNumber(`${room.roomNumber}-${String.fromCharCode(65 + room.beds.length)}`);
                    }}
                    className="p-1.5 text-slate-500 hover:text-[#17243A] hover:bg-slate-100 rounded"
                    title="Add Bed"
                  >
                    <BedDouble className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditRoom(room)}
                    className="p-1.5 text-slate-500 hover:text-[#17243A] hover:bg-slate-100 rounded"
                    title="Edit Room"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(room)}
                    className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded"
                    title="Delete Room"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {room.description && (
                <p className="text-xs text-slate-500 mb-3">{room.description}</p>
              )}

              {/* Beds Grid */}
              <div className="grid grid-cols-2 gap-2.5 mt-auto">
                {room.beds.map((bed) => (
                  <div
                    key={bed.id}
                    className={`p-3 rounded-lg border text-xs flex flex-col justify-between ${bedColors[bed.status]}`}
                  >
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="font-semibold flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${dotColors[bed.status]}`} />
                        {bed.bedNumber}
                      </span>
                      {bed.status !== 'OCCUPIED' && (
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => toggleBedMaintenance(bed)}
                            className="p-1 rounded hover:bg-white/70"
                            title={bed.status === 'MAINTENANCE' ? 'Mark Available' : 'Mark Maintenance'}
                          >
                            <Wrench className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteBedTarget(bed)}
                            className="p-1 rounded text-red-600 hover:bg-white/70"
                            title="Delete Bed"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {bed.status === 'OCCUPIED' && bed.currentResident ? (
                      <div>
                        <p className="font-medium truncate">{bed.currentResident.fullName}</p>
                        <p className="text-[11px] opacity-75">{bed.currentResident.residentCode}</p>
                        <button
                          type="button"
                          onClick={() => setTransferModal({ resident: bed.currentResident, currentBed: bed })}
                          className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium underline hover:opacity-80"
                        >
                          <ArrowRightLeft className="w-3 h-3" /> Transfer
                        </button>
                      </div>
                    ) : bed.status === 'AVAILABLE' ? (
                      <button
                        type="button"
                        onClick={() => setAllocateModal(bed)}
                        className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline"
                      >
                        <UserPlus className="w-3 h-3" /> Allocate
                      </button>
                    ) : (
                      <span className="text-[11px] italic">Under Maintenance</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit Room Modal */}
      <Modal isOpen={roomModal} onClose={() => setRoomModal(false)} title={editingRoom ? 'Edit Room' : 'Add New Room'}>
        <form onSubmit={handleSaveRoom} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <FormField label="Room Number" required>
            <input
              type="text"
              required
              className={inputClass}
              value={roomForm.roomNumber}
              onChange={(e) => setRoomForm({ ...roomForm, roomNumber: e.target.value })}
            />
          </FormField>
          <FormField label="Floor" required>
            <input
              type="number"
              required
              min={0}
              className={inputClass}
              value={roomForm.floor}
              onChange={(e) => setRoomForm({ ...roomForm, floor: e.target.value })}
            />
          </FormField>
          <FormField label="Section">
            <select
              className={inputClass}
              value={roomForm.section}
              onChange={(e) => setRoomForm({ ...roomForm, section: e.target.value })}
            >
              <option value="First Floor">First Floor</option>
              <option value="Second Floor">Second Floor</option>
              <option value="Separate House">Separate House</option>
            </select>
          </FormField>
          <FormField label="Room Type" required>
            <select
              className={inputClass}
              value={roomForm.roomType}
              onChange={(e) => setRoomForm({ ...roomForm, roomType: e.target.value })}
            >
              <option value="Shared">Shared</option>
              <option value="Special">Special</option>
              <option value="Hall">Hall</option>
              <option value="Store Room">Store Room</option>
            </select>
          </FormField>
          <FormField label="Double Cots (2 beds each)">
            <input
              type="number"
              min={0}
              className={inputClass}
              value={roomForm.doubleCots}
              onChange={(e) => {
                const d = parseInt(e.target.value, 10) || 0;
                const s = parseInt(roomForm.singleCots, 10) || 0;
                setRoomForm({ ...roomForm, doubleCots: d, capacity: d * 2 + s });
              }}
            />
          </FormField>
          <FormField label="Single Cots (1 bed each)">
            <input
              type="number"
              min={0}
              className={inputClass}
              value={roomForm.singleCots}
              onChange={(e) => {
                const s = parseInt(e.target.value, 10) || 0;
                const d = parseInt(roomForm.doubleCots, 10) || 0;
                setRoomForm({ ...roomForm, singleCots: s, capacity: d * 2 + s });
              }}
            />
          </FormField>
          <FormField label="Total Bed Capacity (Auto)" required>
            <input
              type="number"
              required
              min={0}
              max={30}
              disabled
              className={`${inputClass} bg-slate-50`}
              value={roomForm.capacity}
            />
          </FormField>
          <FormField label="Monthly Rent per Bed (₹)" required>
            <input
              type="number"
              required
              min={0}
              className={inputClass}
              value={roomForm.monthlyRent}
              onChange={(e) => setRoomForm({ ...roomForm, monthlyRent: e.target.value })}
            />
          </FormField>
          <FormField label="Status">
            <select
              className={inputClass}
              value={roomForm.status}
              onChange={(e) => setRoomForm({ ...roomForm, status: e.target.value })}
            >
              <option value="AVAILABLE">Available</option>
              <option value="FULL">Full</option>
              <option value="MAINTENANCE">Maintenance</option>
            </select>
          </FormField>
          <FormField label="Description" className="sm:col-span-2">
            <textarea
              rows={2}
              className={inputClass}
              value={roomForm.description}
              onChange={(e) => setRoomForm({ ...roomForm, description: e.target.value })}
            />
          </FormField>
          <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
            <button type="button" onClick={() => setRoomModal(false)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg hover:bg-[#1E2F4D]">
              {saving ? 'Saving...' : editingRoom ? 'Update Room' : 'Create Room'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Allocate Resident Modal */}
      <Modal isOpen={Boolean(allocateModal)} onClose={() => setAllocateModal(null)} title={`Allocate Bed ${allocateModal?.bedNumber}`} maxWidth="max-w-md">
        <form onSubmit={handleAllocate} className="space-y-4">
          <FormField label="Select Unassigned Active Resident" required>
            <select
              required
              className={inputClass}
              value={selectedResidentId}
              onChange={(e) => setSelectedResidentId(e.target.value)}
            >
              <option value="">-- Choose Resident --</option>
              {unassignedResidents.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.fullName} ({r.residentCode})
                </option>
              ))}
            </select>
          </FormField>
          {unassignedResidents.length === 0 && (
            <p className="text-xs text-amber-700 bg-amber-50 p-2.5 rounded-lg">
              All active residents currently have beds assigned. Admit a new resident first.
            </p>
          )}
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setAllocateModal(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !selectedResidentId}
              className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg disabled:opacity-50"
            >
              {saving ? 'Allocating...' : 'Allocate Bed'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Transfer Resident Modal */}
      <Modal
        isOpen={Boolean(transferModal)}
        onClose={() => setTransferModal(null)}
        title={`Transfer ${transferModal?.resident?.fullName}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleTransfer} className="space-y-4">
          <p className="text-xs text-slate-600">
            Current Bed: <strong>{transferModal?.currentBed?.bedNumber}</strong>
          </p>
          <FormField label="Target Available Bed" required>
            <select
              required
              className={inputClass}
              value={targetBedId}
              onChange={(e) => setTargetBedId(e.target.value)}
            >
              <option value="">-- Choose Available Bed --</option>
              {availableBeds.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.bedNumber} (Room {b.room?.roomNumber} - {b.room?.roomType})
                </option>
              ))}
            </select>
          </FormField>
          <FormField label="Transfer Reason / Note">
            <input
              type="text"
              className={inputClass}
              value={transferNote}
              onChange={(e) => setTransferNote(e.target.value)}
              placeholder="e.g., Requested single room"
            />
          </FormField>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setTransferModal(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving || !targetBedId} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">
              {saving ? 'Transferring...' : 'Confirm Transfer'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Bed Modal */}
      <Modal isOpen={Boolean(bedModalRoom)} onClose={() => setBedModalRoom(null)} title={`Add Bed to Room ${bedModalRoom?.roomNumber}`} maxWidth="max-w-sm">
        <form onSubmit={handleAddBed} className="space-y-4">
          <FormField label="Bed Number" required>
            <input
              type="text"
              required
              className={inputClass}
              value={newBedNumber}
              onChange={(e) => setNewBedNumber(e.target.value)}
            />
          </FormField>
          <div className="flex justify-end gap-3">
            <button type="button" onClick={() => setBedModalRoom(null)} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="px-4 py-2 text-sm bg-[#17243A] text-white rounded-lg">
              Add Bed
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteRoom}
        title="Delete Room"
        message={`Are you sure you want to delete Room ${deleteTarget?.roomNumber}? Rooms with active residents cannot be deleted.`}
        confirmText="Delete Room"
        danger
        loading={saving}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteBedTarget)}
        onClose={() => setDeleteBedTarget(null)}
        onConfirm={handleDeleteBed}
        title="Delete Bed"
        message={`Are you sure you want to delete Bed ${deleteBedTarget?.bedNumber}? Occupied beds or beds with historical allocations cannot be deleted.`}
        confirmText="Delete Bed"
        danger
        loading={saving}
      />
    </div>
  );
}
