import React, { useState } from 'react';
import { Calendar, Edit3, MapPin, Plus, Trash2, Users, X } from 'lucide-react';
import { api } from '../api/client';
import type { EventItem, ZoneItem } from '../types';
import { Card, RiskBadge, SectionHeader } from '../components/ui';

interface EventsPageProps {
  events: EventItem[];
  selectedEventId: number | undefined;
  zones: ZoneItem[];
  onSelectEvent: (id: number) => void;
  onRefresh: () => Promise<void>;
}

export function EventsPage({
  events,
  selectedEventId,
  zones,
  onSelectEvent,
  onRefresh,
}: EventsPageProps) {
  const [showEventModal, setShowEventModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [showZoneModal, setShowZoneModal] = useState(false);

  const [evName, setEvName] = useState('');
  const [evLocation, setEvLocation] = useState('');
  const [evType, setEvType] = useState('Stadium');
  const [evStart, setEvStart] = useState(new Date().toISOString().slice(0, 10));
  const [evEnd, setEvEnd] = useState(new Date().toISOString().slice(0, 10));
  const [evAttendance, setEvAttendance] = useState('15000');
  const [evStatus, setEvStatus] = useState<'active' | 'scheduled' | 'completed'>('active');
  const [evDesc, setEvDesc] = useState('');

  const [zoneName, setZoneName] = useState('');
  const [zoneCode, setZoneCode] = useState('');
  const [zoneArea, setZoneArea] = useState('600');
  const [zoneCap, setZoneCap] = useState('1200');

  const openCreateEvent = () => {
    setEditingEvent(null);
    setEvName('');
    setEvLocation('');
    setEvType('Stadium');
    setEvStart(new Date().toISOString().slice(0, 10));
    setEvEnd(new Date().toISOString().slice(0, 10));
    setEvAttendance('15000');
    setEvStatus('active');
    setEvDesc('');
    setShowEventModal(true);
  };

  const openEditEvent = (ev: EventItem) => {
    setEditingEvent(ev);
    setEvName(ev.name);
    setEvLocation(ev.location);
    setEvType(ev.venue_type);
    setEvStart(ev.start_date);
    setEvEnd(ev.end_date);
    setEvAttendance(String(ev.expected_attendance));
    setEvStatus(ev.status);
    setEvDesc(ev.description);
    setShowEventModal(true);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: evName.trim(),
      location: evLocation.trim(),
      venue_type: evType,
      start_date: evStart,
      end_date: evEnd,
      status: evStatus,
      expected_attendance: Math.max(10, Number(evAttendance) || 1000),
      description: evDesc.trim(),
    };
    if (editingEvent) {
      await api.updateEvent(editingEvent.id, payload);
    } else {
      const created = await api.createEvent(payload);
      onSelectEvent(created.id);
    }
    setShowEventModal(false);
    await onRefresh();
  };

  const handleDeleteEvent = async (id: number) => {
    if (events.length <= 1) return;
    await api.deleteEvent(id);
    const remaining = events.find((e) => e.id !== id);
    if (remaining && selectedEventId === id) {
      onSelectEvent(remaining.id);
    }
    await onRefresh();
  };

  const handleCreateZone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEventId || !zoneName.trim() || !zoneCode.trim()) return;
    await api.createZone({
      event_id: selectedEventId,
      name: zoneName.trim(),
      code: zoneCode.trim().toUpperCase(),
      area_sqm: Math.max(10, Number(zoneArea) || 500),
      max_capacity: Math.max(10, Number(zoneCap) || 800),
    });
    setZoneName('');
    setZoneCode('');
    setShowZoneModal(false);
    await onRefresh();
  };

  const handleDeleteZone = async (zoneId: number) => {
    await api.deleteZone(zoneId);
    await onRefresh();
  };

  const activeEvent = events.find((e) => e.id === selectedEventId) || events[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[15px] font-semibold text-[#1F201D]">Managed Public Events &amp; Venues</h2>
          <p className="text-[12px] text-[#63625C]">
            Create events, configure venue zones, set safety capacities, and switch active telemetry context.
          </p>
        </div>
        <button
          onClick={openCreateEvent}
          className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-[#5A7665] text-white text-[12.5px] font-medium hover:bg-[#4B6556] transition-colors"
        >
          <Plus className="w-4 h-4" /> New Event
        </button>
      </div>

      {/* Events Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {events.map((ev) => {
          const isCurrent = ev.id === selectedEventId;
          return (
            <Card
              key={ev.id}
              className={`p-5 flex flex-col justify-between gap-4 transition-all ${
                isCurrent ? 'ring-2 ring-[#5A7665]/35 border-[#9DB5A7]' : ''
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full capitalize border ${
                      ev.status === 'active'
                        ? 'bg-[#EBF1ED] text-[#4C6756] border-[#D4E2D9]'
                        : ev.status === 'scheduled'
                        ? 'bg-[#ECF1F6] text-[#516D88] border-[#D4E0EC]'
                        : 'bg-[#F2F0EB] text-[#63625C] border-[#E6E3DC]'
                    }`}
                  >
                    {ev.status}
                  </span>
                  <span className="text-[11px] text-[#918F87]">{ev.venue_type}</span>
                </div>

                <h3 className="text-[15px] font-semibold text-[#1F201D] mt-2.5">{ev.name}</h3>
                <div className="mt-1.5 space-y-1 text-[12px] text-[#63625C]">
                  <p className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#918F87]" /> {ev.location}
                  </p>
                  <p className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-[#918F87]" /> {ev.start_date} to {ev.end_date}
                  </p>
                  <p className="flex items-center gap-1.5 font-mono-num">
                    <Users className="w-3.5 h-3.5 text-[#918F87]" /> Expected:{' '}
                    {ev.expected_attendance.toLocaleString()}
                  </p>
                </div>
                {ev.description && (
                  <p className="text-[12px] text-[#63625C] mt-2.5 line-clamp-2">{ev.description}</p>
                )}
              </div>

              <div className="pt-3 border-t border-[#EFECE6] flex items-center justify-between gap-2">
                <button
                  onClick={() => onSelectEvent(ev.id)}
                  className={`px-3 py-1.5 rounded-xl text-[12px] font-medium transition-colors ${
                    isCurrent
                      ? 'bg-[#EBF1ED] text-[#4C6756]'
                      : 'bg-[#F2F0EB] text-[#1F201D] hover:bg-[#E6E3DC]'
                  }`}
                >
                  {isCurrent ? 'Selected Event' : 'Inspect Event'}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEditEvent(ev)}
                    className="p-1.5 rounded-lg text-[#63625C] hover:bg-[#F2F0EB] hover:text-[#1F201D]"
                    title="Edit event"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  {events.length > 1 && (
                    <button
                      onClick={() => handleDeleteEvent(ev.id)}
                      className="p-1.5 rounded-lg text-[#918F87] hover:bg-[#FBECEC] hover:text-[#9E3535]"
                      title="Delete event"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {/* Zones for Selected Event */}
      <Card className="p-5">
        <SectionHeader
          title={`Monitoring Zones — ${activeEvent?.name || 'Event'}`}
          subtitle="Configure capacity thresholds and physical dimensions for each zone in this event"
          action={
            <button
              onClick={() => setShowZoneModal(true)}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl border border-[#E6E3DC] bg-[#FFFFFC] hover:bg-[#F2F0EB] text-[12px] font-medium text-[#1F201D]"
            >
              <Plus className="w-3.5 h-3.5" /> Add Zone
            </button>
          }
        />

        {zones.length === 0 ? (
          <p className="text-[12.5px] text-[#63625C] py-6 text-center">
            No monitoring zones configured for this event yet. Click "Add Zone" to create one.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {zones.map((z) => (
              <div
                key={z.id}
                className="p-4 rounded-2xl border border-[#EAE7E0] bg-[#FAF9F6] flex flex-col justify-between gap-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono-num text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#FFFFFC] border border-[#E6E3DC] text-[#63625C]">
                      {z.code}
                    </span>
                    <h4 className="text-[13.5px] font-semibold text-[#1F201D] mt-1.5">{z.name}</h4>
                  </div>
                  <RiskBadge level={z.risk_level} />
                </div>
                <div className="flex items-center justify-between text-[12px] text-[#63625C] font-mono-num pt-2 border-t border-[#EAE7E0]">
                  <span>
                    {z.current_count}/{z.max_capacity} pax · {z.area_sqm} m²
                  </span>
                  <button
                    onClick={() => handleDeleteZone(z.id)}
                    className="text-[#918F87] hover:text-[#9E3535]"
                    title="Delete zone"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Event Modal */}
      {showEventModal && (
        <div className="fixed inset-0 z-50 bg-[#1F201D]/25 backdrop-blur-[1px] flex items-center justify-center p-4">
          <Card className="w-full max-w-lg p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[15px] font-semibold text-[#1F201D]">
                {editingEvent ? 'Edit Event' : 'Create Monitored Event'}
              </h3>
              <button onClick={() => setShowEventModal(false)} className="text-[#918F87] hover:text-[#1F201D]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveEvent} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#63625C] mb-1">Event Name</label>
                  <input
                    required
                    value={evName}
                    onChange={(e) => setEvName(e.target.value)}
                    placeholder="Summer Cultural Parade"
                    className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#63625C] mb-1">Venue Location</label>
                  <input
                    required
                    value={evLocation}
                    onChange={(e) => setEvLocation(e.target.value)}
                    placeholder="Civic Amphitheater"
                    className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#63625C] mb-1">Venue Type</label>
                  <select
                    value={evType}
                    onChange={(e) => setEvType(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[12.5px]"
                  >
                    <option>Stadium</option>
                    <option>Music Festival</option>
                    <option>Public Gathering</option>
                    <option>Exhibition &amp; Conference</option>
                    <option>Religious Gathering</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#63625C] mb-1">Status</label>
                  <select
                    value={evStatus}
                    onChange={(e) => setEvStatus(e.target.value as any)}
                    className="w-full h-9 px-2.5 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[12.5px]"
                  >
                    <option value="active">Active</option>
                    <option value="scheduled">Scheduled</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#63625C] mb-1">Expected Crowd</label>
                  <input
                    type="number"
                    required
                    value={evAttendance}
                    onChange={(e) => setEvAttendance(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#63625C] mb-1">Start Date</label>
                  <input
                    type="date"
                    required
                    value={evStart}
                    onChange={(e) => setEvStart(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[12.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#63625C] mb-1">End Date</label>
                  <input
                    type="date"
                    required
                    value={evEnd}
                    onChange={(e) => setEvEnd(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[12.5px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#63625C] mb-1">Description</label>
                <textarea
                  rows={2}
                  value={evDesc}
                  onChange={(e) => setEvDesc(e.target.value)}
                  placeholder="Crowd monitoring scope and priority gates..."
                  className="w-full p-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[12.5px]"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEventModal(false)}
                  className="px-4 h-9 rounded-xl border border-[#E6E3DC] text-[12.5px] text-[#63625C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 h-9 rounded-xl bg-[#5A7665] text-white text-[12.5px] font-medium hover:bg-[#4B6556]"
                >
                  {editingEvent ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* Zone Modal */}
      {showZoneModal && (
        <div className="fixed inset-0 z-50 bg-[#1F201D]/25 backdrop-blur-[1px] flex items-center justify-center p-4">
          <Card className="w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[15px] font-semibold text-[#1F201D]">Add Monitoring Zone</h3>
              <button onClick={() => setShowZoneModal(false)} className="text-[#918F87] hover:text-[#1F201D]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateZone} className="space-y-3">
              <div>
                <label className="block text-[12px] font-medium text-[#63625C] mb-1">Zone Code</label>
                <input
                  required
                  value={zoneCode}
                  onChange={(e) => setZoneCode(e.target.value)}
                  placeholder="Z-G"
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-medium text-[#63625C] mb-1">Zone Name</label>
                <input
                  required
                  value={zoneName}
                  onChange={(e) => setZoneName(e.target.value)}
                  placeholder="East Shuttle Concourse"
                  className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-medium text-[#63625C] mb-1">Area (m²)</label>
                  <input
                    type="number"
                    required
                    value={zoneArea}
                    onChange={(e) => setZoneArea(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-medium text-[#63625C] mb-1">Max Capacity</label>
                  <input
                    type="number"
                    required
                    value={zoneCap}
                    onChange={(e) => setZoneCap(e.target.value)}
                    className="w-full h-9 px-3 rounded-xl bg-[#FAF9F6] border border-[#E6E3DC] text-[13px]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowZoneModal(false)}
                  className="px-4 h-9 rounded-xl border border-[#E6E3DC] text-[12.5px] text-[#63625C]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 h-9 rounded-xl bg-[#5A7665] text-white text-[12.5px] font-medium hover:bg-[#4B6556]"
                >
                  Create Zone
                </button>
              </div>
            </form>
          </Card>
        </div>
      )}
    </div>
  );
}
