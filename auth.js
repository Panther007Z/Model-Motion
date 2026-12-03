import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js/+esm';

const SUPABASE_URL = 'https://kxkcvqisclswzfwanjlu.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_WMoevmyArYOmQBQSUnjT0Q_6I9qMIo_';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

/**
 * Returns the currently signed-in Supabase user object, or null if unauthenticated.
 */
export async function getSessionUser() {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) {
    console.error('Error fetching session:', error.message);
    return null;
  }
  return session?.user || null;
}

/**
 * Convenience helper to get the user's email if logged in, or null.
 */
export async function getLoggedInUserEmail() {
  const user = await getSessionUser();
  return user?.email || null;
}

/**
 * Updates the top-right account icon in the header across all pages
 * to show user initials when signed in, or the default user icon when signed out.
 */
export async function updateAccountUI() {
  const user = await getSessionUser();
  const accountBtn = document.getElementById('accountTriggerBtn');
  if (!accountBtn) return;

  if (user) {
    const displayName = user.user_metadata?.full_name || user.email.split('@')[0];
    const initials = displayName.slice(0, 2).toUpperCase();
    accountBtn.innerHTML = `<span style="font-size:0.78rem; font-weight:800; color:#fff;">${initials}</span>`;
    accountBtn.style.background = '#e10600';
    accountBtn.style.borderColor = '#e10600';
    accountBtn.title = `Account Settings (${displayName})`;
  } else {
    accountBtn.innerHTML = `
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
        <circle cx="12" cy="7" r="4"/>
      </svg>`;
    accountBtn.style.background = 'rgba(255, 255, 255, 0.04)';
    accountBtn.style.borderColor = 'rgba(255, 255, 255, 0.14)';
    accountBtn.title = 'Account Settings / Sign In';
  }
}

// Listen for auth state changes (sign in / sign out) across tabs and pages
supabase.auth.onAuthStateChange((event, session) => {
  updateAccountUI();
});

// Initialize header UI as soon as the page loads
document.addEventListener('DOMContentLoaded', () => {
  updateAccountUI();
});

// Expose helpers on window for any inline scripts if needed
window.mmAuth = {
  supabase,
  getSessionUser,
  getLoggedInUserEmail,
  updateAccountUI
};
