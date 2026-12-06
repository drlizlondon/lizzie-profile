import { submitSignup } from './guide-signup-core.js';

const form = /** @type {HTMLFormElement | null} */ (document.querySelector('[data-guide-signup-form]'));
const emailInput = /** @type {HTMLInputElement | null} */ (document.querySelector('[data-guide-signup-email]'));
const submitButton = /** @type {HTMLButtonElement | null} */ (document.querySelector('[data-guide-signup-submit]'));
const formStatus = /** @type {HTMLElement | null} */ (document.querySelector('[data-guide-signup-status]'));
const success = /** @type {HTMLElement | null} */ (document.querySelector('[data-guide-signup-success]'));

const LABEL = 'Send me the email version';

form?.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (!emailInput || !submitButton || !formStatus) return;
  formStatus.textContent = '';
  const companyInput = form.elements.namedItem('company');
  submitButton.disabled = true;
  submitButton.setAttribute('aria-busy', 'true');
  try {
    const result = await submitSignup({
      email: emailInput.value,
      valid: emailInput.checkValidity(),
      company: companyInput instanceof HTMLInputElement ? companyInput.value : '',
    });
    if (!result.ok) {
      formStatus.textContent = result.message;
      if (!emailInput.checkValidity()) emailInput.focus();
      return;
    }
    form.hidden = true;
    if (success) {
      success.hidden = false;
      success.focus({ preventScroll: true });
    }
  } finally {
    submitButton.disabled = false;
    submitButton.removeAttribute('aria-busy');
    submitButton.textContent = LABEL;
  }
});
