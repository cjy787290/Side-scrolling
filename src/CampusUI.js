import { CAMPUS_LOCATIONS, isLocationOpen, navigateCampus } from './campus.js';

const lock = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>';

export function createCampusUI({ parent, assetUrl, onEnter, onReturn, onSelect }) {
  const host = document.createElement('div');
  host.className = 'campus-world';
  host.innerHTML = `
    <section id="campus-screen" class="campus-screen" aria-labelledby="campus-title" hidden>
      <h2 id="campus-title" class="campus-heading">星霧學園校區圖</h2>
      <div class="campus-stage" role="group" aria-label="校區地點選擇">
        <div class="campus-map">
          <img class="campus-parchment" src="${assetUrl('campus-parchment.png')}" alt="羊皮紙上繪有新生教室、賢者塔樓、互助公會、調度處與星象運算室，建築由庭園步道相連。" />
          ${CAMPUS_LOCATIONS.map(location => `<button type="button" class="campus-node" data-location="${location.id}" style="left:${location.x}%;top:${location.y}%" aria-pressed="false" tabindex="-1"><span class="campus-region" aria-hidden="true"><span class="campus-region-glow"></span><span class="campus-sparks">${Array.from({ length: 9 }, (_, i) => `<i style="--particle:${i};--angle:${i * 40}deg"></i>`).join('')}</span><span class="campus-lamp"></span><span class="campus-lamp lamp-side"></span></span><span class="campus-node-label">${location.name}</span><span class="campus-node-state">${isLocationOpen(location.id) ? '<i></i>開放中' : `${lock}暫未開放`}</span></button>`).join('')}
        </div>
      </div>
      <aside class="campus-selection" aria-labelledby="campus-selected-name"><div class="campus-selection-copy"><span id="campus-selected-state"></span><h3 id="campus-selected-name"></h3><p id="campus-selected-description"></p><p id="campus-feedback" role="status" hidden></p></div><div class="campus-selection-actions"><button id="campus-enter" class="primary-button">前往魔法師調度處 <kbd>Q</kbd></button></div></aside>
      <p class="campus-controls">方向鍵選擇 · Q／Enter 前往 · W 手冊</p>
    </section>
    <section id="dispatch-screen" class="dispatch-screen" aria-labelledby="dispatch-title" hidden>
      <h2 id="dispatch-title" class="campus-heading">魔法師調度處</h2>
      <div class="dispatch-footer"><button id="return-campus">返回校區地圖 <kbd>Esc</kbd></button></div>
    </section>`;
  parent.append(host);
  const returnControl = host.querySelector('.dispatch-footer');
  const returnButton = returnControl.querySelector('#return-campus');
  // Share the HUD's flex row with the player card, including all breakpoints.
  parent.querySelector('.player-tools').prepend(returnControl);
  let selectedId = 'dispatch';
  const screen = host.querySelector('#campus-screen');
  const stage = host.querySelector('.campus-stage');
  const popup = host.querySelector('.campus-selection');
  const positionPopup = () => {
    if (screen.hidden) return;
    const button = host.querySelector(`[data-location="${selectedId}"]`);
    const bounds = screen.getBoundingClientRect();
    const area = stage.getBoundingClientRect();
    const target = button.getBoundingClientRect();
    const width = popup.offsetWidth;
    const height = popup.offsetHeight;
    const anchorY = target.top + target.height * .56;
    const roomRight = area.right - target.right;
    const roomLeft = target.left - area.left;
    let side = roomRight >= width + 12 || roomRight >= roomLeft ? 'right' : 'left';
    let preferredX = side === 'right' ? target.right + 12 : target.left - width - 12;
    let preferredY = anchorY - height / 2;
    if (Math.max(roomLeft, roomRight) < width + 12) {
      side = area.bottom - target.bottom >= height + 12 ? 'bottom' : 'top';
      preferredX = target.left + target.width / 2 - width / 2;
      preferredY = side === 'bottom' ? target.bottom + 12 : target.top - height - 12;
    }
    const left = Math.max(area.left + 8, Math.min(preferredX, area.right - width - 8));
    const top = Math.max(area.top + 8, Math.min(preferredY, area.bottom - height - 8));
    popup.dataset.side = side;
    popup.style.left = `${left - bounds.left}px`;
    popup.style.top = `${top - bounds.top}px`;
    popup.style.setProperty('--pointer-y', `${Math.max(18, Math.min(anchorY - top, height - 18))}px`);
    popup.style.setProperty('--pointer-x', `${Math.max(18, Math.min(target.left + target.width / 2 - left, width - 18))}px`);
  };
  const select = (id, focus = false) => {
    const location = CAMPUS_LOCATIONS.find(item => item.id === id);
    if (!location) return;
    selectedId = id;
    for (const button of host.querySelectorAll('[data-location]')) {
      const active = button.dataset.location === id;
      button.classList.toggle('selected', active);
      button.setAttribute('aria-pressed', String(active));
      button.tabIndex = active ? 0 : -1;
      if (active && focus) {
        button.focus({ preventScroll: true });
        // Keep the selected drawing visible when the parchment is wider than a phone.
        button.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      }
    }
    const open = isLocationOpen(id);
    host.querySelector('#campus-selected-state').textContent = open ? '已開放的目的地' : '尚未開放的目的地';
    host.querySelector('#campus-selected-name').textContent = location.name;
    host.querySelector('#campus-selected-description').textContent = location.description;
    const enter = host.querySelector('#campus-enter');
    enter.disabled = !open;
    enter.innerHTML = open ? `${id === 'freshman' ? '返回' : '前往'}${location.name} <kbd>Q</kbd>` : '暫未開放';
    host.querySelector('#campus-feedback').hidden = true;
    positionPopup();
  };
  const activate = () => {
    if (isLocationOpen(selectedId)) onEnter(selectedId);
    else {
      const feedback = host.querySelector('#campus-feedback');
      feedback.textContent = '此地點尚未開放，請選擇新生教室或魔法師調度處。';
      feedback.hidden = false;
      positionPopup();
    }
  };
  for (const button of host.querySelectorAll('[data-location]')) {
    button.addEventListener('click', () => { select(button.dataset.location); onSelect(); });
    button.addEventListener('focus', () => { if (selectedId !== button.dataset.location) select(button.dataset.location); });
  }
  host.querySelector('#campus-enter').addEventListener('click', activate);
  returnButton.addEventListener('click', onReturn);
  stage.addEventListener('scroll', positionPopup, { passive: true });
  const resizeObserver = new ResizeObserver(positionPopup);
  resizeObserver.observe(stage);
  select(selectedId);
  return {
    get selectedId() { return selectedId; },
    select,
    activate,
    destroy() { resizeObserver.disconnect(); stage.removeEventListener('scroll', positionPopup); },
    navigate(direction) { select(navigateCampus(selectedId, direction), true); onSelect(); },
    show(view, focus = true) {
      host.querySelector('#campus-screen').hidden = view !== 'campus';
      host.querySelector('#dispatch-screen').hidden = view !== 'dispatch';
      if (view === 'campus') select(selectedId, focus);
      if (view === 'dispatch' && focus) returnButton.focus({ preventScroll: true });
    },
  };
}
