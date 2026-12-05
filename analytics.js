import { supabase, SUPABASE_URL, SUPABASE_ANON_KEY } from './auth.js';

const CONSENT_KEY = 'mm_analytics_consent';
const VISITOR_KEY = 'mm_analytics_visitor';
const SESSION_KEY = 'mm_analytics_session';
const REGISTERED_KEY = 'mm_analytics_registered';

const pageName = (() => {
  const path = window.location.pathname.toLowerCase();
  if (path.endsWith('/viewer.html') || path.endsWith('viewer.html')) return 'viewer';
  if (path.endsWith('/library.html') || path.endsWith('library.html')) return 'library';
  if (path.endsWith('/account.html') || path.endsWith('account.html')) return 'account';
  if (path.endsWith('/admin.html') || path.endsWith('admin.html')) return 'admin';
  return 'explore';
})();

let consent = localStorage.getItem(CONSENT_KEY);
let visitorId = null;
let sessionId = null;
let isRegistered = localStorage.getItem(REGISTERED_KEY) === 'true';
let activeViewer = null;
let viewerExitRecorded = false;

function makeId() {
  if (crypto?.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, char => {
    const random = Math.random() * 16 | 0;
    return (char === 'x' ? random : (random & 3 | 8)).toString(16);
  });
}

function getIdentity() {
  try {
    visitorId = localStorage.getItem(VISITOR_KEY) || makeId();
    sessionId = sessionStorage.getItem(SESSION_KEY) || makeId();
    localStorage.setItem(VISITOR_KEY, visitorId);
    sessionStorage.setItem(SESSION_KEY, sessionId);
  } catch (error) {
    console.warn('ModelMotion analytics storage is unavailable.', error);
    visitorId = makeId();
    sessionId = makeId();
  }
}

function sendEvent(eventName, details = {}, keepalive = false) {
  if (consent !== 'accepted' || !visitorId || !sessionId) return;

  const payload = {
    event_name: eventName,
    visitor_id: visitorId,
    session_id: sessionId,
    page: details.page || pageName,
    model_id: details.modelId || null,
    feature: details.feature || null,
    duration_seconds: Number.isFinite(details.durationSeconds)
      ? Math.max(0, Math.min(86400, Math.round(details.durationSeconds)))
      : null,
    is_registered: isRegistered
  };

  fetch(`${SUPABASE_URL}/rest/v1/mm_analytics_events`, {
    method: 'POST',
    keepalive,
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
      Prefer: 'return=minimal'
    },
    body: JSON.stringify(payload)
  }).catch(error => {
    console.debug('ModelMotion analytics event was not recorded.', error);
  });
}

function startTracking() {
  if (consent !== 'accepted') return;
  getIdentity();

  try {
    if (sessionStorage.getItem('mm_analytics_session_started') !== sessionId) {
      sendEvent('session_start');
      sessionStorage.setItem('mm_analytics_session_started', sessionId);
    }
  } catch (_) {
    sendEvent('session_start');
  }

  sendEvent('page_view');

  supabase.auth.getSession().then(({ data }) => {
    if (data?.session?.user) {
      isRegistered = true;
      localStorage.setItem(REGISTERED_KEY, 'true');
    }
  }).catch(() => {});
}

function finishViewer(keepalive = false) {
  if (!activeViewer || viewerExitRecorded) return;
  viewerExitRecorded = true;
  const durationSeconds = (Date.now() - activeViewer.startedAt) / 1000;
  sendEvent('viewer_exit', {
    page: 'viewer',
    modelId: activeViewer.modelId,
    durationSeconds
  }, keepalive);
  activeViewer = null;
}

function startViewer(modelId) {
  if (consent !== 'accepted') return;
  finishViewer();
  activeViewer = { modelId: modelId || 'unknown-model', startedAt: Date.now() };
  viewerExitRecorded = false;
  sendEvent('viewer_open', { page: 'viewer', modelId: activeViewer.modelId });
}

function trackFeature(feature) {
  if (!feature || consent !== 'accepted') return;
  sendEvent('viewer_feature', { page: 'viewer', feature });
}

function createConsentUI() {
  if (document.getElementById('mmAnalyticsConsent')) return;

  const style = document.createElement('style');
  style.textContent = `
    #mmAnalyticsConsent{position:fixed;left:20px;bottom:20px;z-index:99999;width:min(520px,calc(100vw - 32px));padding:17px 18px;background:#101218;border:1px solid rgba(255,255,255,.14);border-radius:13px;box-shadow:0 18px 55px rgba(0,0,0,.55);color:#f4f5f7;font:13px/1.55 'Plus Jakarta Sans',Arial,sans-serif}
    #mmAnalyticsConsent[hidden]{display:none}
    #mmAnalyticsConsent strong{display:block;font-size:14px;margin-bottom:5px}
    #mmAnalyticsConsent p{color:#a7adba;margin:0 0 13px}
    #mmAnalyticsConsent .mm-consent-actions{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
    #mmAnalyticsConsent button{border-radius:7px;padding:8px 12px;font:700 11px 'Plus Jakarta Sans',Arial,sans-serif;cursor:pointer}
    #mmAnalyticsAccept{background:#e10600;border:1px solid #e10600;color:white}
    #mmAnalyticsDecline,#mmAnalyticsClose{background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.13);color:#d8dce4}
    #mmAnalyticsPrivacy{position:fixed;left:14px;bottom:12px;z-index:9998;padding:5px 8px;border:1px solid rgba(255,255,255,.1);border-radius:5px;background:rgba(10,11,15,.72);color:#9299a7;font:10px 'Plus Jakarta Sans',Arial,sans-serif;cursor:pointer;opacity:.72}
    #mmAnalyticsPrivacy:hover{opacity:1;color:#f4f5f7}
    @media(max-width:600px){#mmAnalyticsConsent{left:10px;bottom:10px;width:calc(100vw - 20px)}#mmAnalyticsPrivacy{left:10px;bottom:8px}}
  `;
  document.head.appendChild(style);

  const panel = document.createElement('section');
  panel.id = 'mmAnalyticsConsent';
  panel.hidden = true;
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-label', 'Analytics preferences');
  panel.innerHTML = `
    <strong>Help improve ModelMotion</strong>
    <p>Allow anonymous usage analytics? We record page visits, viewer opens, model views, feature use and approximate viewer time. ModelMotion does not add your name, email address or IP address to these analytics events. Analytics are optional.</p>
    <div class="mm-consent-actions">
      <button type="button" id="mmAnalyticsAccept">Allow analytics</button>
      <button type="button" id="mmAnalyticsDecline">Decline</button>
      <button type="button" id="mmAnalyticsClose">Close</button>
    </div>
  `;
  document.body.appendChild(panel);

  const privacy = document.createElement('button');
  privacy.type = 'button';
  privacy.id = 'mmAnalyticsPrivacy';
  privacy.textContent = 'Privacy choices';
  privacy.addEventListener('click', () => { panel.hidden = false; });
  document.body.appendChild(privacy);

  panel.querySelector('#mmAnalyticsAccept').addEventListener('click', () => {
    consent = 'accepted';
    localStorage.setItem(CONSENT_KEY, consent);
    panel.hidden = true;
    startTracking();
    if (pageName === 'viewer' && window.__mmPendingViewerModel) {
      startViewer(window.__mmPendingViewerModel);
    }
  });

  panel.querySelector('#mmAnalyticsDecline').addEventListener('click', () => {
    consent = 'declined';
    localStorage.setItem(CONSENT_KEY, consent);
    panel.hidden = true;
    localStorage.removeItem(VISITOR_KEY);
    localStorage.removeItem(REGISTERED_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem('mm_analytics_session_started');
    visitorId = null;
    sessionId = null;
    activeViewer = null;
  });

  panel.querySelector('#mmAnalyticsClose').addEventListener('click', () => {
    panel.hidden = true;
  });

  if (!consent) panel.hidden = false;
  return panel;
}

const consentPanel = createConsentUI();

if (consent === 'accepted') {
  startTracking();
  if (pageName === 'viewer' && window.__mmPendingViewerModel) {
    startViewer(window.__mmPendingViewerModel);
  }
} else if (consent === 'declined') {
  consentPanel.hidden = true;
}

supabase.auth.onAuthStateChange((event, session) => {
  if (session?.user && consent === 'accepted') {
    isRegistered = true;
    localStorage.setItem(REGISTERED_KEY, 'true');
  }
});

window.addEventListener('mm:signup-completed', () => {
  if (consent !== 'accepted') return;
  isRegistered = true;
  localStorage.setItem(REGISTERED_KEY, 'true');
  sendEvent('signup_completed');
});

window.addEventListener('mm:viewer-loaded', event => {
  const modelId = event.detail?.modelId || 'unknown-model';
  window.__mmPendingViewerModel = modelId;
  if (consent === 'accepted') startViewer(modelId);
});

const featureById = {
  isolate: 'isolate',
  showAll: 'show_all',
  return: 'return',
  reassemble: 'reassemble',
  measureBtn: 'measurement',
  fullscreenBtn: 'fullscreen',
  partLock: 'part_lock',
  partSnap: 'part_snap',
  favoriteModelBtn: 'favorite',
  mobileControlsBtn: 'mobile_controls',
  mobileInspectorBtn: 'mobile_inspector',
  camFront: 'camera_front',
  camSide: 'camera_side',
  camTop: 'camera_top',
  camIso: 'camera_isometric',
  saveLayout: 'save_layout',
  loadLayout: 'load_layout',
  export: 'export_model'
};

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;

  let feature = featureById[button.id] || null;
  if (button.dataset.display) feature = `display_${button.dataset.display}`;
  if (feature) trackFeature(feature);
});

document.addEventListener('change', event => {
  const id = event.target?.id;
  const rangeFeatures = {
    explodeSlider: 'explosion_slider',
    clipX: 'clipping_x',
    clipY: 'clipping_y',
    clipZ: 'clipping_z',
    opacity: 'xray_opacity'
  };
  if (rangeFeatures[id]) trackFeature(rangeFeatures[id]);
  if (id === 'part') trackFeature('component_selection');
  if (id === 'assembly') trackFeature('assembly_filter');
});

window.addEventListener('mm:viewer-feature', event => {
  trackFeature(event.detail?.feature);
});

window.addEventListener('pagehide', () => {
  finishViewer(true);
  sendEvent('session_end', {}, true);
});

window.mmAnalytics = {
  trackFeature,
  openSettings: () => { consentPanel.hidden = false; },
  revoke: () => {
    consent = 'declined';
    localStorage.setItem(CONSENT_KEY, consent);
    localStorage.removeItem(VISITOR_KEY);
    localStorage.removeItem(REGISTERED_KEY);
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem('mm_analytics_session_started');
    visitorId = null;
    sessionId = null;
    activeViewer = null;
    consentPanel.hidden = true;
  }
};
