// Roles behind the avatar: one size fits the longest role, then each is typed, held and deleted.
// The letters still to come keep their space, unseen, so the word stays centred while it is typed.

const TYPE_MS = 78;
const DELETE_MS = 38;
const HOLD_MS = 1900;
const BETWEEN_MS = 380;
const START_MS = 2200;

export function initHeroRoles({ data, reduceMotion }) {
  const roles = data.roles;
  const ghost = document.getElementById('ghost');
  const line = ghost.firstElementChild;
  const typed = line.querySelector('.ty');
  const rest = line.querySelector('.rest');
  let roleIndex = 0;
  let visible = roles[0].length;

  const setRole = (text, count) => {
    typed.textContent = text.slice(0, count);
    rest.textContent = text.slice(count);
  };

  // Width of the longest role at the current font size.
  function widestRole() {
    let widest = 0;
    for (const role of roles) {
      setRole(role, role.length);
      widest = Math.max(widest, line.getBoundingClientRect().width);
    }
    setRole(roles[roleIndex], visible);
    return widest;
  }

  function fit() {
    const room = ghost.clientWidth * 0.93;
    if (!room) return;
    line.style.fontSize = '100px';
    let widest = widestRole();
    if (!widest) return;
    let size = Math.min(300, (100 * room) / widest);
    line.style.fontSize = `${size.toFixed(1)}px`;
    // Text does not always scale in exact proportion (font swaps, rounding), so measure again and shrink if needed.
    widest = widestRole();
    if (widest > room) line.style.fontSize = `${((size * room) / widest).toFixed(1)}px`;
  }

  fit();
  window.addEventListener('resize', fit);
  window.addEventListener('load', fit);
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(ghost);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

  if (reduceMotion || roles.length < 2) return;

  let deleting = true;
  const step = () => {
    if (document.hidden) return setTimeout(step, 600);
    const word = roles[roleIndex];
    let wait;
    ghost.classList.add('typing'); // the caret stays solid while keys are going
    if (deleting) {
      visible -= 1;
      setRole(word, visible);
      wait = DELETE_MS;
      if (visible === 0) {
        deleting = false;
        roleIndex = (roleIndex + 1) % roles.length;
        setRole(roles[roleIndex], 0);
        wait = BETWEEN_MS;
      }
    } else {
      visible += 1;
      setRole(word, visible);
      wait = TYPE_MS;
      if (visible === word.length) {
        deleting = true;
        wait = HOLD_MS;
        ghost.classList.remove('typing');
      }
    }
    return setTimeout(step, wait);
  };
  setTimeout(step, START_MS);
}
