import { getPageUrl, getTrackPageUrl } from './config.js';
import {
  STATUS_META,
  apiFetch,
  clearStoredSession,
  escapeHtml,
  formatDateTime,
  formatPaiseToRupees,
  formatPhoneIndia,
  getStoredToken,
  renderStatusBadge,
  setButtonLoading,
  showToast,
} from './ui.js';

if (!getStoredToken()) {
  window.location.replace('login.html');
}

let currentStatusFilter = 'ALL';
let currentSearchQuery = '';

const headerShopName = document.getElementById('header-shop-name');
const headerShopCategory = document.getElementById('header-shop-category');
const logoutBtn = document.getElementById('logout-btn');

const kpiActive = document.getElementById('kpi-active');
const kpiWaiting = document.getElementById('kpi-waiting');
const kpiReady = document.getElementById('kpi-ready');
const kpiRevenue = document.getElementById('kpi-revenue');
const kpiCards = document.querySelectorAll('.kpi-card');

const searchInput = document.getElementById('search-input');
const filterPills = document.querySelectorAll('.filter-pill');
const jobsGrid = document.getElementById('jobs-grid');

const createModal = document.getElementById('create-modal');
const openCreateModalBtn = document.getElementById('open-create-modal-btn');
const closeCreateModalBtn = document.getElementById('close-create-modal-btn');
const cancelCreateBtn = document.getElementById('cancel-create-btn');
const createJobForm = document.getElementById('create-job-form');
const createJobError = document.getElementById('create-job-error');
const submitCreateBtn = document.getElementById('submit-create-btn');
const createdLinkBanner = document.getElementById('created-link-banner');
const createdLinkInput = document.getElementById('created-link-input');
const copyCreatedLinkBtn = document.getElementById('copy-created-link-btn');
const customerPhoneInput = document.getElementById('job-customer-phone');

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Tracking link copied');
  } catch {
    showToast('Copy failed', 'error');
  }
};

const pad2 = (n) => String(n || 0).padStart(2, '0');

const loadShopProfile = async () => {
  try {
    const data = await apiFetch('/api/auth/me', { auth: true });
    headerShopName.textContent = data.shop.shopName;
    headerShopCategory.textContent =
      data.shop.category.charAt(0) + data.shop.category.slice(1).toLowerCase();
  } catch (err) {
    if (err.status === 401) {
      clearStoredSession();
      window.location.replace('login.html');
    } else {
      showToast(err.message || 'Failed to load shop profile', 'error');
    }
  }
};

const syncFilterUI = () => {
  filterPills.forEach((pill) => {
    pill.classList.toggle('active', pill.dataset.status === currentStatusFilter);
  });
  kpiCards.forEach((card) => {
    card.classList.toggle('active-filter', card.dataset.kpiStatus === currentStatusFilter);
  });
};

const updateTabCounts = (allMatchingJobs) => {
  const counts = { ALL: allMatchingJobs.length };
  Object.keys(STATUS_META).forEach((st) => {
    counts[st] = 0;
  });
  allMatchingJobs.forEach((job) => {
    counts[job.status] = (counts[job.status] || 0) + 1;
  });
  document.querySelectorAll('[data-count-for]').forEach((el) => {
    el.textContent = String(counts[el.dataset.countFor] ?? 0);
  });
};

const loadJobs = async () => {
  try {
    const params = new URLSearchParams();
    if (currentSearchQuery.trim()) {
      params.set('q', currentSearchQuery.trim());
    }
    const queryStr = params.toString() ? `?${params.toString()}` : '';
    const data = await apiFetch(`/api/jobs${queryStr}`, { auth: true });

    kpiActive.textContent = pad2(data.kpis.activeJobs);
    kpiWaiting.textContent = pad2(data.kpis.waitingApproval);
    kpiReady.textContent = pad2(data.kpis.readyForPickup);
    kpiRevenue.textContent = formatPaiseToRupees(data.kpis.completedRevenuePaise || 0);

    const allJobs = data.jobs || [];
    updateTabCounts(allJobs);

    const visibleJobs =
      currentStatusFilter === 'ALL'
        ? allJobs
        : allJobs.filter((j) => j.status === currentStatusFilter);

    renderJobsCards(visibleJobs);
  } catch (err) {
    if (err.status === 401) {
      clearStoredSession();
      window.location.replace('login.html');
      return;
    }
    showToast(err.message || 'Failed to load jobs', 'error');
  }
};

const renderJobsCards = (jobs) => {
  if (jobs.length === 0) {
    jobsGrid.innerHTML = `<div class="card empty-state">No matching job cards.</div>`;
    return;
  }

  jobsGrid.innerHTML = jobs
    .map((job) => {
      const hasAmount = job.approvedAmountPaise > 0;
      const amountText = hasAmount ? formatPaiseToRupees(job.approvedAmountPaise) : 'Pending quote';
      const timeLabel =
        job.status === 'DELIVERED'
          ? `Delivered ${formatDateTime(job.updatedAt)}`
          : `Updated ${formatDateTime(job.updatedAt)}`;

      return `
        <article class="card job-card">
          <div class="job-card-top">
            <span class="mono form-helper" style="font-size: 12.5px;">${escapeHtml(job.jobNumber)}</span>
            ${renderStatusBadge(job.status)}
          </div>

          <div>
            <div class="job-card-title">${escapeHtml(job.itemTitle)}</div>
            <div class="form-helper" style="margin-top: 2px;">${escapeHtml(job.customerName)} &middot; ${escapeHtml(job.customerPhone)}</div>
          </div>

          <div class="job-card-bottom">
            <span class="mono" style="font-size: 14px; font-weight: 600; color: var(--heading);">${escapeHtml(amountText)}</span>
            <span class="form-helper" style="font-size: 12px;">${escapeHtml(timeLabel)}</span>
          </div>

          <div class="job-card-actions">
            <button
              type="button"
              class="btn btn-warm btn-sm"
              data-copy-token="${escapeHtml(job.trackingToken)}"
            >
              Copy Track Link
            </button>
            <a
              href="${escapeHtml(getPageUrl('job', { id: job._id }))}"
              class="btn btn-primary btn-sm"
            >
              Manage Job
            </a>
          </div>
        </article>
      `;
    })
    .join('');

  jobsGrid.querySelectorAll('[data-copy-token]').forEach((btn) => {
    btn.addEventListener('click', () => {
      copyText(getTrackPageUrl(btn.dataset.copyToken));
    });
  });
};

const openCreateModal = () => {
  createJobForm.reset();
  createJobError.classList.add('hidden');
  createdLinkBanner.classList.add('hidden');
  createModal.classList.remove('hidden');
  document.getElementById('job-customer-name').focus();
};

const closeCreateModal = () => {
  createModal.classList.add('hidden');
};

openCreateModalBtn.addEventListener('click', openCreateModal);
closeCreateModalBtn.addEventListener('click', closeCreateModal);
cancelCreateBtn.addEventListener('click', closeCreateModal);

createModal.addEventListener('click', (e) => {
  if (e.target === createModal) closeCreateModal();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !createModal.classList.contains('hidden')) {
    closeCreateModal();
  }
});

customerPhoneInput.addEventListener('blur', () => {
  if (customerPhoneInput.value.trim()) {
    customerPhoneInput.value = formatPhoneIndia(customerPhoneInput.value);
  }
});

copyCreatedLinkBtn.addEventListener('click', () => {
  copyText(createdLinkInput.value);
});

createJobForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  createJobError.classList.add('hidden');
  setButtonLoading(submitCreateBtn, true, 'Creating...');

  try {
    const estDateVal = document.getElementById('job-est-ready').value;
    const data = await apiFetch('/api/jobs', {
      method: 'POST',
      auth: true,
      body: {
        customerName: document.getElementById('job-customer-name').value.trim(),
        customerPhone: customerPhoneInput.value.trim(),
        itemTitle: document.getElementById('job-item-title').value.trim(),
        issueDescription: document.getElementById('job-issue-desc').value.trim(),
        estimatedReadyAt: estDateVal ? new Date(estDateVal).toISOString() : null,
      },
    });

    createdLinkInput.value = getTrackPageUrl(data.job.trackingToken);
    createdLinkBanner.classList.remove('hidden');
    createJobForm.reset();
    showToast(`Created ${data.job.jobNumber}`);
    await loadJobs();
  } catch (err) {
    createJobError.textContent = err.message;
    createJobError.classList.remove('hidden');
  } finally {
    setButtonLoading(submitCreateBtn, false);
  }
});

kpiCards.forEach((card) => {
  card.addEventListener('click', () => {
    currentStatusFilter = card.dataset.kpiStatus;
    syncFilterUI();
    loadJobs();
  });
});

filterPills.forEach((pill) => {
  pill.addEventListener('click', () => {
    currentStatusFilter = pill.dataset.status;
    syncFilterUI();
    loadJobs();
  });
});

let searchDebounce = null;
searchInput.addEventListener('input', () => {
  clearTimeout(searchDebounce);
  searchDebounce = setTimeout(() => {
    currentSearchQuery = searchInput.value;
    loadJobs();
  }, 220);
});

logoutBtn.addEventListener('click', () => {
  clearStoredSession();
  window.location.replace('login.html');
});

await loadShopProfile();
await loadJobs();
