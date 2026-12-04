import { API_BASE_URL } from './config.js';

export const STATUS_META = {
  RECEIVED: { label: 'Received', badgeClass: 'badge-received' },
  DIAGNOSING: { label: 'Diagnosing', badgeClass: 'badge-diagnosing' },
  QUOTE_SENT: { label: 'Quote sent', badgeClass: 'badge-quote' },
  APPROVED: { label: 'Approved', badgeClass: 'badge-approved' },
  REJECTED: { label: 'Rejected', badgeClass: 'badge-rejected' },
  IN_PROGRESS: { label: 'In progress', badgeClass: 'badge-progress' },
  READY: { label: 'Ready', badgeClass: 'badge-ready' },
  DELIVERED: { label: 'Delivered', badgeClass: 'badge-delivered' },
  CANCELLED: { label: 'Cancelled', badgeClass: 'badge-cancelled' },
};

export const escapeHtml = (value) => {
  const str = String(value ?? '');
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
};

export const formatPaiseToRupees = (paise) => {
  const amount = Number(paise || 0) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
};

export const rupeesToPaise = (rupees) => {
  const num = Number(rupees);
  if (Number.isNaN(num) || num < 0) return -1;
  return Math.round(num * 100);
};

export const formatDateTime = (isoDate) => {
  if (!isoDate) return '—';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '—';
  const day = date.getDate();
  const month = date.toLocaleString('en-IN', { month: 'short' });
  const time = date.toLocaleString('en-IN', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).toLowerCase();
  return `${day} ${month}, ${time}`;
};

export const formatDate = (isoDate) => {
  if (!isoDate) return 'Not set';
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return 'Not set';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}-${month}-${year}`;
};

export const formatPhoneIndia = (value) => {
  const digits = String(value || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`;
  }
  return value;
};

export const renderStatusBadge = (status) => {
  const meta = STATUS_META[status] || { label: status, badgeClass: 'badge-neutral' };
  return `<span class="badge ${meta.badgeClass}">${escapeHtml(meta.label)}</span>`;
};

export const setButtonLoading = (btn, loading, loadingLabel) => {
  if (!btn) return;
  if (loading) {
    btn.dataset.originalText = btn.textContent;
    btn.disabled = true;
    if (loadingLabel) btn.textContent = loadingLabel;
  } else {
    btn.disabled = false;
    if (btn.dataset.originalText) {
      btn.textContent = btn.dataset.originalText;
    }
  }
};

export const showToast = (message, type = 'success') => {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type === 'error' ? 'toast-error' : ''}`;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3000);
};

export const getStoredToken = () => localStorage.getItem('fixtrack_token');
export const setStoredToken = (token) => localStorage.setItem('fixtrack_token', token);
export const clearStoredSession = () => {
  localStorage.removeItem('fixtrack_token');
  localStorage.removeItem('fixtrack_shop');
};

export const apiFetch = async (path, options = {}) => {
  const { auth = false, headers = {}, body, ...rest } = options;
  const finalHeaders = { ...headers };

  if (body && !(body instanceof FormData)) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getStoredToken();
    if (token) {
      finalHeaders.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...rest,
    headers: finalHeaders,
    body: body && typeof body !== 'string' && !(body instanceof FormData) ? JSON.stringify(body) : body,
  });

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/pdf')) {
    if (!response.ok) {
      throw new Error('Failed to download PDF receipt');
    }
    return response.blob();
  }

  const data = await response.json().catch(() => ({
    success: false,
    message: 'Unexpected server response',
  }));

  if (!response.ok) {
    const error = new Error(data.message || 'Request failed');
    error.status = response.status;
    error.errors = data.errors || [];
    throw error;
  }

  return data;
};
