import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = 'https://kxkcvqisclswzfwanjlu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_WMoevmyArYOmQBQSUnjT0Q_6I9qMIo_';

let supabaseInstance = null;
try {
  supabaseInstance = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
} catch (err) {
  console.error('Failed to initialize Supabase client:', err);
}

export const supabase = supabaseInstance;

export async function getSessionUser() {
  if (!supabase) return null;
  try {
    // getUser() actively validates the token and is more reliable post-login
    const { data: { user }, error: userError } = await supabase.auth.getUser();
    if (!userError && user) {
      return user;
    }

    // Fallback to getSession() if getUser() misses
    const { data: { session }, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) return null;
    return session?.user || null;
  } catch (err) {
    console.warn('Network error fetching session:', err);
    return null;
  }
}

export async function getLoggedInUserEmail() {
  const user = await getSessionUser();
  return user?.email || null;
}

export async function updateAccountUI() {
  try {
    const accountBtn = document.getElementById('accountTriggerBtn');
    if (!accountBtn) return;

    const user = await getSessionUser();

    if (user) {
      const email = user.email || '';
      const displayName = user.user_metadata?.full_name || email.split('@')[0] || 'User';
      const initials = displayName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2) || 'U';
      const currentAccent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#e10600';

      accountBtn.className = 'icon-circle-btn active-account';
      accountBtn.style.background = currentAccent;
      accountBtn.style.borderColor = 'rgba(255, 255, 255, 0.35)';
      accountBtn.style.color = '#fff';
      accountBtn.style.fontWeight = '800';
      accountBtn.style.fontSize = '0.75rem';
      accountBtn.innerHTML = initials;
      accountBtn.title = `Signed in as ${email}`;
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
  } catch (err) {
    console.error('Error updating account UI:', err);
  }
}

if (supabase) {
  supabase.auth.onAuthStateChange(() => {
    updateAccountUI();
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', updateAccountUI);
} else {
  updateAccountUI();
}
