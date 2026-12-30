import { PROFILE } from '../data/portfolio.js';

export function initContactForm(formEl, copyBtn) {
  if (copyBtn) {
    const labelEl = copyBtn.querySelector('[data-copy-label]');
    copyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(PROFILE.email);
        if (labelEl) labelEl.textContent = 'Copied to clipboard';
        setTimeout(() => {
          if (labelEl) labelEl.textContent = PROFILE.email;
        }, 1800);
      } catch {
        window.location.href = `mailto:${PROFILE.email}`;
      }
    });
  }

  if (!formEl) return;
  const submitBtn = formEl.querySelector('#contact-submit');
  const statusEl = formEl.querySelector('#contact-status');

  formEl.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = formEl.querySelector('#cf-name').value.trim();
    const email = formEl.querySelector('#cf-email').value.trim();
    const message = formEl.querySelector('#cf-message').value.trim();

    if (!name || !email || !message) {
      statusEl.textContent = 'Fill in name, email, and message.';
      statusEl.className = 'form-status is-error';
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending…';
    statusEl.textContent = '';
    statusEl.className = 'form-status';

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || 'Could not send message');

      statusEl.textContent = 'Message sent. Thanks for reaching out.';
      statusEl.className = 'form-status is-success';
      formEl.reset();
    } catch (err) {
      statusEl.textContent = err.message || 'Unable to reach mail endpoint.';
      statusEl.className = 'form-status is-error';
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send message';
    }
  });
}
