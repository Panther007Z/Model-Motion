// auth.js — Client-side Account & Saved Models System for ModelMotion
(function () {
  const STORAGE_USERS = 'mm_users_v1';
  const STORAGE_SESSION = 'mm_session_v1';

  function getUsers() {
    try { return JSON.parse(localStorage.getItem(STORAGE_USERS)) || {}; }
    catch { return {}; }
  }

  function saveUsers(users) {
    localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
  }

  function getCurrentUser() {
    try {
      const email = localStorage.getItem(STORAGE_SESSION);
      if (!email) return null;
      const users = getUsers();
      return users[email] || null;
    } catch { return null; }
  }

  function setSession(email) {
    if (email) localStorage.setItem(STORAGE_SESSION, email);
    else localStorage.removeItem(STORAGE_SESSION);
    updateAccountUI();
  }

  function injectAuthModal() {
    if (document.getElementById('mmAuthModal')) return;

    const modalHTML = `
      <style>
        .mm-modal-backdrop {
          position: fixed; inset: 0; z-index: 999;
          background: rgba(4, 5, 8, 0.78); backdrop-filter: blur(10px);
          display: none; align-items: center; justify-content: center; padding: 20px;
        }
        .mm-modal-backdrop.open { display: flex; }
        .mm-modal {
          width: 100%; max-width: 410px;
          background: #101218; border: 1px solid rgba(255,255,255,0.1);
          border-radius: 18px; padding: 28px; color: #f4f5f7;
          box-shadow: 0 24px 60px rgba(0,0,0,0.75);
          position: relative; font-family: 'Plus Jakarta Sans', -apple-system, sans-serif;
        }
        .mm-close {
          position: absolute; top: 18px; right: 18px;
          background: rgba(255,255,255,0.06); border: none; color: #9ca3af;
          width: 30px; height: 30px; border-radius: 50%; cursor: pointer;
          font-size: 16px; display: grid; place-items: center;
        }
        .mm-close:hover { color: #fff; background: rgba(255,255,255,0.12); }
        .mm-tabs {
          display: flex; gap: 8px; background: rgba(255,255,255,0.04);
          padding: 4px; border-radius: 10px; margin-bottom: 22px;
        }
        .mm-tab {
          flex: 1; padding: 8px; border: none; border-radius: 7px;
          background: transparent; color: #9ca3af; font-weight: 600;
          font-size: 0.85rem; cursor: pointer; transition: all 0.2s;
        }
        .mm-tab.active { background: #1c202b; color: #fff; }
        .mm-field { margin-bottom: 14px; }
        .mm-field label { display: block; font-size: 0.78rem; color: #9ca3af; margin-bottom: 6px; }
        .mm-field input {
          width: 100%; padding: 10px 13px; border-radius: 9px;
          background: #08090d; border: 1px solid rgba(255,255,255,0.1);
          color: #fff; font-size: 0.9rem; outline: none;
        }
        .mm-field input:focus { border-color: #e10600; }
        .mm-submit {
          width: 100%; padding: 11px; border: none; border-radius: 99px;
          background: #e10600; color: #fff; font-weight: 600; font-size: 0.92rem;
          cursor: pointer; margin-top: 6px; transition: background 0.2s;
        }
        .mm-submit:hover { background: #ff1e17; }
        .mm-error { color: #ff4d4d; font-size: 0.8rem; margin-bottom: 10px; min-height: 18px; }
        .mm-profile-header { display: flex; align-items: center; gap: 14px; margin-bottom: 20px; }
        .mm-avatar-lg {
          width: 48px; height: 48px; border-radius: 50%; background: #e10600;
          display: grid; place-items: center; font-weight: 800; font-size: 1.1rem;
        }
        .mm-saved-list {
          background: #08090d; border: 1px solid rgba(255,255,255,0.07);
          border-radius: 10px; padding: 12px; margin-bottom: 18px; font-size: 0.84rem;
        }
        .mm-btn-outline {
          width: 100%; padding: 10px; border-radius: 99px;
          background: transparent; border: 1px solid rgba(255,255,255,0.18);
          color: #f4f5f7; font-weight: 600; cursor: pointer;
        }
        .mm-btn-outline:hover { border-color: #e10600; color: #fff; }
      </style>

      <div class="mm-modal-backdrop" id="mmAuthModal" role="dialog" aria-modal="true">
        <div class="mm-modal">
          <button class="mm-close" id="mmCloseModal" aria-label="Close">&times;</button>

          <!-- Signed Out View -->
          <div id="mmLoggedOutView">
            <div style="margin-bottom: 16px;">
              <div style="font-size:0.72rem; letter-spacing:0.2em; color:#e10600; font-weight:700;">MODELMOTION ID</div>
              <h3 style="font-size:1.25rem; margin-top:4px;" id="mmModalTitle">Sign in to your account</h3>
            </div>

            <div class="mm-tabs">
              <button class="mm-tab active" data-mode="login">Sign In</button>
              <button class="mm-tab" data-mode="register">Create Account</button>
            </div>

            <form id="mmAuthForm">
              <div class="mm-field" id="mmNameGroup" style="display:none;">
                <label>Display Name</label>
                <input type="text" id="mmNameInput" placeholder="e.g. Ayrton S." />
              </div>
              <div class="mm-field">
                <label>Email Address</label>
                <input type="email" id="mmEmailInput" required placeholder="you@example.com" />
              </div>
              <div class="mm-field">
                <label>Password</label>
                <input type="password" id="mmPassInput" required minlength="4" placeholder="••••••••" />
              </div>
              <div class="mm-error" id="mmAuthError"></div>
              <button type="submit" class="mm-submit" id="mmSubmitBtn">Sign In</button>
            </form>
          </div>

          <!-- Signed In View -->
          <div id="mmLoggedInView" style="display:none;">
            <div class="mm-profile-header">
              <div class="mm-avatar-lg" id="mmProfileInitials">MM</div>
              <div>
                <h3 style="font-size:1.1rem;" id="mmProfileName">User</h3>
                <p style="font-size:0.82rem; color:#9ca3af;" id="mmProfileEmail">user@example.com</p>
              </div>
            </div>
            <div class="mm-saved-list">
              <div style="color:#9ca3af; font-size:0.75rem; text-transform:uppercase; letter-spacing:0.08em; margin-bottom:6px;">Workspace Status</div>
              <div>Active Model: <strong>McLaren MP4/4 (R7)</strong></div>
              <div style="color:#9ca3af; margin-top:4px;">Saved Measurements &amp; Views synced locally.</div>
            </div>
            <button type="button" class="mm-btn-outline" id="mmLogoutBtn">Sign Out</button>
          </div>
        </div>
      </div>
    `;

    document.body.insertAdjacentHTML('beforeend', modalHTML);

    const backdrop = document.getElementById('mmAuthModal');
    const closeBtn = document.getElementById('mmCloseModal');
    const tabs = backdrop.querySelectorAll('.mm-tab');
    const form = document.getElementById('mmAuthForm');
    const nameGroup = document.getElementById('mmNameGroup');
    const title = document.getElementById('mmModalTitle');
    const submitBtn = document.getElementById('mmSubmitBtn');
    const errorBox = document.getElementById('mmAuthError');
    let mode = 'login';

    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        mode = tab.dataset.mode;
        errorBox.textContent = '';
        if (mode === 'register') {
          nameGroup.style.display = 'block';
          title.textContent = 'Create your account';
          submitBtn.textContent = 'Create Account';
        } else {
          nameGroup.style.display = 'none';
          title.textContent = 'Sign in to your account';
          submitBtn.textContent = 'Sign In';
        }
      });
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      errorBox.textContent = '';
      const email = document.getElementById('mmEmailInput').value.trim().toLowerCase();
      const password = document.getElementById('mmPassInput').value;
      const name = document.getElementById('mmNameInput').value.trim();
      const users = getUsers();

      if (mode === 'register') {
        if (users[email]) {
          errorBox.textContent = 'An account with this email already exists.';
          return;
        }
        users[email] = {
          name: name || email.split('@')[0],
          email,
          password
        };
        saveUsers(users);
        setSession(email);
        backdrop.classList.remove('open');
      } else {
        const user = users[email];
        if (!user || user.password !== password) {
          errorBox.textContent = 'Invalid email or password.';
          return;
        }
        setSession(email);
        backdrop.classList.remove('open');
      }
    });

    document.getElementById('mmLogoutBtn').addEventListener('click', () => {
      setSession(null);
      backdrop.classList.remove('open');
    });

    closeBtn.addEventListener('click', () => backdrop.classList.remove('open'));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.classList.remove('open');
    });
  }

  function updateAccountUI() {
    const user = getCurrentUser();
    const accountBtn = document.getElementById('accountTriggerBtn');
    const loggedOutView = document.getElementById('mmLoggedOutView');
    const loggedInView = document.getElementById('mmLoggedInView');

    if (accountBtn) {
      if (user) {
        const initials = user.name.slice(0, 2).toUpperCase();
        accountBtn.innerHTML = `<span style="font-size:0.75rem; font-weight:800; color:#fff;">${initials}</span>`;
        accountBtn.style.background = '#e10600';
        accountBtn.style.borderColor = '#e10600';
        accountBtn.title = `Signed in as ${user.name}`;
      } else {
        accountBtn.innerHTML = `
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
            <circle cx="12" cy="7" r="4"/>
          </svg>`;
        accountBtn.style.background = 'rgba(255,255,255,0.04)';
        accountBtn.style.borderColor = 'rgba(255,255,255,0.14)';
        accountBtn.title = 'Account / Sign In';
      }
    }

    if (loggedOutView && loggedInView) {
      if (user) {
        loggedOutView.style.display = 'none';
        loggedInView.style.display = 'block';
        document.getElementById('mmProfileName').textContent = user.name;
        document.getElementById('mmProfileEmail').textContent = user.email;
        document.getElementById('mmProfileInitials').textContent = user.name.slice(0, 2).toUpperCase();
      } else {
        loggedOutView.style.display = 'block';
        loggedInView.style.display = 'none';
      }
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    injectAuthModal();
    updateAccountUI();
    const btn = document.getElementById('accountTriggerBtn');
    if (btn) {
      btn.addEventListener('click', () => {
        updateAccountUI();
        document.getElementById('mmAuthModal').classList.add('open');
      });
    }
  });
})();
