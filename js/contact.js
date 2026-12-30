/* Contact form. EmailJS loads only when someone starts filling it in. */
'use strict';

(function () {
  const { $, fieldError } = window.SK;
  const EMAILJS_URL = 'https://cdn.jsdelivr.net/npm/@emailjs/browser@4/dist/email.min.js';
  const EMAILJS_KEY = 'VE15LJ5saRcOCqWKK';
  const form = $('#contactForm');
  const button = $('#submitBtn');
  const status = $('#formStatus');

  let loading = null;
  function loadEmail() {
    if (!loading) {
      loading = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = EMAILJS_URL;
        script.onload = () => { window.emailjs.init(EMAILJS_KEY); resolve(window.emailjs); };
        script.onerror = () => { loading = null; script.remove(); reject(new Error('EmailJS did not load')); };
        document.head.appendChild(script);
      });
    }
    return loading;
  }
  form.addEventListener('focusin', () => loadEmail().catch(() => { /* retried on send */ }), { once: true });

  const CHECKS = {
    name: value => (value ? '' : 'Add your name, so I know who\'s writing.'),
    email: value => (!value ? 'Add your email address, so I can reply.' : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? '' : 'Check this address. It should look like name@company.com.'),
    message: value => (value ? '' : 'Tell me a little about the role.')
  };
  const valueOf = id => $(`#${id}`).value.trim();
  Object.keys(CHECKS).forEach(id => {
    const field = $(`#${id}`);
    field.addEventListener('blur', () => { if (field.value.trim()) fieldError(id, CHECKS[id](valueOf(id))); });
    field.addEventListener('input', () => { if (field.getAttribute('aria-invalid')) fieldError(id, CHECKS[id](valueOf(id))); });
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const problems = Object.keys(CHECKS).filter(id => {
      const message = CHECKS[id](valueOf(id));
      fieldError(id, message);
      return message;
    });
    if (problems.length) { $(`#${problems[0]}`).focus(); return; }

    button.disabled = true;
    button.textContent = 'Sending';
    status.textContent = '';
    try {
      const emailjs = await loadEmail();
      await emailjs.send('service_va6rir4', 'template_ghazj8i', {
        from_name: valueOf('name'),
        from_email: valueOf('email'),
        inquiry_type: valueOf('type') || 'Not specified',
        message: valueOf('message')
      }, EMAILJS_KEY);
      form.hidden = true;
      const done = $('#formSuccess');
      done.hidden = false;
      done.focus();
    } catch (error) {
      console.error('Message not sent:', error);
      /* Keep what they wrote and hand it to their email app instead */
      const body = `${valueOf('message')}\n\n${valueOf('name')}\n${valueOf('email')}`;
      const link = document.createElement('a');
      link.href = `mailto:me@senthilsivaraman.com?subject=${encodeURIComponent(valueOf('type') || 'Hello from your site')}&body=${encodeURIComponent(body)}`;
      link.textContent = 'send it from your email app';
      status.replaceChildren('The message didn\'t go through. Try again, or ', link, '. Your text is still here.');
    } finally {
      button.disabled = false;
      button.textContent = 'Send message';
    }
  });
})();
