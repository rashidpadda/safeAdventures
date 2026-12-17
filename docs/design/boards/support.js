document.addEventListener('DOMContentLoaded', () => {
  const x = document.querySelector('x-dc');
  if (!x) return;
  const h = x.querySelector('helmet');
  if (h) {
    [...h.children].forEach((c) => document.head.appendChild(c));
    h.remove();
  }
  while (x.firstChild) x.parentNode.insertBefore(x.firstChild, x);
  x.remove();
});
