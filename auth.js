
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = 'https://kxkcvqisclswzfwanjlu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_WMoevmyArYOmQBQSUnjT0Q_6I9qMIo_';

export const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// ==========================================
// AUTHENTICATION FUNCTIONS
// ==========================================

export async function getSessionUser() {
  try {
    const { data: { session }, error } =
      await supabase.auth.getSession();

    if (error) {
      console.error('Session error:', error);
      return null;
    }

    return session?.user || null;

  } catch (error) {
    console.error('Authentication error:', error);
    return null;
  }
}

export async function getLoggedInUserEmail() {
  const user = await getSessionUser();
  return user?.email || null;
}

export async function getLoggedInUserName() {
  const user = await getSessionUser();

  if (!user) return null;

  return (
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    null
  );
}

// ==========================================
// ACCOUNT BUTTON UI
// ==========================================

export async function updateAccountUI(userOverride = undefined) {
  const accountBtn = document.getElementById('accountTriggerBtn');

  if (!accountBtn) return;

  const user = userOverride === undefined
    ? await getSessionUser()
    : userOverride;

  if (user) {
    const displayName =
      user.user_metadata?.full_name ||
      user.user_metadata?.name ||
      user.email?.split('@')[0] ||
      'User';

    const initials = displayName
      .split(' ')
      .filter(Boolean)
      .map(n => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);

    const accent =
      getComputedStyle(document.documentElement)
        .getPropertyValue('--accent')
        .trim() || '#e10600';

    accountBtn.className = 'icon-circle-btn active-account';
    accountBtn.style.background = accent;
    accountBtn.style.borderColor = 'rgba(255,255,255,0.35)';
    accountBtn.style.color = '#fff';
    accountBtn.style.fontWeight = '800';
    accountBtn.style.fontSize = '0.75rem';
    accountBtn.textContent = initials;
    accountBtn.title = `Signed in as ${user.email}`;

  } else {
    accountBtn.className = 'icon-circle-btn';

    accountBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24"
        fill="none" stroke="currentColor"
        stroke-width="1.8" stroke-linecap="round"
        stroke-linejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
        <circle cx="12" cy="7" r="4"/>
      </svg>
    `;

    accountBtn.style.background = 'rgba(255,255,255,0.04)';
    accountBtn.style.borderColor = 'rgba(255,255,255,0.14)';
    accountBtn.style.color = 'var(--text-main)';
    accountBtn.title = 'Account / Sign In';
  }
}

// ==========================================
// ACCOUNT NAVIGATION
// ==========================================

export async function handleAccountClick() {
  const user = await getSessionUser();

  if (user) {
    window.location.href = 'account.html';
  } else {
    window.location.href = 'account.html';
  }
}

// ==========================================
// AUTHENTICATION STATE LISTENER
// ==========================================

supabase.auth.onAuthStateChange((event, session) => {
  updateAccountUI(session?.user ?? null);

  console.log('ModelMotion auth event:', event);
});

// ==========================================
// INITIALIZATION
// ==========================================

async function initializeAuth() {
  await updateAccountUI();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeAuth);
} else {
  initializeAuth();
}

// ==========================================
// GLOBAL ACCESS
// ==========================================

window.mmAuth = {
  supabase,
  getSessionUser,
  getLoggedInUserEmail,
  getLoggedInUserName,
  updateAccountUI,
  handleAccountClick
};
