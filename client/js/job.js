import { getTrackPageUrl } from './config.js';
import {
  STATUS_META,
  apiFetch,
  clearStoredSession,
  escapeHtml,
  formatDate,
  formatDateTime,
  formatPaiseToRupees,
  getStoredToken,
  renderStatusBadge,
  rupeesToPaise,
  setButtonLoading,
  showToast,
} from './ui.js';

if (!getStoredToken()) {
  window.location.replace('login.html');
}

const params = new URLSearchParams(window.location.search);
const jobId = (params.get('id') || '').trim();

const STAGES = [
  'RECEIVED',
  'DIAGNOSING',
  'QUOTE_SENT',
  'APPROVED',
  'IN_PROGRESS',
  'READY',
  'DELIVERED',
  'CANCELLED',
];

const headerShopName = document.getElementById('header-shop-name');
const logoutBtn = document.getElementById('logout-btn');
const manageLoading = document.getElementById('manage-loading');
const manageErrorPage = document.getElementById('manage-error-page');
const manageContent = document.getElementById('manage-content');
const manageError = document.getElementById('manage-error');

const jobNumberEl = document.getElementById('job-number');
const jobItemTitleEl = document.getElementById('job-item-title');
const jobStatusBadgeEl = document.getElementById('job-status-badge');

const quoteVersionText = document.getElementById('quote-version-text');
const quoteBuilderForm = document.getElementById('quote-builder-form');
const quoteItemsTbody = document.getElementById('quote-items-tbody');
const addQuoteRowBtn = document.getElementById('add-quote-row-btn');
const quoteNoteInput = document.getElementById('quote-note-input');
const quoteBuilderTotal = document.getElementById('quote-builder-total');
const sendQuoteBtn = document.getElementById('send-quote-btn');
const quoteHistoryBox = document.getElementById('quote-history-box');

const activityList = document.getElementById('activity-list');

const copyTrackLinkBtn = document.getElementById('copy-track-link-btn');
const customerNameEl = document.getElementById('customer-name');
const customerPhoneEl = document.getElementById('customer-phone');
const estReadyText = document.getElementById('est-ready-text');
const issueDescriptionEl = document.getElementById('issue-description');

const statusNoteInput = document.getElementById('status-note-input');
const stageList = document.getElementById('stage-list');

const pickupWaitingNote = document.getElementById('pickup-waiting-note');
const pickupReadyBox = document.getElementById('pickup-ready-box');
const otpDeliverForm = document.getElementById('otp-deliver-form');
const deliverOtpInput = document.getElementById('deliver-otp-input');
const deliverOtpBtn = document.getElementById('deliver-otp-btn');
const receiptBox = document.getElementById('receipt-box');
const downloadReceiptBtn = document.getElementById('download-receipt-btn');

let activeDetail = null;

const copyText = async (text) => {
  try {
    await navigator.clipboard.writeText(text);
    showToast('Tracking link copied');
  } catch {
    showToast('Copy failed', 'error');
  }
};

const loadShop = async () => {
  try {
    const data = await apiFetch('/api/auth/me', { auth: true });
    headerShopName.textContent = data.shop.shopName;
  } catch (err) {
    if (err.status === 401) {
      clearStoredSession();
      window.location.replace('login.html');
    }
  }
};

const addQuoteRow = (desc = '', qty = '1', price = '') => {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td><input type="text" class="form-input quote-desc-input" placeholder="Part or labor description" value="${escapeHtml(desc)}" required /></td>
    <td><input type="number" min="1" step="1" class="form-input mono quote-qty-input" value="${escapeHtml(qty)}" required /></td>
    <td><input type="number" min="0" step="0.01" class="form-input mono quote-price-input" placeholder="0.00" value="${escapeHtml(price)}" required /></td>
    <td class="line-total-cell">₹0.00</td>
    <td><button type="button" class="btn-text remove-line-btn">Remove</button></td>
  `;

  const updateRowAndTotal = () => {
    const q = Math.max(1, parseInt(tr.querySelector('.quote-qty-input').value || '1', 10) || 1);
    const p = rupeesToPaise(tr.querySelector('.quote-price-input').value || 0);
    const linePaise = p > 0 ? q * p : 0;
    tr.querySelector('.line-total-cell').textContent = formatPaiseToRupees(linePaise);
    updateQuoteTotal();
  };

  tr.querySelector('.quote-qty-input').addEventListener('input', updateRowAndTotal);
  tr.querySelector('.quote-price-input').addEventListener('input', updateRowAndTotal);
  tr.querySelector('.remove-line-btn').addEventListener('click', () => {
    if (quoteItemsTbody.children.length > 1) {
      tr.remove();
      updateQuoteTotal();
    } else {
      showToast('At least one line item is required', 'error');
    }
  });

  quoteItemsTbody.appendChild(tr);
  updateRowAndTotal();
};

const updateQuoteTotal = () => {
  let totalPaise = 0;
  quoteItemsTbody.querySelectorAll('tr').forEach((tr) => {
    const q = Math.max(1, parseInt(tr.querySelector('.quote-qty-input').value || '1', 10) || 1);
    const p = rupeesToPaise(tr.querySelector('.quote-price-input').value || 0);
    if (p > 0) totalPaise += q * p;
  });
  quoteBuilderTotal.textContent = formatPaiseToRupees(totalPaise);
};

const resetQuoteForm = () => {
  quoteItemsTbody.innerHTML = '';
  quoteNoteInput.value = '';
  addQuoteRow('', '1', '');
};

const loadJob = async () => {
  if (!jobId) {
    manageLoading.classList.add('hidden');
    manageErrorPage.classList.remove('hidden');
    return;
  }

  try {
    const data = await apiFetch(`/api/jobs/${encodeURIComponent(jobId)}`, { auth: true });
    activeDetail = data;
    renderJobPage(data);
    manageLoading.classList.add('hidden');
    manageErrorPage.classList.add('hidden');
    manageContent.classList.remove('hidden');
  } catch (err) {
    manageLoading.classList.add('hidden');
    manageErrorPage.classList.remove('hidden');
  }
};

const renderJobPage = ({ job, quotes, events }) => {
  jobNumberEl.textContent = job.jobNumber;
  jobItemTitleEl.textContent = job.itemTitle;
  jobStatusBadgeEl.innerHTML = renderStatusBadge(job.status);

  customerNameEl.textContent = job.customerName;
  customerPhoneEl.textContent = job.customerPhone;
  estReadyText.textContent = `Est. ready: ${formatDate(job.estimatedReadyAt)}`;
  issueDescriptionEl.textContent = job.issueDescription;
  copyTrackLinkBtn.onclick = () => copyText(getTrackPageUrl(job.trackingToken));

  const canSendQuote = ['RECEIVED', 'DIAGNOSING', 'QUOTE_SENT', 'APPROVED', 'REJECTED', 'IN_PROGRESS'].includes(
    job.status
  );
  quoteVersionText.textContent = `Next: v${(job.currentQuoteVersion || 0) + 1}`;
  quoteBuilderForm.classList.toggle('hidden', !canSendQuote);

  if (quotes.length > 0) {
    quoteHistoryBox.classList.remove('hidden');
    quoteHistoryBox.innerHTML = quotes
      .map((q) => {
        const lines = q.items
          .map(
            (i) =>
              `<div style="display:flex;justify-content:space-between;gap:8px;color:var(--text-secondary);"><span>${escapeHtml(i.description)}</span><span class="mono">${escapeHtml(formatPaiseToRupees(i.amountPaise))}</span></div>`
          )
          .join('');
        return `
          <div class="quote-version-item">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
              <span class="mono" style="color: var(--heading);">v${q.version} (${escapeHtml(q.status)})</span>
              <span class="mono" style="color: var(--heading);">${escapeHtml(formatPaiseToRupees(q.totalPaise))}</span>
            </div>
            ${lines}
            ${q.customerNote ? `<div class="form-helper" style="margin-top:6px;">Customer note: ${escapeHtml(q.customerNote)}</div>` : ''}
          </div>
        `;
      })
      .join('');
  } else {
    quoteHistoryBox.classList.add('hidden');
  }

  activityList.innerHTML = events
    .map((ev) => {
      const label = STATUS_META[ev.toStatus]?.label || ev.toStatus;
      return `
        <div class="timeline-row">
          <div class="timeline-row-left">
            <span class="timeline-dot"></span>
            <div>
              <div style="font-size: 13.5px; font-weight: 600; color: var(--heading);">
                ${escapeHtml(label)}
                <span class="actor-tag">${escapeHtml(ev.actor)}</span>
              </div>
              ${ev.note ? `<div class="form-helper" style="margin-top: 2px;">${escapeHtml(ev.note)}</div>` : ''}
            </div>
          </div>
          <div class="mono form-helper" style="font-size: 12px; white-space: nowrap;">${escapeHtml(formatDateTime(ev.createdAt))}</div>
        </div>
      `;
    })
    .join('');

  const allowedNext = job.allowedNextStatuses || [];
  stageList.innerHTML = STAGES.map((stage) => {
    const label = STATUS_META[stage]?.label || stage;
    const isCurrent = stage === job.status;
    const isAllowed = allowedNext.includes(stage);
    const btnHtml = isAllowed
      ? `<button type="button" class="btn ${stage === 'CANCELLED' ? 'btn-danger' : 'btn-secondary'} btn-h32" data-next-stage="${escapeHtml(stage)}">${stage === 'READY' ? 'Mark ready' : 'Move'}</button>`
      : `<span class="form-helper">${isCurrent ? 'Current' : ''}</span>`;

    return `
      <div class="stage-row ${isCurrent ? 'is-current' : ''}">
        <span>${escapeHtml(label)}</span>
        ${btnHtml}
      </div>
    `;
  }).join('');

  stageList.querySelectorAll('[data-next-stage]').forEach((btn) => {
    btn.addEventListener('click', () => handleStatusChange(btn.dataset.nextStage, btn));
  });

  const isReady = job.status === 'READY';
  pickupReadyBox.classList.toggle('hidden', !isReady);
  pickupWaitingNote.classList.toggle('hidden', isReady || job.status === 'DELIVERED');
  if (job.status === 'DELIVERED') {
    pickupWaitingNote.classList.remove('hidden');
    pickupWaitingNote.textContent = 'Item delivered to customer.';
  } else if (!isReady) {
    pickupWaitingNote.textContent = 'OTP handover activates once the job moves to Ready.';
  }

  const hasApprovedQuote = quotes.some((q) => q.status === 'APPROVED');
  const receiptReady =
    ['APPROVED', 'IN_PROGRESS', 'READY', 'DELIVERED'].includes(job.status) || hasApprovedQuote;
  receiptBox.classList.toggle('hidden', !receiptReady);
};

const handleStatusChange = async (nextStatus, btnEl) => {
  manageError.classList.add('hidden');
  setButtonLoading(btnEl, true, 'Saving...');
  try {
    await apiFetch(`/api/jobs/${encodeURIComponent(jobId)}/status`, {
      method: 'PATCH',
      auth: true,
      body: {
        status: nextStatus,
        note: statusNoteInput.value.trim() || undefined,
      },
    });
    statusNoteInput.value = '';
    showToast(`Moved to ${STATUS_META[nextStatus]?.label || nextStatus}`);
    await loadJob();
  } catch (err) {
    manageError.textContent = err.message;
    manageError.classList.remove('hidden');
  } finally {
    setButtonLoading(btnEl, false);
  }
};

quoteBuilderForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  manageError.classList.add('hidden');

  const rows = Array.from(quoteItemsTbody.querySelectorAll('tr'));
  const items = [];

  for (const row of rows) {
    const desc = row.querySelector('.quote-desc-input').value.trim();
    const qty = parseInt(row.querySelector('.quote-qty-input').value || '1', 10);
    const pricePaise = rupeesToPaise(row.querySelector('.quote-price-input').value);
    if (!desc || Number.isNaN(qty) || qty < 1 || pricePaise < 0) {
      manageError.textContent = 'Enter description, quantity, and price for all quote lines.';
      manageError.classList.remove('hidden');
      return;
    }
    items.push({
      description: qty > 1 ? `${desc} (x${qty})` : desc,
      amountPaise: qty * pricePaise,
    });
  }

  setButtonLoading(sendQuoteBtn, true, 'Sending...');
  try {
    await apiFetch(`/api/jobs/${encodeURIComponent(jobId)}/quotes`, {
      method: 'POST',
      auth: true,
      body: {
        items,
        note: quoteNoteInput.value.trim() || undefined,
      },
    });
    resetQuoteForm();
    showToast('Quote sent');
    await loadJob();
  } catch (err) {
    manageError.textContent = err.message;
    manageError.classList.remove('hidden');
  } finally {
    setButtonLoading(sendQuoteBtn, false);
  }
});

otpDeliverForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  manageError.classList.add('hidden');
  const otp = deliverOtpInput.value.trim();

  setButtonLoading(deliverOtpBtn, true, 'Verifying...');
  try {
    await apiFetch(`/api/jobs/${encodeURIComponent(jobId)}/deliver`, {
      method: 'POST',
      auth: true,
      body: { otp },
    });
    deliverOtpInput.value = '';
    showToast('Item delivered');
    await loadJob();
  } catch (err) {
    manageError.textContent = err.message;
    manageError.classList.remove('hidden');
  } finally {
    setButtonLoading(deliverOtpBtn, false);
  }
});

downloadReceiptBtn.addEventListener('click', async () => {
  if (!activeDetail) return;
  setButtonLoading(downloadReceiptBtn, true, 'Downloading...');
  try {
    const blob = await apiFetch(`/api/jobs/${encodeURIComponent(jobId)}/receipt`, { auth: true });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FixTrack-Receipt-${activeDetail.job.jobNumber}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    showToast(err.message || 'Could not download receipt', 'error');
  } finally {
    setButtonLoading(downloadReceiptBtn, false);
  }
});

addQuoteRowBtn.addEventListener('click', () => addQuoteRow('', '1', ''));

logoutBtn.addEventListener('click', () => {
  clearStoredSession();
  window.location.replace('login.html');
});

resetQuoteForm();
await loadShop();
await loadJob();
