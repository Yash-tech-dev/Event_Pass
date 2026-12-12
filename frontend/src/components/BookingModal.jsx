import { useState } from 'react';
import { formatCurrency } from '../utils/formatters';

export default function BookingModal({
  event,
  isOpen,
  loading,
  error,
  onConfirm,
  onClose,
}) {
  const [tickets, setTickets] = useState(1);

  if (!isOpen || !event) return null;

  const total = (Number(event.ticket_price) * tickets).toFixed(2);

  function handleSubmit(e) {
    e.preventDefault();
    onConfirm(tickets);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl"
      >
        <h3 className="text-lg font-semibold text-slate-900">Book Tickets</h3>
        <p className="mt-1 text-sm text-slate-600">{event.name}</p>

        {error && (
          <div className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        )}

        <div className="mt-4 space-y-3">
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Ticket Price</span>
            <span className="font-medium text-slate-900">
              {formatCurrency(event.ticket_price)}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-slate-500">Available Seats</span>
            <span className="font-medium text-slate-900">{event.available_seats}</span>
          </div>

          <div>
            <label htmlFor="modal-tickets" className="mb-1 block text-sm font-medium text-slate-700">
              Number of Tickets
            </label>
            <input
              id="modal-tickets"
              type="number"
              min="1"
              max={event.available_seats}
              value={tickets}
              onChange={(e) => setTickets(Math.max(1, Number(e.target.value) || 1))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
            />
          </div>

          <div className="flex justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
            <span>Total</span>
            <span>{formatCurrency(total)}</span>
          </div>
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading || event.available_seats < 1}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? 'Booking...' : 'Confirm Booking'}
          </button>
        </div>
      </form>
    </div>
  );
}
