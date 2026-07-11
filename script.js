/**
 * Vertex Partner Panel v4.0 (Final Design)
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFunctions, httpsCallable } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-functions.js";

// CONFIG URL
const CONFIG_URL = "https://getappconfig-o5h7dmtija-ew.a.run.app";

let auth, functions;

const dom = {
    loader: document.getElementById('app-loader'),
    loginContainer: document.getElementById('login-container'),
    panelContainer: document.getElementById('partner-panel'),
    emailInput: document.getElementById('email'),
    passInput: document.getElementById('password'),
    loginBtn: document.getElementById('login-btn'),
    logoutBtn: document.getElementById('logout-btn'),
    themeBtn: document.getElementById('theme-toggle-btn'),
    codeBadge: document.getElementById('partner-code-badge'),
    statTotal: document.getElementById('stat-total-tx'),
    statUnique: document.getElementById('stat-unique-users'),
    statLast: document.getElementById('stat-last-date'),
    tableBody: document.getElementById('transactions-body'),
    emptyState: document.getElementById('empty-state')
};

// --- INIT ---
(async function initApp() {
    try {
        let firebaseConfig;
        const cachedConfig = sessionStorage.getItem('firebaseConfig');
        if (cachedConfig) {
            firebaseConfig = JSON.parse(cachedConfig);
        } else {
            const response = await fetch(CONFIG_URL);
            if (!response.ok) throw new Error("Server Config Error");
            firebaseConfig = await response.json();
            sessionStorage.setItem('firebaseConfig', JSON.stringify(firebaseConfig));
        }

        const app = initializeApp(firebaseConfig);
        auth = getAuth(app);
        functions = getFunctions(app, "europe-west1");

        setupAuthListener();
        bindEvents();

    } catch (error) {
        console.error("Init Failed:", error);
        dom.loader.innerHTML = `<p style="color:#f43f5e">System Error: ${error.message}</p>`;
    }
})();

// --- LOGIC ---
// Partner configurations for welcome screens
const PARTNER_CONFIG = {
    'qzgRYMpfThOjtHVZVPjuzuMtsnH2': { // Arcane
        overlayId: 'welcome-overlay-arcane',
        name: 'Arcane'
    },
    'w5wUCTCETpT3ZDe0cD9nB4GvE3d2': { // Ecrin
        overlayId: 'welcome-overlay-ecrin',
        name: 'Ecrin'
    }
};

function setupAuthListener() {
    onAuthStateChanged(auth, async (user) => {
        if (user) {
            document.getElementById('login-container').classList.remove('fade-in-active');
            setTimeout(() => {
                document.getElementById('login-container').style.display = 'none';
            }, 500);

            const partnerConfig = PARTNER_CONFIG[user.uid];
            const welcomeKey = `hasSeenWelcome_${user.uid}`;
            const hasSeenWelcome = sessionStorage.getItem(welcomeKey);

            if (partnerConfig && !hasSeenWelcome) {
                showWelcomeAnimation(partnerConfig.overlayId, () => {
                    showPanelWithEffect();
                    loadPartnerData();
                });
                sessionStorage.setItem(welcomeKey, 'true');
            } else {
                setTimeout(() => {
                    showPanelWithEffect();
                    loadPartnerData();
                }, 500);
            }

        } else {
            switchScreen('login-container', 'partner-panel');
            hideLoader();
        }
    });
}

function switchScreen(showId, hideId) {
    const showEl = document.getElementById(showId);
    const hideEl = document.getElementById(hideId);

    if (hideEl) {
        hideEl.classList.remove('fade-in-active');
        setTimeout(() => {
            hideEl.style.display = 'none';
        }, 500);
    }

    if (showEl) {
        setTimeout(() => {
            showEl.style.display = showId === 'partner-panel' ? 'block' : 'block';
            void showEl.offsetWidth;
            showEl.classList.add('fade-in-active');
        }, 500);
    }
}

function showPanelWithEffect() {
    const panel = dom.panelContainer;
    panel.style.display = 'block';
    panel.classList.add('panel-enter');
    
    // Trigger reflow
    void panel.offsetWidth;
    
    // Start animation
    requestAnimationFrame(() => {
        panel.classList.add('panel-enter-active');
    });
    
    // Cleanup after animation
    setTimeout(() => {
        panel.classList.remove('panel-enter', 'panel-enter-active');
        panel.classList.add('fade-in-active');
    }, 800);
}

function showWelcomeAnimation(overlayId, onDismiss) {
    const overlay = document.getElementById(overlayId);
    if (!overlay) {
        console.warn("Welcome overlay not found:", overlayId);
        if (onDismiss) onDismiss();
        return;
    }

    const dismissBtn = overlay.querySelector('.welcome-dismiss-btn');
    if (!dismissBtn) {
        console.warn("Dismiss button not found in overlay.");
        if (onDismiss) onDismiss();
        return;
    }

    // Show Overlay
    overlay.classList.remove('hidden');

    // Bind Dismiss Button
    // Ensure we don't bind multiple times if called repeatedly (though unlikely here)
    const newBtn = dismissBtn.cloneNode(true);
    dismissBtn.parentNode.replaceChild(newBtn, dismissBtn);

    newBtn.addEventListener('click', () => {
        fadeMusic();
        overlay.style.opacity = '0';
        setTimeout(() => {
            overlay.classList.add('hidden');
            if (onDismiss) onDismiss();
        }, 1000); // Wait for fade out
    });

    // Button appears via CSS delay (3.5s), but we remove 'hidden' class from it
    setTimeout(() => {
        newBtn.classList.remove('hidden');
    }, 100);
}

function fadeMusic() {
    // Placeholder for sound effect fade out
}

async function loadPartnerData() {
    showLoader();
    try {
        const getDashboardData = httpsCallable(functions, 'getPartnerDashboardData');
        const result = await getDashboardData();
        const data = result.data;

        if (!data.isPartner && !data.isAdmin) {
            hideLoader(); // Ensure loader is gone so they see the toast/ui
            // Shake the container (even though it's hidden, we might need to show it first?)
            // Actually, if we are here, the panel might be trying to show. 
            // Let's show a modal or alert instead of just a toast and hard generic logout that resets the view.

            showToast(data.message || "Access Denied: Not a registered partner.", "error");

            // Delay sign out to let them see the error, and don't "slide" the UI back immediately if possible.
            setTimeout(() => {
                auth.signOut();
            }, 2000);
            return;
        }

        dom.codeBadge.textContent = data.partnerCode.toUpperCase();
        dom.codeBadge.style.color = data.isAdmin ? '#f43f5e' : '';

        dom.statTotal.textContent = data.stats.totalTxCount;
        dom.statUnique.textContent = data.stats.uniqueSupportersCount;

        const lastDate = normalizeDate(data.stats.lastSaleDate);
        dom.statLast.textContent = lastDate ? formatDate(lastDate) : "No Activity";

        renderTable(data.transactions);

    } catch (error) {
        console.error("Fetch Error:", error);
        showToast(error.message, "error");
    } finally {
        hideLoader();
    }
}

function renderTable(transactions) {
    dom.tableBody.innerHTML = "";

    if (!transactions || transactions.length === 0) {
        dom.emptyState.style.display = 'block';
        return;
    }
    dom.emptyState.style.display = 'none';

    transactions.forEach(tx => {
        const row = document.createElement('tr');

        // 1. Date Fix
        const validDate = normalizeDate(tx.dateMillis);
        const dateStr = validDate ? formatDate(validDate) : 'Unknown Date';

        // 2. Product Naming
        let productName = tx.productType;
        if (tx.productType === 'Subscription') {
            if (tx.productLevel === 1) productName = 'Vertex Plus';
            else if (tx.productLevel === 2) productName = 'Vertex Pro';
            else if (tx.productLevel === 3) productName = 'Vertex Ultra';
        } else if (tx.productType === 'Credits') {
            productName = 'Credit Pack';
        }

        // 3. Platform (No Emojis)
        let platform = tx.platform || 'Web';
        platform = platform.charAt(0).toUpperCase() + platform.slice(1); // "Android", "Ios"
        if (platform.toLowerCase() === 'ios') platform = 'iOS';

        // 4. Status
        const isRefund = tx.status === 'Refunded' || tx.status === 'İade';

        // 5. Creator (Fix styling)
        const creatorName = tx.creator || 'Organic';

        row.innerHTML = `
            <td style="color:var(--secondary-text);">${dateStr}</td>
            <td style="font-family:monospace; opacity:0.9">${tx.maskedUser}</td>
            <td><strong>${productName}</strong></td>
            <td><span class="creator-badge">${creatorName}</span></td>
            <td>${platform}</td>
            <td><span class="${isRefund ? 'status-refunded' : 'status-success'} status-badge">${isRefund ? 'REFUNDED' : 'SUCCESSFUL'}</span></td>
        `;
        dom.tableBody.appendChild(row);
    });
}

// --- UTILS ---
function normalizeDate(val) {
    if (!val) return null;
    if (typeof val === 'number') return val;
    if (val._seconds) return val._seconds * 1000;
    if (val.seconds) return val.seconds * 1000;

    const parsed = new Date(val).getTime();
    return isNaN(parsed) ? null : parsed;
}

function formatDate(millis) {
    return new Date(millis).toLocaleDateString('en-US', {
        month: 'short', day: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    });
}

function showLoader() { dom.loader.style.opacity = '1'; dom.loader.style.pointerEvents = 'all'; }
function hideLoader() { dom.loader.style.opacity = '0'; setTimeout(() => { dom.loader.style.pointerEvents = 'none'; }, 500); }

function showToast(msg, type = 'info') {
    const container = document.getElementById('toast-container');

    if (!container) {
        console.error("Toast container not found!");
        return;
    }

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.textContent = msg;

    container.appendChild(toast);

    requestAnimationFrame(() => {
        toast.classList.add('show');
    });

    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 600);
    }, 4000);
}

function toggleTheme() {
    const html = document.documentElement;
    if (html.hasAttribute('data-theme')) {
        html.removeAttribute('data-theme');
        localStorage.setItem('theme', 'dark');
    } else {
        html.setAttribute('data-theme', 'light');
        localStorage.setItem('theme', 'light');
    }
}

function bindEvents() {
    if (dom.loginBtn) {
        dom.loginBtn.addEventListener('click', () => {
            const email = dom.emailInput.value;
            const pass = dom.passInput.value;
            if (!email || !pass) return showToast("Missing Credentials", "error");

            showLoader();
            signInWithEmailAndPassword(auth, email, pass).catch(err => {
                hideLoader();

                // Shake Animation
                dom.loginContainer.classList.add('shake');
                setTimeout(() => dom.loginContainer.classList.remove('shake'), 500);

                showToast("Login Failed: " + err.message, "error");
            });
        });
    }

    if (dom.logoutBtn) {
        dom.logoutBtn.addEventListener('click', () => {
            showLoader();
            signOut(auth).then(() => hideLoader());
        });
    }

    if (dom.themeBtn) {
        dom.themeBtn.addEventListener('click', toggleTheme);
    }
}