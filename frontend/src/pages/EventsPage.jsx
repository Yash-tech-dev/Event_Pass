import { useCallback, useEffect, useMemo, useState } from 'react';
import CategoryFilter from '../components/CategoryFilter';
import EventCard from '../components/EventCard';
import LoadingSpinner from '../components/LoadingSpinner';
import SearchBar from '../components/SearchBar';
import { getEvents, searchEvents } from '../services/eventService';
import { extractApiError } from '../utils/formatters';

const INITIAL_FILTERS = {
  name: '',
  venue: '',
  category: '',
  min_price: '',
  max_price: '',
  start_date: '',
  end_date: '',
};

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [allCategories, setAllCategories] = useState([]);
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAllEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getEvents();
      setEvents(data);
      const uniqueCategories = Array.from(
        new Set(data.map((item) => item.category).filter(Boolean))
      ).sort();
      setAllCategories(uniqueCategories);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load upcoming events'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAllEvents();
  }, [loadAllEvents]);

  const runSearch = useCallback(async (nextFilters) => {
    setLoading(true);
    setError('');
    try {
      const query = { ...nextFilters };
      if (query.start_date) {
        query.start_date = new Date(`${query.start_date}T00:00:00Z`).toISOString();
      }
      if (query.end_date) {
        query.end_date = new Date(`${query.end_date}T23:59:59Z`).toISOString();
      }
      const hasAnyFilter = Object.values(query).some((v) => v !== '');
      const data = hasAnyFilter ? await searchEvents(query) : await getEvents();
      setEvents(data);
    } catch (err) {
      setError(extractApiError(err, 'Failed to filter events'));
    } finally {
      setLoading(false);
    }
  }, []);

  function handleFilterChange(field, value) {
    setFilters((prev) => ({ ...prev, [field]: value }));
  }

  function handleCategorySelect(category) {
    const next = { ...filters, category };
    setFilters(next);
    runSearch(next);
  }

  function handleReset() {
    setFilters(INITIAL_FILTERS);
    loadAllEvents();
  }

  const eventCountLabel = useMemo(() => {
    if (events.length === 1) return '1 upcoming event';
    return `${events.length} upcoming events`;
  }, [events.length]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-slate-900 sm:text-3xl">Upcoming Events</h1>
        <p className="mt-1 text-sm text-slate-600">
          Discover concerts, conferences, workshops, and live experiences.
        </p>
      </div>

      <div className="space-y-4">
        <SearchBar
          filters={filters}
          onChange={handleFilterChange}
          onSearch={() => runSearch(filters)}
          onReset={handleReset}
        />

        {allCategories.length > 0 && (
          <CategoryFilter
            categories={allCategories}
            selected={filters.category}
            onSelect={handleCategorySelect}
          />
        )}
      </div>

      {error && (
        <div className="mt-6 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSpinner label="Loading events..." />
      ) : events.length === 0 ? (
        <div className="mt-8 rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-slate-700">No upcoming events found</p>
          <p className="mt-1 text-sm text-slate-500">
            Try adjusting your search criteria or clearing filters.
          </p>
        </div>
      ) : (
        <div className="mt-6">
          <p className="mb-4 text-xs font-medium uppercase tracking-wider text-slate-400">
            {eventCountLabel}
          </p>
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {events.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
