import { Consent } from './consent.js';

const banner = document.querySelector('[data-consent-banner]');
const opener = document.querySelector('[data-consent-open]');
const find = (name) => banner.querySelector(`[data-consent-${name}]`);
const heading = banner.querySelector('h2');
const buttons = [...banner.querySelectorAll('[data-consent-choice]')];
let reopened = false;

const consent = new Consent({
  hostname: location.hostname,
  // Reading localStorage itself throws when the browser blocks storage.
  storage: {
    getItem: (key) => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
  },
  reload: () => location.reload(),
  load(url, token) {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = url;
    script.setAttribute('data-cf-beacon', JSON.stringify({ token }));
    document.body.append(script);
  },
});

function show(again) {
  reopened = again;
  heading.textContent = consent.choice ? heading.dataset.again : heading.dataset.first;
  find('now').hidden = !again;
  find('hint').hidden = again;
  find('answer').textContent =
    buttons.find((button) => button.dataset.consentChoice === consent.choice)?.textContent ?? 'none yet';
  for (const button of buttons) {
    if (consent.choice) button.setAttribute('aria-pressed', button.dataset.consentChoice === consent.choice);
  }
  banner.hidden = false;
  // Only when the visitor asked for it: the first visit must not take the focus.
  if (again) heading.focus();
}

function hide() {
  banner.hidden = true;
  if (reopened) opener.focus();
  reopened = false;
}

function place() {
  document.getElementById('the-top').after(banner);
  const privacy = document.querySelector('#site-footer li a[href$="/privacy/"]')?.closest('li');
  if (privacy) {
    const item = document.createElement('li');
    item.className = privacy.className;
    item.append(opener);
    privacy.after(item);
  }
  opener.hidden = false;
  // The banner's real height keeps the end of the page clear of it (custom.css).
  new ResizeObserver(() => {
    document.documentElement.style.setProperty('--cc-consent-height', `${banner.offsetHeight}px`);
  }).observe(banner);
}

// Not on previews or localhost.
if (consent.available) {
  place();
  opener.addEventListener('click', () => show(true));
  find('close').addEventListener('click', hide);
  banner.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && reopened) hide();
  });
  for (const button of buttons) {
    button.addEventListener('click', () => {
      hide();
      if (button.dataset.consentChoice === 'allowed') consent.allow();
      else consent.refuse();
    });
  }
  if (consent.start()) show(false);
}
