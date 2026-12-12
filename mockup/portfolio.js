'use strict';

const menu = document.querySelector('#menu');
const nav = document.querySelector('#navigation');
const links = [...nav.querySelectorAll('a')];

function toggleMenu(open) {
  nav.classList.toggle('open', open);
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
  menu.firstElementChild.className = open ? 'bi bi-x-lg' : 'bi bi-list';
}

menu.addEventListener('click', event => {
  const open = !nav.classList.contains('open');
  toggleMenu(open);
  if (open && event.detail === 0) links[0].focus();
});
document.addEventListener('click', event => {
  if (!menu.contains(event.target)) toggleMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    toggleMenu(false);
    menu.focus();
  }
});
document.querySelector('header').addEventListener('focusout', event => {
  if (!event.currentTarget.contains(event.relatedTarget)) toggleMenu(false);
});
matchMedia('(max-width: 740px)').addEventListener('change', () => toggleMenu(false));

const targets = links.map(link => document.querySelector(link.hash));
function highlight() {
  const offset = document.querySelector('header').offsetHeight + 90;
  const current = targets.filter(section => section.getBoundingClientRect().top <= offset).at(-1);
  for (const link of links) {
    if (link.hash === '#' + current?.id) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', highlight, { passive: true });
highlight();

const clock = document.querySelector('#clock');
const eastAfrica = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Africa/Kampala', hour: '2-digit', minute: '2-digit', hour12: false,
});
function showTime() {
  const now = new Date();
  clock.dateTime = now.toISOString();
  clock.textContent = eastAfrica.format(now) + ' EAT';
  document.querySelector('#year').textContent = now.getFullYear();
}
showTime();
setInterval(showTime, 10000);

const filters = document.querySelectorAll('[data-filter]');
for (const option of filters) {
  option.addEventListener('click', () => {
    for (const other of filters) other.setAttribute('aria-pressed', String(other === option));
    for (const project of document.querySelectorAll('[data-category]')) {
      project.hidden = !['all', project.dataset.category].includes(option.dataset.filter);
    }
  });
}

for (const role of document.querySelectorAll('.roles details')) {
  const entry = document.createElement('div');
  entry.className = 'entry';
  const title = document.createElement('h4');
  title.textContent = role.querySelector('summary span').lastChild.textContent;
  entry.append(role.querySelector('small').cloneNode(true), title);
  for (const p of role.querySelectorAll('p')) entry.append(p.cloneNode(true));
  document.querySelector('#career').append(entry);
}

for (const trigger of document.querySelectorAll('[data-open]')) {
  trigger.addEventListener('click', () => {
    const dialog = document.getElementById(trigger.dataset.open);
    dialog.showModal();
    dialog.scrollTop = 0;
  });
}
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.addEventListener('click', event => {
    if (event.target === dialog) dialog.close();
  });
}
document.querySelector('#print').addEventListener('click', () => window.print());

let statusTimer;
document.querySelector('#copy').addEventListener('click', async () => {
  const message = document.querySelector('#copy-status');
  const email = document.querySelector('.mail a').href.slice('mailto:'.length);
  try {
    await navigator.clipboard.writeText(email);
    message.textContent = 'Email copied';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(document.querySelector('.mail a').firstChild);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);
    message.textContent = 'Email selected';
  }
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => { message.textContent = ''; }, 2800);
});
