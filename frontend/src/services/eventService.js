import api from './api';

export async function getEvents(includePast = false) {
  const { data } = await api.get('/api/events', {
    params: includePast ? { include_past: true } : undefined,
  });
  return data;
}

export async function searchEvents(filters = {}) {
  const params = {};
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) {
      params[key] = value;
    }
  });
  const { data } = await api.get('/api/events/search', { params });
  return data;
}

export async function getEventById(eventId) {
  const { data } = await api.get(`/api/events/${eventId}`);
  return data;
}

export async function createEvent(payload) {
  const { data } = await api.post('/api/events', payload);
  return data;
}

export async function updateEvent(eventId, payload) {
  const { data } = await api.put(`/api/events/${eventId}`, payload);
  return data;
}

export async function deleteEvent(eventId) {
  const { data } = await api.delete(`/api/events/${eventId}`);
  return data;
}

export async function addSeatsToEvent(eventId, seats) {
  const { data } = await api.post(`/api/events/${eventId}/add-seats`, { seats });
  return data;
}
