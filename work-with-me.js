// LP-06 preview. Submission is OFF: hello@drlizlondon.com has no MX record, so mail to it is lost.
// With the flag off, submit validates, shows a notice, and makes no network request at all.
// Live delivery (once MX works and the founder turns the flag on): POST to the existing
// /api/contact endpoint, which also needs name, email and a message of at least 20 characters,
// so the live version needs name and email fields added first.
export const SUBMIT_ENABLED = false;

const form = document.querySelector('[data-wwm-form]');
const status = document.querySelector('[data-wwm-status]');

if (form instanceof HTMLFormElement && status instanceof HTMLElement) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!form.querySelector('input[name="theme"]:checked')) {
      status.textContent = 'Please pick the closest theme.';
      form.querySelector('input[name="theme"]')?.focus();
      return;
    }
    if (!SUBMIT_ENABLED) {
      status.textContent = 'Enquiries are not open yet. Nothing has been sent.';
      return;
    }
    const data = Object.fromEntries(new FormData(form));
    await fetch('/api/contact', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
  });
}
