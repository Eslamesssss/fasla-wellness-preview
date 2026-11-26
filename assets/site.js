const nav = document.querySelector('.nav');
const compact = matchMedia('(max-width:1120px)');
function syncMenu(event) { nav.open = !event.matches; }
compact.addEventListener('change', syncMenu);
syncMenu(compact);
nav.addEventListener('click', (event) => {
  if (compact.matches && event.target.closest('a')) nav.open = false;
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && compact.matches && nav.open) {
    nav.open = false;
    nav.querySelector('summary').focus();
  }
});

