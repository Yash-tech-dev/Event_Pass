import { formatCurrency, formatDateTime, isEventStarted } from '../utils/formatters';

export default function BookingCard({ booking, onRequestCancel }) {
  const canCancel =
    booking.status === 'CONFIRMED' && !isEventStarted(booking.event?.event_date);

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h3 className="text-lg font-semibold text-slate-900">
              {booking.event?.name || 'Event'}
            </h3>
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                booking.status === 'CONFIRMED'
                  ? 'bg-emerald-50 text-emerald-700'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              {booking.status}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">{booking.event?.venue}</p>
        </div>

        <div className="text-right">
          <p className="text-xs text-slate-400">Total Paid</p>
          <p className="text-lg font-bold text-slate-900">
            {formatCurrency(booking.total_price)}
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-4">
        <div>
          <p className="text-xs text-slate-400">Booking ID</p>
          <p className="font-medium text-slate-800">#{booking.id}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400">Tickets</p>
          <p className="font-medium text-slate-800">{booking.tickets}</p>
        </div>
        <div>
          <p className="text-xs text-slate-400">Event Date</p>
          <p className="font-medium text-slate-800">
            {formatDateTime(booking.event?.event_date)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-400">Booked On</p>
          <p className="font-medium text-slate-800">
            {formatDateTime(booking.booking_date)}
          </p>
        </div>
      </div>

      {canCancel && (
        <div className="mt-4 flex justify-end border-t border-slate-100 pt-3">
          <button
            type="button"
            onClick={() => onRequestCancel(booking)}
            className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-1.5 text-sm font-medium text-rose-700 transition hover:bg-rose-100"
          >
            Cancel Booking
          </button>
        </div>
      )}
    </div>
  );
}
