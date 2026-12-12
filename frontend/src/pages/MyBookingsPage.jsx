import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import BookingCard from '../components/BookingCard';
import ConfirmationDialog from '../components/ConfirmationDialog';
import LoadingSpinner from '../components/LoadingSpinner';
import { cancelBooking, getMyBookings } from '../services/bookingService';
import { extractApiError } from '../utils/formatters';

export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [selectedBooking, setSelectedBooking] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getMyBookings();
      setBookings(data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load your bookings'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBookings();
  }, [loadBookings]);

  async function handleConfirmCancel() {
    if (!selectedBooking) return;
    setCancelling(true);
    setError('');
    setFeedback('');
    try {
      const updated = await cancelBooking(selectedBooking.id);
      setBookings((prev) =>
        prev.map((item) => (item.id === updated.id ? updated : item))
      );
      setFeedback(`Booking #${updated.id} has been cancelled and seats were restored.`);
      setSelectedBooking(null);
    } catch (err) {
      setError(extractApiError(err, 'Unable to cancel booking'));
      setSelectedBooking(null);
    } finally {
      setCancelling(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Bookings</h1>
          <p className="mt-1 text-sm text-slate-600">
            View your ticket history and manage upcoming reservations.
          </p>
        </div>
        <Link
          to="/"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-700"
        >
          Browse Events
        </Link>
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
        <LoadingSpinner label="Loading your bookings..." />
      ) : bookings.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-700">No bookings yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Explore upcoming events and reserve your first ticket.
          </p>
          <Link
            to="/"
            className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Find Events
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {bookings.map((booking) => (
            <BookingCard
              key={booking.id}
              booking={booking}
              onRequestCancel={(item) => setSelectedBooking(item)}
            />
          ))}
        </div>
      )}

      <ConfirmationDialog
        isOpen={Boolean(selectedBooking)}
        title="Cancel Booking"
        message={
          selectedBooking
            ? `Are you sure you want to cancel booking #${selectedBooking.id} for "${selectedBooking.event?.name}" (${selectedBooking.tickets} ticket(s))?`
            : ''
        }
        confirmLabel="Yes, Cancel Booking"
        cancelLabel="Keep Booking"
        isDestructive
        loading={cancelling}
        onConfirm={handleConfirmCancel}
        onCancel={() => setSelectedBooking(null)}
      />
    </div>
  );
}
