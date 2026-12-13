import { useCallback, useEffect, useMemo, useState } from 'react';
import ConfirmationDialog from '../components/ConfirmationDialog';
import FormInput from '../components/FormInput';
import LoadingSpinner from '../components/LoadingSpinner';
import {
  addSeatsToEvent,
  createEvent,
  deleteEvent,
  getEvents,
  updateEvent,
} from '../services/eventService';
import {
  extractApiError,
  formatCurrency,
  formatDateTime,
  isEventStarted,
  parseUtcDate,
} from '../utils/formatters';

const EMPTY_FORM = {
  event_code: '',
  name: '',
  description: '',
  venue: '',
  category: '',
  event_date: '',
  ticket_price: '',
  total_seats: '',
};

function toLocalDateTimeInput(isoString) {
  const d = parseUtcDate(isoString);
  if (!d) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function AdminDashboardPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [seatTarget, setSeatTarget] = useState(null);
  const [seatsToAdd, setSeatsToAdd] = useState('25');
  const [addingSeats, setAddingSeats] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadAllEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getEvents(true);
      setEvents(data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load events'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllEvents();
  }, [loadAllEvents]);

  const stats = useMemo(() => {
    const total = events.length;
    const upcoming = events.filter((e) => !isEventStarted(e.event_date)).length;
    return { total, upcoming };
  }, [events]);

  function openCreateForm() {
    setEditingEvent(null);
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    setForm({
      ...EMPTY_FORM,
      event_date: toLocalDateTimeInput(tomorrow.toISOString()),
    });
    setFormError('');
    setFormOpen(true);
  }

  function openEditForm(event) {
    setEditingEvent(event);
    setForm({
      event_code: event.event_code,
      name: event.name,
      description: event.description || '',
      venue: event.venue,
      category: event.category,
      event_date: toLocalDateTimeInput(event.event_date),
      ticket_price: String(event.ticket_price),
      total_seats: String(event.total_seats),
    });
    setFormError('');
    setFormOpen(true);
  }

  async function handleSaveEvent(e) {
    e.preventDefault();
    setFormError('');
    setFeedback('');

    if (!form.event_code.trim() || !form.name.trim() || !form.venue.trim() || !form.category.trim()) {
      setFormError('Event code, name, venue, and category are required.');
      return;
    }
    if (!form.event_date) {
      setFormError('Event date and time is required.');
      return;
    }
    const price = Number(form.ticket_price);
    const seats = parseInt(form.total_seats, 10);
    if (Number.isNaN(price) || price < 0) {
      setFormError('Ticket price must be 0 or greater.');
      return;
    }
    if (Number.isNaN(seats) || seats < 1) {
      setFormError('Total seats must be at least 1.');
      return;
    }

    const payload = {
      event_code: form.event_code.trim(),
      name: form.name.trim(),
      description: form.description.trim() || null,
      venue: form.venue.trim(),
      category: form.category.trim(),
      event_date: new Date(form.event_date).toISOString(),
      ticket_price: price.toFixed(2),
      total_seats: seats,
    };

    setSaving(true);
    try {
      if (editingEvent) {
        await updateEvent(editingEvent.id, payload);
        setFeedback(`Updated event "${payload.name}".`);
      } else {
        await createEvent(payload);
        setFeedback(`Created event "${payload.name}".`);
      }
      setFormOpen(false);
      await loadAllEvents();
    } catch (err) {
      setFormError(extractApiError(err, 'Failed to save event'));
    } finally {
      setSaving(false);
    }
  }

  async function handleAddSeats(e) {
    e.preventDefault();
    if (!seatTarget) return;
    const count = parseInt(seatsToAdd, 10);
    if (Number.isNaN(count) || count < 1) return;

    setAddingSeats(true);
    setError('');
    setFeedback('');
    try {
      await addSeatsToEvent(seatTarget.id, count);
      setFeedback(`Added ${count} seat(s) to "${seatTarget.name}".`);
      setSeatTarget(null);
      await loadAllEvents();
    } catch (err) {
      setError(extractApiError(err, 'Failed to add seats'));
      setSeatTarget(null);
    } finally {
      setAddingSeats(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setFeedback('');
    try {
      await deleteEvent(deleteTarget.id);
      setFeedback(`Deleted event "${deleteTarget.name}".`);
      setDeleteTarget(null);
      await loadAllEvents();
    } catch (err) {
      setError(extractApiError(err, 'Failed to delete event'));
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Admin Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create, update, and manage event capacity.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          + Add Event
        </button>
      </div>

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Total Events
          </p>
          <p className="mt-1 text-3xl font-bold text-slate-900">{stats.total}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Upcoming Events
          </p>
          <p className="mt-1 text-3xl font-bold text-indigo-600">{stats.upcoming}</p>
        </div>
      </div>

      {feedback && (
        <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      {error && (
        <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading events..." />
      ) : events.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-700">No events created yet</p>
          <p className="mt-1 text-sm text-slate-500">Click &ldquo;Add Event&rdquo; to publish your first event.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Event</th>
                  <th className="px-4 py-3">Venue</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Seats</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-500">
                      {ev.event_code}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{ev.name}</p>
                      <p className="text-xs text-slate-500">{ev.category}</p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">{ev.venue}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-700">
                      <div>{formatDateTime(ev.event_date)}</div>
                      {isEventStarted(ev.event_date) ? (
                        <span className="mt-0.5 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                          Past
                        </span>
                      ) : (
                        <span className="mt-0.5 inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                          Upcoming
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">
                      {formatCurrency(ev.ticket_price)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="font-medium text-slate-900">
                        {ev.available_seats}
                      </span>{' '}
                      <span className="text-slate-400">/ {ev.total_seats}</span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex gap-2">
                        <button
                          type="button"
                          onClick={() => openEditForm(ev)}
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSeatTarget(ev);
                            setSeatsToAdd('25');
                          }}
                          className="rounded-md border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                        >
                          + Seats
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(ev)}
                          className="rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-100"
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-slate-900">
              {editingEvent ? 'Edit Event' : 'Create New Event'}
            </h2>

            {formError && (
              <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSaveEvent} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <FormInput
                  id="ev-code"
                  label="Event Code"
                  value={form.event_code}
                  onChange={(e) => setForm({ ...form, event_code: e.target.value })}
                  placeholder="CONF-2026"
                  required
                />
                <FormInput
                  id="ev-category"
                  label="Category"
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                  placeholder="Technology"
                  required
                />
              </div>

              <FormInput
                id="ev-name"
                label="Event Name"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Annual Developer Summit"
                required
              />

              <FormInput
                id="ev-venue"
                label="Venue"
                value={form.venue}
                onChange={(e) => setForm({ ...form, venue: e.target.value })}
                placeholder="Grand Convention Center"
                required
              />

              <div>
                <label htmlFor="ev-desc" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Description
                </label>
                <textarea
                  id="ev-desc"
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Brief event overview..."
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </div>

              <FormInput
                id="ev-date"
                label="Date & Time"
                type="datetime-local"
                value={form.event_date}
                onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                required
              />

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <FormInput
                  id="ev-price"
                  label="Ticket Price (₹)"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.ticket_price}
                  onChange={(e) => setForm({ ...form, ticket_price: e.target.value })}
                  placeholder="49.99"
                  required
                />
                <FormInput
                  id="ev-seats"
                  label="Total Seats"
                  type="number"
                  min="1"
                  value={form.total_seats}
                  onChange={(e) => setForm({ ...form, total_seats: e.target.value })}
                  placeholder="150"
                  required
                />
              </div>

              <div className="mt-5 flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  disabled={saving}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  {saving ? 'Saving...' : editingEvent ? 'Save Changes' : 'Create Event'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {seatTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <form
            onSubmit={handleAddSeats}
            className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-semibold text-slate-900">Add Seats</h3>
            <p className="mt-1 text-sm text-slate-600">
              {seatTarget.name} (Current: {seatTarget.available_seats} / {seatTarget.total_seats})
            </p>
            <div className="mt-4">
              <FormInput
                id="add-seats-input"
                label="Additional Seats"
                type="number"
                min="1"
                value={seatsToAdd}
                onChange={(e) => setSeatsToAdd(e.target.value)}
                required
              />
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setSeatTarget(null)}
                disabled={addingSeats}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={addingSeats}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {addingSeats ? 'Adding...' : 'Add Seats'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmationDialog
        isOpen={Boolean(deleteTarget)}
        title="Delete Event"
        message={
          deleteTarget
            ? `Are you sure you want to delete "${deleteTarget.name}" (${deleteTarget.event_code})? Events with existing bookings cannot be deleted.`
            : ''
        }
        confirmLabel="Delete Event"
        isDestructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
