const isLocalhost =
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.protocol === 'file:';

export const API_BASE_URL = isLocalhost
  ? 'http://localhost:5000'
  : 'https://fixtrack-fazb.onrender.com';

const isExtensionlessRoute = () => {
  if (window.location.protocol === 'file:') return false;
  const path = window.location.pathname;
  if (path.endsWith('.html')) return false;
  if (path !== '/' && path !== '') return true;
  return false;
};

export const getPageUrl = (pageName, queryParams = {}) => {
  const file = isExtensionlessRoute() ? pageName : `${pageName}.html`;
  const url = new URL(file, window.location.href);
  Object.entries(queryParams).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });
  return url.toString();
};

export const resolvePageUrl = async (pageName, queryParams = {}) => {
  let useClean = isExtensionlessRoute();
  if (!useClean && window.location.protocol !== 'file:') {
    try {
      const probe = await fetch(pageName, { method: 'HEAD', redirect: 'manual' });
      if (probe.status === 200) useClean = true;
    } catch {
      useClean = false;
    }
  }
  const file = useClean ? pageName : `${pageName}.html`;
  const url = new URL(file, window.location.href);
  Object.entries(queryParams).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });
  return url.toString();
};

export const getTrackPageUrl = (trackingToken) => {
  return getPageUrl('track', { token: trackingToken });
};

export const extractTrackingToken = (input) => {
  const raw = String(input || '').trim();
  if (!raw) return '';

  try {
    if (raw.includes('token=')) {
      const parsed = new URL(raw, window.location.href);
      const tokenParam = parsed.searchParams.get('token');
      if (tokenParam) return tokenParam.trim();
    }
    const pathMatch = raw.match(/\/track\/([a-fA-F0-9]{32})/);
    if (pathMatch) return pathMatch[1];
  } catch {
    const queryMatch = raw.match(/token=([a-fA-F0-9]+)/);
    if (queryMatch) return queryMatch[1];
  }

  return raw;
};
