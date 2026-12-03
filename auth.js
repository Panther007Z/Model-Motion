import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = 'https://kxkcvqisclswzfwanjlu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_WMoevmyArYOmQBQSUnjT0Q_6I9qMIo_';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export async function getSessionUser() {
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) {
      console.error('Error fetching session:', error.message);
      return null;
    }
    return session?.user || null;
  } catch (err) {
    console.error('Network or client error fetching session:', err);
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
  return user.user_metadata?.full_name || user.user_metadata?.name || null;
}

export async function updateAccountUI() {
  const accountBtn = document.getElementById('accountTriggerBtn');
  if (!accountBtn) return;

  const user = await getSessionUser();

  if (user) {
    const displayName = user.user_metadata?.full_name || user.user_metadata?.name || user.email.split('@')[0];
    const initials = displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    
    // Grab current global theme accent dynamically
    const currentAccent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#e10600';

    accountBtn.className = 'icon-circle-btn active-account';
    accountBtn.style.background = currentAccent;
    accountBtn.style.borderColor = 'rgba(255, 255, 255, 0.35)';
    accountBtn.style.color = '#fff';
    accountBtn.style.fontWeight = '800';
    accountBtn.style.fontSize = '0.75rem';
    accountBtn.innerHTML = initials;
    accountBtn.title = `Signed in as ${user.email}`;
  } else {
    accountBtn.className = 'icon-circle-btn';
    accountBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
        <circle cx="12" cy="7" r="4"/>
      </svg>`;
    accountBtn.style.background = 'rgba(255, 255, 255, 0.04)';
    accountBtn.style.borderColor = 'rgba(255, 255, 255, 0.14)';
    accountBtn.style.color = 'var(--text-main)';
    accountBtn.title = 'Account / Sign In';
  }
}

// Listen to Auth state changes
supabase.auth.onAuthStateChange((_event, _session) => {
  updateAccountUI();
});

// Run immediately if DOM is ready, otherwise wait for event
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    updateAccountUI();
  });
} else {
  updateAccountUI();
}

// Expose globally for convenience
window.mmAuth = {
  supabase,
  getSessionUser,
  getLoggedInUserEmail,
  getLoggedInUserName,
  updateAccountUI
};
