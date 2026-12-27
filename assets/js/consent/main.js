import { Consent } from './consent.js';

const banner = document.querySelector('[data-consent-banner]');
const reopen = document.querySelector('[data-consent-open]');
const current = banner.querySelector('[data-consent-current]');

// Reading localStorage itself throws when the browser blocks storage.
const storage = {
  getItem: (key) => localStorage.getItem(key),
  setItem: (key, value) => localStorage.setItem(key, value),
};

const consent = new Consent({
  hostname: location.hostname,
  storage,
  reload: () => location.reload(),
  load(url, token) {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = url;
    script.setAttribute('data-cf-beacon', JSON.stringify({ token }));
    document.body.append(script);
  },
});

function show() {
  current.textContent = consent.choice ? current.dataset[consent.choice] : '';
  current.hidden = !consent.choice;
  banner.hidden = false;
}

banner.querySelector('[data-consent-allow]').addEventListener('click', () => {
  banner.hidden = true;
  consent.allow();
});
banner.querySelector('[data-consent-refuse]').addEventListener('click', () => {
  banner.hidden = true;
  consent.refuse();
});

if (consent.available) {
  reopen.hidden = false;
  reopen.addEventListener('click', () => {
    show();
    banner.querySelector('button').focus();
  });
  if (consent.start()) show();
}
