// ========== Common Utilities ==========

// Navigation
function navTo(url) {
  window.location.href = url;
}

// Set active nav link
(function() {
  const path = window.location.pathname;
  document.querySelectorAll('.nav-links a').forEach(a => {
    a.classList.remove('active');
    if (path === '/' && a.dataset.nav === 'templates') a.classList.add('active');
    if (path === '/bills' && a.dataset.nav === 'bill-list') a.classList.add('active');
    if (path === '/designer') {
      const tpl = document.querySelector('[data-nav="templates"]');
      if (tpl) tpl.classList.add('active');
    }
  });
})();

// Toast
function showToast(msg, type) {
  const toast = document.getElementById('toast');
  toast.textContent = msg;
  toast.className = `toast ${type} show`;
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => { toast.classList.remove('show'); }, 2500);
}

// HTML escape
function escHtml(str) {
  if (str == null) return '';
  const div = document.createElement('div');
  div.textContent = String(str);
  return div.innerHTML;
}

// Modal
function closeModal(id) {
  document.getElementById(id).classList.remove('open');
}

// Style section toggle
function toggleStyleSection(el) {
  el.classList.toggle('collapsed');
}

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key === 's') {
    e.preventDefault();
    if (typeof saveTemplate === 'function') saveTemplate();
  }
  if (e.ctrlKey && e.key === 'Enter') {
    e.preventDefault();
    if (typeof generateBill === 'function') generateBill();
  }
});
