// Gmail-upgrade guide sign-up (LP-22). Posts to its own Kit form so these
// sign-ups segment separately from Betty (9872350) and Safari (9870031).
// Kit request shape mirrors fable-pro.js: multipart `email_address`, JSON reply.
export const GMAIL_UPGRADE_KIT_FORM = '10292678';
export const GMAIL_UPGRADE_ENDPOINT = `https://app.kit.com/forms/${GMAIL_UPGRADE_KIT_FORM}/subscriptions`;
export const KIT_EMAIL_FIELD = 'email_address';
export const INVALID_EMAIL_MESSAGE = 'Enter a valid email address.';
export const SAVE_FAILED_MESSAGE = 'We could not save your signup. Please try again.';

/**
 * @param {{ email: string, valid: boolean, company?: string, fetchImpl?: typeof fetch }} input
 * @returns {Promise<{ ok: boolean, message: string }>}
 */
export const submitSignup = async ({ email, valid, company = '', fetchImpl = fetch }) => {
  if (!valid) return { ok: false, message: INVALID_EMAIL_MESSAGE };
  // Honeypot tripped: behave as if it succeeded, send nothing.
  if (company.trim()) return { ok: true, message: '' };
  try {
    const body = new FormData();
    body.append(KIT_EMAIL_FIELD, email);
    const response = await fetchImpl(GMAIL_UPGRADE_ENDPOINT, {
      method: 'POST',
      body,
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(SAVE_FAILED_MESSAGE);
    const result = await response.json().catch(() => ({}));
    if (result.status !== 'success' && result.status !== 'quarantined') {
      throw new Error(result.errors?.join(', ') || SAVE_FAILED_MESSAGE);
    }
    return { ok: true, message: '' };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'Something went wrong. Please try again.' };
  }
};
