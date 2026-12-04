import { extractTrackingToken } from './config.js';
import {
  STATUS_META,
  apiFetch,
  escapeHtml,
  formatDate,
  formatDateTime,
  formatPaiseToRupees,
  renderStatusBadge,
  setButtonLoading,
  showToast,
} from './ui.js';

const params = new URLSearchParams(window.location.search);
const pathTokenMatch = window.location.pathname.match(/\/track\/([a-fA-F0-9]{32})/);
const trackingToken = extractTrackingToken(
  params.get('token') || (pathTokenMatch ? pathTokenMatch[1] : '')
);

const loadingEl = document.getElementById('track-loading');
const invalidEl = document.getElementById('track-invalid');
const contentEl = document.getElementById('track-content');
const refreshBtn = document.getElementById('refresh-track-btn');

const trackJobNumber = document.getElementById('track-job-number');
const trackItemTitle = document.getElementById('track-item-title');
const trackStatusBadge = document.getElementById('track-status-badge');
const trackIssueDesc = document.getElementById('track-issue-desc');
const trackShopName = document.getElementById('track-shop-name');
const trackShopContact = document.getElementById('track-shop-contact');
const trackEstReady = document.getElementById('track-est-ready');

const otpBanner = document.getElementById('otp-banner');
const trackOtpDigits = document.getElementById('track-otp-digits');

const quoteApprovalCard = document.getElementById('quote-approval-card');
const activeQuoteVersion = document.getElementById('active-quote-version');
const activeQuoteItems = document.getElementById('active-quote-items');
const activeQuoteTotal = document.getElementById('active-quote-total');
const quoteDecisionError = document.getElementById('quote-decision-error');
const customerNoteInput = document.getElementById('customer-note-input');
const quoteHistoryInline = document.getElementById('quote-history-inline');
const approveQuoteBtn = document.getElementById('approve-quote-btn');
const rejectQuoteBtn = document.getElementById('reject-quote-btn');

const quoteHistorySection = document.getElementById('quote-history-section');
const quoteHistoryCount = document.getElementById('quote-history-count');
const trackQuoteHistory = document.getElementById('track-quote-history');

const publicReceiptBtn = document.getElementById('public-receipt-btn');
const trackTimeline = document.getElementById('track-timeline');

let currentJobNumber = 'Job';

const showInvalid = () => {
  loadingEl.classList.add('hidden');
  contentEl.classList.add('hidden');
  invalidEl.classList.remove('hidden');
};

const loadTracking = async () => {
  if (!trackingToken) {
    showInvalid();
    return;
  }

  try {
    const data = await apiFetch(`/api/track/${encodeURIComponent(trackingToken)}`);
    renderTrackingPage(data);
    loadingEl.classList.add('hidden');
    invalidEl.classList.add('hidden');
    contentEl.classList.remove('hidden');
  } catch (err) {
    if (err.status === 404) {
      showInvalid();
    } else {
      loadingEl.querySelector('.card').textContent = err.message || 'Could not load job details.';
    }
  }
};

const renderTrackingPage = ({ job, shop, quotes, events }) => {
  currentJobNumber = job.jobNumber;
  trackJobNumber.textContent = `JOB #${job.jobNumber}`;
  trackItemTitle.textContent = job.itemTitle;
  trackStatusBadge.innerHTML = renderStatusBadge(job.status);
  trackIssueDesc.textContent = `Reported issue: ${job.issueDescription}`;
  trackShopName.textContent = shop?.shopName || 'Service Shop';
  trackShopContact.textContent = shop ? `${shop.phone} · ${shop.address}` : '';
  trackEstReady.textContent = formatDate(job.estimatedReadyAt);

  if (job.status === 'READY' && job.deliveryOtp) {
    trackOtpDigits.textContent = job.deliveryOtp;
    otpBanner.classList.remove('hidden');
  } else {
    otpBanner.classList.add('hidden');
  }

  const pendingQuote = quotes.find((q) => q.status === 'PENDING');
  const pastQuotes = quotes.filter((q) => q.status !== 'PENDING');

  if (job.status === 'QUOTE_SENT' && pendingQuote) {
    activeQuoteVersion.textContent = `Quote v${pendingQuote.version} · Pending`;
    activeQuoteItems.innerHTML = pendingQuote.items
      .map(
        (item) => `
          <tr>
            <td>${escapeHtml(item.description)}</td>
            <td>${escapeHtml(formatPaiseToRupees(item.amountPaise))}</td>
          </tr>
        `
      )
      .join('');
    activeQuoteTotal.textContent = formatPaiseToRupees(pendingQuote.totalPaise);
    quoteDecisionError.classList.add('hidden');

    if (pastQuotes.length > 0) {
      const latestPast = pastQuotes[0];
      quoteHistoryInline.innerHTML = `<span class="form-helper">Prior Quote v${latestPast.version} (${escapeHtml(formatPaiseToRupees(latestPast.totalPaise))}) &mdash; ${escapeHtml(latestPast.status.toLowerCase())}</span>`;
    } else {
      quoteHistoryInline.innerHTML = '';
    }

    quoteApprovalCard.classList.remove('hidden');
  } else {
    quoteApprovalCard.classList.add('hidden');
  }

  if (pastQuotes.length > 0) {
    quoteHistoryCount.textContent = String(pastQuotes.length);
    trackQuoteHistory.innerHTML = pastQuotes
      .map((q) => {
        const itemsHtml = q.items
          .map(
            (item) =>
              `<div style="display:flex;justify-content:space-between;gap:8px;color:var(--text-secondary);"><span>${escapeHtml(item.description)}</span><span class="mono">${escapeHtml(formatPaiseToRupees(item.amountPaise))}</span></div>`
          )
          .join('');
        return `
          <div class="quote-version-item">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;">
              <strong class="mono">Quote v${q.version} &middot; ${escapeHtml(q.status)}</strong>
              <strong class="mono">${escapeHtml(formatPaiseToRupees(q.totalPaise))}</strong>
            </div>
            ${itemsHtml}
          </div>
        `;
      })
      .join('');
    quoteHistorySection.classList.remove('hidden');
  } else {
    quoteHistorySection.classList.add('hidden');
  }

  publicReceiptBtn.classList.toggle('hidden', job.status !== 'DELIVERED');

  trackTimeline.innerHTML = events
    .map((ev, index) => {
      const label = STATUS_META[ev.toStatus]?.label || ev.toStatus;
      const dotColor = index === events.length - 1 ? '#D97706' : '#0D9488';
      return `
        <div class="timeline-row">
          <div class="timeline-row-left">
            <span class="timeline-dot" style="background: ${dotColor};"></span>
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
};

const submitDecision = async (decision) => {
  quoteDecisionError.classList.add('hidden');
  const targetBtn = decision === 'APPROVED' ? approveQuoteBtn : rejectQuoteBtn;
  const otherBtn = decision === 'APPROVED' ? rejectQuoteBtn : approveQuoteBtn;
  setButtonLoading(targetBtn, true, 'Submitting...');
  otherBtn.disabled = true;

  try {
    await apiFetch(`/api/track/${encodeURIComponent(trackingToken)}/decision`, {
      method: 'POST',
      body: {
        decision,
        customerNote: customerNoteInput.value.trim() || undefined,
      },
    });
    customerNoteInput.value = '';
    showToast(decision === 'APPROVED' ? 'Quote approved' : 'Quote rejected');
    await loadTracking();
  } catch (err) {
    quoteDecisionError.textContent = err.message || 'Could not submit decision';
    quoteDecisionError.classList.remove('hidden');
  } finally {
    setButtonLoading(targetBtn, false);
    otherBtn.disabled = false;
  }
};

approveQuoteBtn.addEventListener('click', () => submitDecision('APPROVED'));
rejectQuoteBtn.addEventListener('click', () => submitDecision('REJECTED'));

publicReceiptBtn.addEventListener('click', async () => {
  setButtonLoading(publicReceiptBtn, true, 'Downloading...');
  try {
    const blob = await apiFetch(`/api/track/${encodeURIComponent(trackingToken)}/receipt`);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `FixTrack-Receipt-${currentJobNumber}.pdf`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    showToast(err.message || 'Could not download receipt', 'error');
  } finally {
    setButtonLoading(publicReceiptBtn, false);
  }
});

refreshBtn.addEventListener('click', () => {
  loadTracking();
  showToast('Updated');
});

loadTracking();
