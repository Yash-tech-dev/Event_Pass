export function parseUtcDate(isoString) {
  if (!isoString) return null;
  const hasTz = /(?:Z|[+-]\d{2}:\d{2})$/i.test(isoString);
  return new Date(hasTz ? isoString : `${isoString}Z`);
}

export function formatDateTime(isoString) {
  const date = parseUtcDate(isoString);
  if (!date) return '';
  return new Intl.DateTimeFormat('en-US', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatCurrency(amount) {
  const num = Number(amount);
  if (Number.isNaN(num)) return '$0.00';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
  }).format(num);
}

export function isEventStarted(eventDate) {
  const date = parseUtcDate(eventDate);
  if (!date) return false;
  return date.getTime() <= Date.now();
}

export function extractApiError(error, fallback = 'Something went wrong. Please try again.') {
  const data = error?.response?.data;
  if (!data) return error?.message || fallback;
  if (typeof data.detail === 'string') return data.detail;
  if (Array.isArray(data.detail) && data.detail.length > 0) {
    return data.detail.map((item) => item.message || item.msg).join(', ');
  }
  if (typeof data.error === 'string') return data.error;
  return fallback;
}
