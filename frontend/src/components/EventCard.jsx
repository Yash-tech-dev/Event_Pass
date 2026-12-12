import { Link } from 'react-router-dom';
import { formatCurrency, formatDateTime, isEventStarted } from '../utils/formatters';

export default function EventCard({ event }) {
  const started = isEventStarted(event.event_date);
  const soldOut = event.available_seats <= 0;
  const disabled = started || soldOut;

  return (
    <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:shadow-md">
      <div>
        <div className="flex items-start justify-between gap-2">
          <span className="inline-flex items-center rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
            {event.category}
          </span>
          <span className="text-xs font-mono text-slate-400">{event.event_code}</span>
        </div>

        <h3 className="mt-3 text-lg font-semibold text-slate-900">{event.name}</h3>

        {event.description && (
          <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">{event.description}</p>
        )}

        <dl className="mt-4 space-y-1.5 text-sm text-slate-600">
          <div className="flex items-center justify-between">
            <dt className="text-slate-400">Venue</dt>
            <dd className="font-medium text-slate-800">{event.venue}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-400">Date & Time</dt>
            <dd className="font-medium text-slate-800">{formatDateTime(event.event_date)}</dd>
          </div>
          <div className="flex items-center justify-between">
            <dt className="text-slate-400">Available Seats</dt>
            <dd
              className={`font-semibold ${
                soldOut ? 'text-rose-600' : 'text-emerald-600'
              }`}
            >
              {soldOut ? 'Sold Out' : `${event.available_seats} / ${event.total_seats}`}
            </dd>
          </div>
        </dl>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
        <div>
          <p className="text-xs text-slate-400">Ticket Price</p>
          <p className="text-lg font-bold text-slate-900">{formatCurrency(event.ticket_price)}</p>
        </div>

        {disabled ? (
          <button
            type="button"
            disabled
            className="cursor-not-allowed rounded-lg bg-slate-200 px-4 py-2 text-sm font-medium text-slate-500"
          >
            {started ? 'Started' : 'Sold Out'}
          </button>
        ) : (
          <Link
            to={`/events/${event.id}/book`}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
          >
            Book Now
          </Link>
        )}
      </div>
    </div>
  );
}
