import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import LoadingSpinner from '../components/LoadingSpinner';
import { bookTickets } from '../services/bookingService';
import { getEventById } from '../services/eventService';
import {
  extractApiError,
  formatCurrency,
  formatDateTime,
  isEventStarted,
} from '../utils/formatters';

export default function EventBookingPage() {
  const { id } = useParams();
  const [event, setEvent] = useState(null);
  const [tickets, setTickets] = useState(1);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState(null);

  useEffect(() => {
    let active = true;
    async function loadEvent() {
      setLoading(true);
      setError('');
      try {
        const data = await getEventById(id);
        if (active) setEvent(data);
      } catch (err) {
        if (active) setError(extractApiError(err, 'Unable to load event details'));
      } finally {
        if (active) setLoading(false);
      }
    }
    loadEvent();
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <LoadingSpinner label="Loading event details..." />;

  if (!event) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center">
        <p className="text-base font-medium text-rose-600">{error || 'Event not found'}</p>
        <Link to="/" className="mt-4 inline-block text-sm font-semibold text-indigo-600">
          Back to Events
        </Link>
      </div>
    );
  }

  const started = isEventStarted(event.event_date);
  const soldOut = event.available_seats <= 0;
  const totalPrice = (Number(event.ticket_price) * tickets).toFixed(2);

  async function handleConfirmBooking(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const booking = await bookTickets(event.id, tickets);
      setBookingSuccess(booking);
      setEvent((prev) => ({
        ...prev,
        available_seats: Math.max(0, prev.available_seats - tickets),
      }));
    } catch (err) {
      setError(extractApiError(err, 'Could not complete booking'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-8 sm:px-6">
      <Link to="/" className="text-sm font-medium text-indigo-600 hover:text-indigo-700">
        &larr; Back to Events
      </Link>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            {event.category}
          </span>
          <span className="font-mono text-xs text-slate-400">{event.event_code}</span>
        </div>

        <h1 className="mt-3 text-2xl font-bold text-slate-900">{event.name}</h1>
        {event.description && <p className="mt-2 text-sm text-slate-600">{event.description}</p>}

        <dl className="mt-6 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-slate-400">Venue</dt>
            <dd className="mt-0.5 font-semibold text-slate-800">{event.venue}</dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Date & Time</dt>
            <dd className="mt-0.5 font-semibold text-slate-800">
              {formatDateTime(event.event_date)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-slate-400">Available Seats</dt>
            <dd className={`mt-0.5 font-semibold ${soldOut ? 'text-rose-600' : 'text-emerald-600'}`}>
              {event.available_seats} / {event.total_seats}
            </dd>
          </div>
        </dl>

        {bookingSuccess ? (
          <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
            <h2 className="text-base font-semibold text-emerald-900">
              Booking Confirmed!
            </h2>
            <p className="mt-1 text-sm text-emerald-800">
              Booking #{bookingSuccess.id} for {bookingSuccess.tickets} ticket(s) totaling{' '}
              <strong>{formatCurrency(bookingSuccess.total_price)}</strong> has been confirmed.
            </p>
            <div className="mt-4 flex gap-3">
              <Link
                to="/bookings"
                className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
              >
                View My Bookings
              </Link>
              <Link
                to="/"
                className="rounded-lg border border-emerald-300 bg-white px-4 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-50"
              >
                Browse More Events
              </Link>
            </div>
          </div>
        ) : (
          <form onSubmit={handleConfirmBooking} className="mt-6 space-y-5 border-t border-slate-200 pt-6">
            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="ticket-qty" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Number of Tickets
                </label>
                <input
                  id="ticket-qty"
                  type="number"
                  min="1"
                  max={Math.max(1, event.available_seats)}
                  value={tickets}
                  onChange={(e) => setTickets(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  disabled={started || soldOut}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                />
              </div>

              <div className="flex flex-col justify-end rounded-lg bg-slate-50 px-4 py-2.5">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>Price per ticket</span>
                  <span>{formatCurrency(event.ticket_price)}</span>
                </div>
                <div className="mt-1 flex items-center justify-between text-base font-bold text-slate-900">
                  <span>Total Price</span>
                  <span>{formatCurrency(totalPrice)}</span>
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting || started || soldOut}
              className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              {started
                ? 'Event Has Already Started'
                : soldOut
                  ? 'Sold Out'
                  : submitting
                    ? 'Confirming Booking...'
                    : 'Confirm Booking'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
