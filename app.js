const USERS_KEY = 'qd_sub_users_v5';
const SESSION_KEY = 'qd_sub_session_v5';
const REMEMBER_KEY = 'qd_sub_remember_v5';
const SETTINGS_KEY = 'qd_sub_settings_v5';
const PAY_REQ_KEY = 'qd_sub_pay_requests_v5';
const THEME_KEY = 'qd_theme_v1';

const ADMIN_LOGIN = 'shohjahonsaparbayev77@gmail.com';
const ADMIN_PASS = 'shohjahon19032012';
const DEMO_LOGIN = 'demo';
const DEMO_PASS = '123';
const OTP_TTL_SECONDS = 180;

let envConfig = {};
let currentUser = null;
let blockedCandidateUser = null;
let demoSessionDebts = null;
let currentPage = 'dashboard';
let selectedPersonName = null;
let filterSearch = '';
let filterCurrency = 'ALL';
let filterStatus = 'ALL';

let pendingRegistration = null;
let otpCode = null;
let otpExpiresAt = 0;
let otpTimerInterval = null;

function normalizeLogin(val) {
     return String(val || '').trim().toLowerCase();
}

function isDemoUser(user) {
     return !!user && normalizeLogin(user.username) === DEMO_LOGIN;
}

function getUserPlan(user) {
     if (!user) return 'free';
     if (user.role === 'admin') return 'admin';
     if (isDemoUser(user)) return 'demo';
     return user.plan === 'free' ? 'free' : 'pro';
}

function formatLocalDate(dateObj) {
     const d = dateObj instanceof Date ? dateObj : new Date(dateObj);
     const year = d.getFullYear();
     const month = String(d.getMonth() + 1).padStart(2, '0');
     const day = String(d.getDate()).padStart(2, '0');
     return `${year}-${month}-${day}`;
}

function parseLocalDate(dateStr) {
     if (!dateStr || typeof dateStr !== 'string') return null;
     const parts = dateStr.split('-').map(Number);
     if (parts.length !== 3 || parts.some(Number.isNaN)) return null;
     return new Date(parts[0], parts[1] - 1, parts[2]);
}

function getTodayStr(offsetDays = 0) {
     const now = new Date();
     const localToday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
     return formatLocalDate(localToday);
}

function parseDotEnv(text) {
     const result = {};
     String(text || '').split(/\r?\n/).forEach(line => {
          const trimmed = line.trim();
          if (!trimmed || trimmed.startsWith('#')) return;
          const eqIdx = trimmed.indexOf('=');
          if (eqIdx === -1) return;
          const key = trimmed.slice(0, eqIdx).trim();
          let val = trimmed.slice(eqIdx + 1).trim();
          if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
               val = val.slice(1, -1);
          }
          result[key] = val;
     });
     return result;
}

async function loadEnvFile() {
     try {
          const res = await fetch('.env', { cache: 'no-store' });
          if (res.ok) {
               const raw = await res.text();
               envConfig = parseDotEnv(raw);
          }
     } catch (_err) {
          envConfig = {};
     }
}

window.addEventListener('DOMContentLoaded', async () => {
     initTheme();
     await loadEnvFile();
     seedDefaultAccountsAndSettings();
     prefillRememberedLogin();
     checkAutoLogin();
});

function initTheme() {
     const savedTheme = localStorage.getItem(THEME_KEY) || 'light';
     document.documentElement.setAttribute('data-theme', savedTheme);
}

function toggleTheme() {
     const current = document.documentElement.getAttribute('data-theme');
     const next = current === 'dark' ? 'light' : 'dark';
     document.documentElement.setAttribute('data-theme', next);
     localStorage.setItem(THEME_KEY, next);
}

function showToast(msg) {
     const el = document.getElementById('toast');
     el.textContent = msg;
     el.style.display = 'block';
     clearTimeout(window._toastTimer);
     window._toastTimer = setTimeout(() => {
          el.style.display = 'none';
     }, 3800);
}

function togglePasswordVisibility(inputId, btnEl) {
     const input = document.getElementById(inputId);
     if (!input) return;
     const isHidden = input.type === 'password';
     input.type = isHidden ? 'text' : 'password';
     btnEl.textContent = isHidden ? '🙈' : '👁️';
}

function getSettings() {
     const def = {
          monthlyPrice: Number(envConfig.VITE_MONTHLY_PRICE) || 50000,
          freeDebtLimit: Number(envConfig.VITE_FREE_DEBT_LIMIT) || 15,
          cardNumber: envConfig.VITE_CARD_NUMBER || '8600 1234 5678 9012',
          cardHolder: envConfig.VITE_CARD_HOLDER || 'SHOHJAHON SAPARBAYEV',
          adminTelegram: envConfig.VITE_ADMIN_TELEGRAM || '@admin_qarzdaftar',
          clickServiceId: envConfig.VITE_CLICK_SERVICE_ID || '',
          clickMerchantId: envConfig.VITE_CLICK_MERCHANT_ID || '',
          discount3: Number(envConfig.VITE_DISCOUNT_3) || 10,
          discount6: Number(envConfig.VITE_DISCOUNT_6) || 20,
          discount12: Number(envConfig.VITE_DISCOUNT_12) || 30,
          trialDays: Number(envConfig.VITE_TRIAL_DAYS) || 3,
          emailjsServiceId: envConfig.VITE_EMAILJS_SERVICE_ID || 'service_9dl0o7w',
          emailjsTemplateId: envConfig.VITE_EMAILJS_TEMPLATE_ID || 'template_3u2k6rh',
          emailjsPublicKey: envConfig.VITE_EMAILJS_PUBLIC_KEY || 'B8f1CnQiHwxiGgObz'
     };
     return Object.assign(def, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'));
}

function saveSettings(s) {
     localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

function getUsers() {
     return JSON.parse(localStorage.getItem(USERS_KEY) || '[]');
}

function saveUsers(users) {
     localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function getPayRequests() {
     return JSON.parse(localStorage.getItem(PAY_REQ_KEY) || '[]');
}

function savePayRequests(reqs) {
     localStorage.setItem(PAY_REQ_KEY, JSON.stringify(reqs));
}

function getDemoInitialSnapshot() {
     return [
          {
               id: 'demo_d1',
               type: 'given',
               personName: 'Karimov Sardor Rustamovich',
               phone: '+998 90 455 11 22',
               altContact: '@sardor_karimov',
               passport: 'AD 4421901',
               address: "Samarqand sh., Amir Temur ko'chasi 45",
               guarantor: 'Toshmatov Bekzod (+998 91 555 00 11)',
               currency: 'UZS',
               amount: 12000000,
               paid: 4000000,
               startDate: getTodayStr(-25),
               dueDate: getTodayStr(15),
               note: "Demo qarz: Qurilish mollari uchun berilgan.",
               payments: [{ date: getTodayStr(-10), amount: 4000000, note: "Birinchi qism to'landi" }]
          },
          {
               id: 'demo_d2',
               type: 'taken',
               personName: "Nazarov Ulug'bek",
               phone: '+998 97 300 44 55',
               altContact: '@ulugbek_optom',
               passport: 'AC 1122334',
               address: 'Samarqand, Urgut savdo majmuasi',
               guarantor: "O'zim",
               currency: 'USD',
               amount: 1500,
               paid: 500,
               startDate: getTodayStr(-15),
               dueDate: getTodayStr(-3),
               note: "Demo qarz: Tovar uchun olingan (muddati o'tgan)",
               payments: [{ date: getTodayStr(-5), amount: 500, note: "Qisman qaytarildi" }]
          }
     ];
}

function seedDefaultAccountsAndSettings() {
     const users = getUsers();
     const normalizedAdmin = normalizeLogin(ADMIN_LOGIN);
     let changed = false;

     let adminUser = users.find(u => u.role === 'admin' || normalizeLogin(u.username) === normalizedAdmin);
     if (!adminUser) {
          users.unshift({
               fullName: 'Tizim Egasi (Super Admin)',
               email: normalizedAdmin,
               phone: '+998 90 000 00 01',
               username: normalizedAdmin,
               password: ADMIN_PASS,
               role: 'admin',
               plan: 'admin',
               subExpiresAt: '2099-12-31'
          });
          changed = true;
     } else if (
          normalizeLogin(adminUser.username) !== normalizedAdmin ||
          adminUser.password !== ADMIN_PASS ||
          adminUser.role !== 'admin'
     ) {
          adminUser.username = normalizedAdmin;
          adminUser.password = ADMIN_PASS;
          adminUser.role = 'admin';
          adminUser.plan = 'admin';
          adminUser.subExpiresAt = '2099-12-31';
          changed = true;
     }

     let demoUser = users.find(u => normalizeLogin(u.username) === DEMO_LOGIN);
     if (!demoUser) {
          users.push({
               fullName: 'Demo Hisob (Vaqtinchalik)',
               email: 'demo@qarzdaftar.uz',
               phone: '+998 90 111 22 33',
               username: DEMO_LOGIN,
               password: DEMO_PASS,
               role: 'user',
               plan: 'demo',
               subExpiresAt: getTodayStr(30)
          });
          changed = true;
     } else if (demoUser.password !== DEMO_PASS) {
          demoUser.password = DEMO_PASS;
          changed = true;
     }

     if (changed) {
          saveUsers(users);
     }

     localStorage.removeItem(`qd_debts_${DEMO_LOGIN}`);
     seedDemoDebtsIfEmpty(normalizedAdmin);
}

function isSubscriptionActive(user) {
     if (!user) return false;
     if (user.role === 'admin' || isDemoUser(user)) return true;
     if (user.plan === 'free') return true;
     if (!user.subExpiresAt) return false;
     return user.subExpiresAt >= getTodayStr(0);
}

function getRemainingSubDays(user) {
     if (!user || user.role === 'admin' || isDemoUser(user)) return 9999;
     if (user.plan === 'free') return 9999;
     const today = parseLocalDate(getTodayStr(0));
     const exp = parseLocalDate(user.subExpiresAt);
     if (!today || !exp) return 0;
     return Math.ceil((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function canAddMoreDebts(user, currentCount) {
     if (!user || user.role === 'admin' || isDemoUser(user)) return true;
     if (user.plan === 'free') {
          const limit = Number(getSettings().freeDebtLimit) || 15;
          return currentCount < limit;
     }
     return isSubscriptionActive(user);
}

// --- AUTH & EMAIL OTP VERIFICATION ---
function switchAuthTab(tab) {
     const isLogin = tab === 'login';
     document.getElementById('tabLogin').classList.toggle('active', isLogin);
     document.getElementById('tabRegister').classList.toggle('active', !isLogin);
     document.getElementById('loginForm').classList.toggle('is-hidden', !isLogin);

     if (isLogin) {
          document.getElementById('registerForm').classList.add('is-hidden');
          document.getElementById('verifyEmailBox').classList.add('is-hidden');
     } else if (pendingRegistration) {
          document.getElementById('registerForm').classList.add('is-hidden');
          document.getElementById('verifyEmailBox').classList.remove('is-hidden');
     } else {
          document.getElementById('registerForm').classList.remove('is-hidden');
          document.getElementById('verifyEmailBox').classList.add('is-hidden');
     }
}

function prefillRememberedLogin() {
     const saved = JSON.parse(localStorage.getItem(REMEMBER_KEY) || 'null');
     if (saved) {
          document.getElementById('loginUsername').value = saved.username || '';
          document.getElementById('loginPassword').value = saved.password || '';
          document.getElementById('rememberMe').checked = true;
     }
}

function checkAutoLogin() {
     const session = JSON.parse(localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY) || 'null');
     if (session && session.username) {
          const target = normalizeLogin(session.username);
          const found = getUsers().find(u => normalizeLogin(u.username) === target);
          if (found) {
               routeAfterAuth(found);
          }
     }
}

function generateSixDigitCode() {
     return String(Math.floor(100000 + Math.random() * 900000));
}

async function sendVerificationEmail(toEmail, fullName, code) {
     const st = getSettings();
     if (!st.emailjsServiceId || !st.emailjsTemplateId || !st.emailjsPublicKey) {
          throw new Error("EmailJS sozlanmagan! .env faylida VITE_EMAILJS_SERVICE_ID, VITE_EMAILJS_TEMPLATE_ID va VITE_EMAILJS_PUBLIC_KEY ni kiriting.");
     }

     const response = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
               service_id: st.emailjsServiceId,
               template_id: st.emailjsTemplateId,
               user_id: st.emailjsPublicKey,
               template_params: {
                    to_email: toEmail,
                    email: toEmail,
                    user_name: fullName,
                    otp_code: code,
                    code: code,
                    app_name: 'Qarz Daftarim Pro'
               }
          })
     });

     if (!response.ok) {
          const errText = await response.text().catch(() => '');
          throw new Error("Pochtaga xat yuborishda xatolik: " + (errText || response.status));
     }
}

function startOtpCountdown() {
     clearInterval(otpTimerInterval);
     const updateTimer = () => {
          const left = Math.max(0, Math.ceil((otpExpiresAt - Date.now()) / 1000));
          const el = document.getElementById('verifyTimerText');
          const resendBtn = document.getElementById('resendOtpBtn');
          if (!el) return;
          if (left > 0) {
               const mins = String(Math.floor(left / 60)).padStart(2, '0');
               const secs = String(left % 60).padStart(2, '0');
               el.textContent = `Kod amal qilish muddati: ${mins}:${secs}`;
               if (resendBtn) resendBtn.disabled = true;
          } else {
               el.textContent = "Tasdiqlash kodi muddati tugadi. Qayta yuboring.";
               if (resendBtn) resendBtn.disabled = false;
               clearInterval(otpTimerInterval);
          }
     };
     updateTimer();
     otpTimerInterval = setInterval(updateTimer, 1000);
}

async function startEmailVerification(e) {
     e.preventDefault();
     const shopName = document.getElementById('regShopName').value.trim();
     const fullName = document.getElementById('regFullName').value.trim();
     const email = document.getElementById('regEmail').value.trim().toLowerCase();
     const phone = document.getElementById('regPhone').value.trim();
     const username = normalizeLogin(document.getElementById('regUsername').value);
     const password = document.getElementById('regPassword').value;
     const planChoice = document.getElementById('regPlanChoice').value;
     const remember = document.getElementById('regRemember').checked;

     const users = getUsers();
     if (users.some(u => normalizeLogin(u.username) === username)) {
          showToast("Bu login band! Boshqa login tanlang.");
          return;
     }

     const sendBtn = document.getElementById('sendCodeBtn');
     sendBtn.disabled = true;
     sendBtn.textContent = "Pochtaga yuborilmoqda...";

     try {
          const freshCode = generateSixDigitCode();
          await sendVerificationEmail(email, fullName, freshCode);

          otpCode = freshCode;
          otpExpiresAt = Date.now() + OTP_TTL_SECONDS * 1000;
          pendingRegistration = { shopName, fullName, email, phone, username, password, planChoice, remember };

          document.getElementById('registerForm').classList.add('is-hidden');
          document.getElementById('verifyEmailBox').classList.remove('is-hidden');
          document.getElementById('verifyTargetText').textContent = `${email} pochta manziliga 6 xonali tasdiqlash kodi yuborildi. Kod ekranda ko'rsatilmaydi — pochtangizni (va Spam papkasini) tekshiring.`;
          document.getElementById('emailOtpInput').value = '';
          document.getElementById('emailOtpInput').focus();
          startOtpCountdown();
          showToast(`Tasdiqlash kodi ${email} manziliga yuborildi!`);
     } catch (err) {
          showToast(err.message || "Kodni yuborib bo'lmadi.");
     } finally {
          sendBtn.disabled = false;
          sendBtn.textContent = "✉️ Pochtaga tasdiqlash kodi yuborish";
     }
}

async function resendEmailCode() {
     if (!pendingRegistration) return;
     const resendBtn = document.getElementById('resendOtpBtn');
     resendBtn.disabled = true;
     try {
          const freshCode = generateSixDigitCode();
          await sendVerificationEmail(pendingRegistration.email, pendingRegistration.fullName, freshCode);
          otpCode = freshCode;
          otpExpiresAt = Date.now() + OTP_TTL_SECONDS * 1000;
          startOtpCountdown();
          showToast(`Yangi tasdiqlash kodi ${pendingRegistration.email} manziliga yuborildi.`);
     } catch (err) {
          resendBtn.disabled = false;
          showToast(err.message || "Qayta yuborishda xatolik.");
     }
}

function cancelEmailVerification() {
     clearInterval(otpTimerInterval);
     pendingRegistration = null;
     otpCode = null;
     otpExpiresAt = 0;
     document.getElementById('verifyEmailBox').classList.add('is-hidden');
     document.getElementById('registerForm').classList.remove('is-hidden');
}

function confirmEmailAndRegister(e) {
     e.preventDefault();
     if (!pendingRegistration || !otpCode) {
          showToast("Avval ro'yxatdan o'tish ma'lumotlarini kiriting.");
          return;
     }
     if (Date.now() > otpExpiresAt) {
          showToast("Kod muddati tugagan. 'Kodni qayta yuborish' tugmasini bosing.");
          return;
     }
     const entered = document.getElementById('emailOtpInput').value.trim();
     if (entered !== otpCode) {
          showToast("Tasdiqlash kodi noto'g'ri!");
          return;
     }

     const users = getUsers();
     if (users.some(u => normalizeLogin(u.username) === pendingRegistration.username)) {
          showToast("Bu login allaqachon band qilingan.");
          return;
     }

     const settings = getSettings();
     const isFree = pendingRegistration.planChoice === 'free';
     const newUser = {
          shopName: pendingRegistration.shopName,
          fullName: pendingRegistration.fullName,
          email: pendingRegistration.email,
          emailVerified: true,
          phone: pendingRegistration.phone,
          username: pendingRegistration.username,
          password: pendingRegistration.password,
          role: 'user',
          plan: isFree ? 'free' : 'pro',
          subExpiresAt: isFree ? '2099-12-31' : getTodayStr(Number(settings.trialDays) || 3)
     };

     users.push(newUser);
     saveUsers(users);

     const remember = pendingRegistration.remember;
     clearInterval(otpTimerInterval);
     pendingRegistration = null;
     otpCode = null;
     otpExpiresAt = 0;

     document.getElementById('registerForm').reset();
     document.getElementById('verifyEmailBox').classList.add('is-hidden');
     document.getElementById('registerForm').classList.remove('is-hidden');
     switchAuthTab('login');

     completeLogin(newUser, remember);
     showToast(
          isFree
               ? "Pochta tasdiqlandi! Tekin tarif (0 so'm) faollashtirildi."
               : `Pochta tasdiqlandi! ${settings.trialDays} kunlik Pro sinov muddati boshlandi.`
     );
}

function handleLogin(e) {
     e.preventDefault();
     const username = normalizeLogin(document.getElementById('loginUsername').value);
     const password = document.getElementById('loginPassword').value;
     const remember = document.getElementById('rememberMe').checked;

     const user = getUsers().find(u => normalizeLogin(u.username) === username && u.password === password);
     if (!user) {
          showToast("Login yoki parol noto'g'ri!");
          return;
     }
     completeLogin(user, remember);
}

function completeLogin(user, remember) {
     const normUser = normalizeLogin(user.username);
     if (remember) {
          localStorage.setItem(REMEMBER_KEY, JSON.stringify({ username: normUser, password: user.password }));
          localStorage.setItem(SESSION_KEY, JSON.stringify({ username: normUser }));
     } else {
          localStorage.removeItem(REMEMBER_KEY);
          localStorage.removeItem(SESSION_KEY);
          sessionStorage.setItem(SESSION_KEY, JSON.stringify({ username: normUser }));
     }
     routeAfterAuth(user);
}

function routeAfterAuth(user) {
     const target = normalizeLogin(user.username);
     const freshUser = getUsers().find(u => normalizeLogin(u.username) === target) || user;
     if (!isSubscriptionActive(freshUser)) {
          showPaywallScreen(freshUser);
          return;
     }
     enterApp(freshUser);
}

// --- TARIFFS & PAYMENTS ---
function planPrice(months) {
     const st = getSettings();
     const base = Number(st.monthlyPrice) * months;
     const pct = months >= 12 ? Number(st.discount12) : months >= 6 ? Number(st.discount6) : months >= 3 ? Number(st.discount3) : 0;
     const total = Math.round(base * (1 - (pct || 0) / 100));
     return { base, pct: pct || 0, total, saved: base - total };
}

function planLabel(months, days) {
     const pl = planPrice(months);
     const f = n => n.toLocaleString('uz-UZ');
     return `${months} oy (${days} kun) — ${f(pl.total)} so'm` + (pl.pct ? ` · −${pl.pct}% (${f(pl.saved)} so'm tejaysiz)` : '');
}

function switchToFreePlan() {
     if (!blockedCandidateUser) return;
     const target = normalizeLogin(blockedCandidateUser.username);
     const users = getUsers();
     const u = users.find(item => normalizeLogin(item.username) === target);
     if (!u) return;

     u.plan = 'free';
     u.subExpiresAt = '2099-12-31';
     saveUsers(users);
     showToast("Tekin tarif (0 so'm) faollashtirildi!");
     enterApp(u);
}

function showPaywallScreen(user) {
     blockedCandidateUser = user;
     currentUser = null;
     demoSessionDebts = null;
     document.getElementById('authScreen').classList.add('is-hidden');
     document.getElementById('appScreen').classList.remove('active');
     document.getElementById('paywallScreen').classList.remove('is-hidden');

     const settings = getSettings();
     const price = Number(settings.monthlyPrice);

     document.getElementById('paywallUserGreeting').textContent =
          `Hurmatli ${user.fullName} (@${user.username}), Pro obuna muddati tugagan. Pro imkoniyatlarini davom ettirish uchun to'lov qiling yoki Tekin tarifga o'ting.`;
     document.getElementById('paywallExpireInfo').textContent =
          `Pro obuna tugagan sana: ${user.subExpiresAt || 'Belgilanmagan'}`;

     document.getElementById('paymentCardDetails').innerHTML = `
          <div><strong>To'lov rekvizitlari:</strong></div>
          <div>💳 Karta raqami: <strong>${escapeHtml(settings.cardNumber)}</strong><button type="button" class="copy-btn" onclick="copyCard()">Nusxalash</button></div>
          <div>👤 Karta egasi: <strong>${escapeHtml(settings.cardHolder)}</strong></div>
          <div>💵 1 oylik Pro narxi: <strong>${price.toLocaleString('uz-UZ')} so'm</strong></div>
          <div class="td-sub">Admin aloqa: ${escapeHtml(settings.adminTelegram)}</div>
     `;

     document.getElementById('payPlanMonths').innerHTML = `
          <option value="1">${planLabel(1, 30)}</option>
          <option value="3">${planLabel(3, 90)}</option>
          <option value="6" selected>${planLabel(6, 180)}</option>
          <option value="12">${planLabel(12, 365)}</option>
     `;
     renderPayMethods();
}

function copyText(text) {
     if (navigator.clipboard && window.isSecureContext) {
          return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
     }
     fallbackCopy(text);
     return Promise.resolve();
}

function fallbackCopy(text) {
     const t = document.createElement('textarea');
     t.value = text;
     t.style.position = 'fixed';
     t.style.opacity = '0';
     document.body.appendChild(t);
     t.select();
     try {
          document.execCommand('copy');
     } catch (_e) { }
     t.remove();
}

function copyCard() {
     const raw = getSettings().cardNumber;
     const digits = raw.replace(/\D/g, '');
     copyText(digits);
     showToast("Karta raqami nusxalandi: " + raw);
}

function currentPayAmount() {
     const sel = document.getElementById('payPlanMonths');
     const months = sel ? parseInt(sel.value, 10) || 1 : 1;
     return { months, amount: planPrice(months).total };
}

function renderPayMethods() {
     const box = document.getElementById('payMethods');
     if (!box) return;
     const { months, amount } = currentPayAmount();
     const pl = planPrice(months);
     const st = getSettings();
     const chips = [[3, st.discount3], [6, st.discount6], [12, st.discount12]]
          .map(([m, d]) => `<span class="disc-chip ${m === months ? 'on' : ''}">${m} oy −${Number(d)}%</span>`)
          .join('');

     box.innerHTML = `
          <div class="disc-row">🎁 ${chips}</div>
          <div class="pay-amount">
               To'lanadigan summa
               ${pl.pct ? `<s class="pay-old-price">${pl.base.toLocaleString('uz-UZ')} so'm</s>` : ''}
               <strong>${amount.toLocaleString('uz-UZ')} so'm</strong>
               ${pl.pct ? `<span class="disc-save">−${pl.pct}% chegirma · ${pl.saved.toLocaleString('uz-UZ')} so'm tejaysiz</span>` : ''}
          </div>
          <div class="pay-methods">
               <button type="button" class="pay-btn click" onclick="payWith('click')">Click <span class="pay-sub">orqali to'lash →</span></button>
               <button type="button" class="pay-btn payme" onclick="payWith('payme')">Payme</button>
               <button type="button" class="pay-btn uzum" onclick="payWith('uzum')">Uzum Bank</button>
               <button type="button" class="pay-btn paynet" onclick="payWith('paynet')">Paynet</button>
               <button type="button" class="pay-btn bank" onclick="payWith('bank')"><svg class="bk-ic" viewBox="0 0 32 32"><use href="#ic-bank" /></svg> Boshqa bank</button>
          </div>
          <div class="pay-hint">Tugmani bossangiz karta raqami avtomatik nusxalanadi.</div>
     `;
}

function payWith(method) {
     const s = getSettings();
     const { amount } = currentPayAmount();
     const names = { click: 'Click', payme: 'Payme', uzum: 'Uzum Bank', paynet: 'Paynet', bank: 'Bank ilovasi' };
     copyText(s.cardNumber.replace(/\D/g, ''));

     let url = '';
     if (method === 'click') {
          if (s.clickServiceId && s.clickMerchantId) {
               const user = blockedCandidateUser ? normalizeLogin(blockedCandidateUser.username) : 'user';
               url = 'https://my.click.uz/services/pay?service_id=' + encodeURIComponent(s.clickServiceId) +
                    '&merchant_id=' + encodeURIComponent(s.clickMerchantId) +
                    '&amount=' + amount + '&transaction_param=' + encodeURIComponent(user + '_' + Date.now());
          } else {
               url = 'https://my.click.uz';
          }
     } else if (method === 'payme') {
          url = 'https://payme.uz';
     } else if (method === 'uzum') {
          url = 'https://uzumbank.uz';
     } else if (method === 'paynet') {
          url = 'https://paynet.uz';
     }

     const proof = document.getElementById('payProofNote');
     if (proof && !proof.value.trim()) {
          proof.value = names[method] + ' orqali ' + amount.toLocaleString('uz-UZ') + " so'm to'landi";
     }
     showToast("Karta raqami nusxalandi (" + s.cardNumber + "). " + names[method] + " ochilmoqda…");
     if (url) {
          window.open(url, '_blank', 'noopener');
     }
}

function submitPaymentProof(e) {
     e.preventDefault();
     const targetUser = blockedCandidateUser || currentUser;
     if (!targetUser) return;
     const months = parseInt(document.getElementById('payPlanMonths').value, 10);
     const proof = document.getElementById('payProofNote').value.trim();
     const price = planPrice(months).total;

     const reqs = getPayRequests();
     reqs.unshift({
          id: 'req_' + Date.now(),
          username: normalizeLogin(targetUser.username),
          fullName: targetUser.fullName,
          shopName: targetUser.shopName || '',
          phone: targetUser.phone || '',
          months,
          amount: price,
          proof,
          date: new Date().toLocaleString('uz-UZ'),
          status: 'pending'
     });
     savePayRequests(reqs);
     document.getElementById('payProofNote').value = '';
     if (currentUser && currentPage === 'profile') {
          renderPage();
     }
     showToast("To'lov so'rovingiz adminga yuborildi! Admin tasdiqlashi bilan Pro tarif faollashadi.");
}

function enterApp(user) {
     currentUser = user;
     blockedCandidateUser = null;
     document.getElementById('authScreen').classList.add('is-hidden');
     document.getElementById('paywallScreen').classList.add('is-hidden');
     document.getElementById('appScreen').classList.add('active');

     const demoMode = isDemoUser(user);
     const demoBanner = document.getElementById('demoNoticeBanner');
     if (demoMode) {
          demoSessionDebts = getDemoInitialSnapshot();
          demoBanner.classList.remove('is-hidden');
     } else {
          demoSessionDebts = null;
          demoBanner.classList.add('is-hidden');
     }

     document.getElementById('currentUserFull').textContent = user.shopName || user.fullName;
     document.getElementById('currentUserLogin').textContent = (user.shopName ? user.fullName + ' · ' : '') + '@' + user.username;

     const subPill = document.getElementById('sidebarSubStatus');
     const adminItem = document.getElementById('navAdminItem');
     if (user.role === 'admin') {
          subPill.innerHTML = `Tarif: <strong class="stat-value warning">Super Admin</strong>`;
          adminItem.classList.remove('is-hidden');
     } else if (demoMode) {
          subPill.innerHTML = `Tarif: <strong class="stat-value warning">Demo (Saqlanmaydi)</strong>`;
          adminItem.classList.add('is-hidden');
     } else if (user.plan === 'free') {
          const limit = Number(getSettings().freeDebtLimit) || 15;
          const count = getDebts().length;
          subPill.innerHTML = `Tarif: <strong class="text-success-bright">Tekin (0 so'm)</strong><br><span class="sub-pill-muted">Limit: ${count}/${limit} ta qarz</span>`;
          adminItem.classList.add('is-hidden');
     } else {
          const daysLeft = getRemainingSubDays(user);
          const colorClass = daysLeft <= 3 ? 'danger' : 'success';
          subPill.innerHTML = `Tarif: <strong class="stat-value ${colorClass}">Pro (${user.subExpiresAt})</strong><br><span class="sub-pill-muted">Qolgan vaqt: ${daysLeft} kun</span>`;
          adminItem.classList.add('is-hidden');
     }

     navigate('dashboard');
}

function resetDemoSession() {
     if (!isDemoUser(currentUser)) return;
     demoSessionDebts = getDemoInitialSnapshot();
     updateBadges();
     renderPage();
     showToast("Demo ma'lumotlar boshlang'ich holatga qaytarildi");
}

function logout() {
     localStorage.removeItem(SESSION_KEY);
     sessionStorage.removeItem(SESSION_KEY);
     if (isDemoUser(currentUser)) {
          localStorage.removeItem(`qd_debts_${DEMO_LOGIN}`);
     }
     currentUser = null;
     blockedCandidateUser = null;
     demoSessionDebts = null;
     document.getElementById('demoNoticeBanner').classList.add('is-hidden');
     document.getElementById('appScreen').classList.remove('active');
     document.getElementById('paywallScreen').classList.add('is-hidden');
     document.getElementById('authScreen').classList.remove('is-hidden');
     prefillRememberedLogin();
}

// --- DATA LAYER ---
function getUserDebtsKey() {
     return `qd_debts_${normalizeLogin(currentUser.username)}`;
}

function getDebts() {
     if (isDemoUser(currentUser)) {
          if (!Array.isArray(demoSessionDebts)) {
               demoSessionDebts = getDemoInitialSnapshot();
          }
          return demoSessionDebts;
     }
     return JSON.parse(localStorage.getItem(getUserDebtsKey()) || '[]');
}

function saveDebts(debts) {
     if (isDemoUser(currentUser)) {
          demoSessionDebts = debts;
          updateBadges();
          refreshSubPill();
          return;
     }
     localStorage.setItem(getUserDebtsKey(), JSON.stringify(debts));
     updateBadges();
     refreshSubPill();
}

function refreshSubPill() {
     if (!currentUser || currentUser.role === 'admin' || isDemoUser(currentUser)) return;
     const subPill = document.getElementById('sidebarSubStatus');
     if (currentUser.plan === 'free') {
          const limit = Number(getSettings().freeDebtLimit) || 15;
          const count = getDebts().length;
          subPill.innerHTML = `Tarif: <strong class="text-success-bright">Tekin (0 so'm)</strong><br><span class="sub-pill-muted">Limit: ${count}/${limit} ta qarz</span>`;
     }
}

function seedDemoDebtsIfEmpty(username) {
     const key = `qd_debts_${normalizeLogin(username)}`;
     if (localStorage.getItem(key)) return;
     const sample = [
          {
               id: 'd1',
               type: 'given',
               personName: 'Karimov Sardor Rustamovich',
               phone: '+998 90 455 11 22',
               altContact: '@sardor_karimov',
               passport: 'AD 4421901',
               address: "Samarqand sh., Amir Temur ko'chasi 45",
               guarantor: 'Toshmatov Bekzod (+998 91 555 00 11)',
               currency: 'UZS',
               amount: 12000000,
               paid: 4000000,
               startDate: getTodayStr(-25),
               dueDate: getTodayStr(15),
               note: "Qurilish mollari do'koni uchun berilgan. Tilxat bor.",
               payments: [{ date: getTodayStr(-10), amount: 4000000, note: "Karta orqali to'landi" }]
          }
     ];
     localStorage.setItem(key, JSON.stringify(sample));
}

function getDebtStatus(debt) {
     const remaining = Number(debt.amount || 0) - Number(debt.paid || 0);
     if (remaining <= 0.0001) return 'paid';
     const today = getTodayStr(0);
     if (debt.dueDate && debt.dueDate < today) return 'overdue';
     return 'active';
}

function formatMoney(num, currency = 'UZS') {
     const formatted = Number(num || 0).toLocaleString('uz-UZ', { maximumFractionDigits: 2 });
     return `${formatted} ${currency}`;
}

function updateBadges() {
     const debts = getDebts();
     const givenActive = debts.filter(d => d.type === 'given' && getDebtStatus(d) !== 'paid').length;
     const takenActive = debts.filter(d => d.type === 'taken' && getDebtStatus(d) !== 'paid').length;
     const overdueCount = debts.filter(d => getDebtStatus(d) === 'overdue').length;
     const uniquePeople = new Set(debts.map(d => String(d.personName || '').trim().toLowerCase()).filter(Boolean)).size;

     document.getElementById('badgeAll').textContent = debts.length;
     document.getElementById('badgeGiven').textContent = givenActive;
     document.getElementById('badgeTaken').textContent = takenActive;
     document.getElementById('badgeOverdue').textContent = overdueCount;
     document.getElementById('badgeDebtors').textContent = uniquePeople;

     if (currentUser && currentUser.role === 'admin') {
          const pendingCount = getPayRequests().filter(r => r.status === 'pending').length;
          document.getElementById('badgePendingPay').textContent = pendingCount;
     }
}

// --- NAVIGATION ---
function toggleSidebar() {
     document.getElementById('sidebar').classList.toggle('open');
}

function navigate(page, personName = null) {
     const target = normalizeLogin(currentUser.username);
     const fresh = getUsers().find(u => normalizeLogin(u.username) === target) || currentUser;
     currentUser = fresh;

     if (!isSubscriptionActive(fresh)) {
          showPaywallScreen(fresh);
          return;
     }

     currentPage = page;
     selectedPersonName = personName;
     document.getElementById('sidebar').classList.remove('open');

     document.querySelectorAll('.nav-link').forEach(btn => {
          btn.classList.toggle('active', btn.dataset.page === page);
     });

     updateBadges();
     renderPage();
}

function onSearchInput(el) {
     const key = el.dataset.sk;
     const start = el.selectionStart;
     const end = el.selectionEnd;
     filterSearch = el.value;
     renderPage();
     const fresh = document.querySelector('#pageContent input[data-sk="' + key + '"]');
     if (fresh) {
          fresh.focus();
          try {
               fresh.setSelectionRange(start, end);
          } catch (_e) { }
     }
}

function renderPage() {
     const container = document.getElementById('pageContent');
     const heading = document.getElementById('pageHeading');
     const subheading = document.getElementById('pageSubheading');

     if (currentPage === 'dashboard') {
          heading.textContent = "Umumiy ko'rinish";
          subheading.textContent = "Berilgan, olingan va muddati o'tgan qarzlar balansi";
          container.innerHTML = renderDashboardHTML();
     } else if (currentPage === 'all') {
          heading.textContent = "Barcha qarzlar ro'yxati";
          subheading.textContent = "Tizimga kiritilgan barcha qarz bitimlari";
          container.innerHTML = renderDebtListHTML('all');
     } else if (currentPage === 'given') {
          heading.textContent = "Berilgan qarzlar (Olinishi kerak)";
          subheading.textContent = "Siz boshqalarga bergan va qaytarib olishingiz kerak bo'lgan mablag'lar";
          container.innerHTML = renderDebtListHTML('given');
     } else if (currentPage === 'taken') {
          heading.textContent = "Olingan qarzlar (Berilishi kerak)";
          subheading.textContent = "Siz boshqalardan olgan va qaytarishingiz lozim bo'lgan qarzlar";
          container.innerHTML = renderDebtListHTML('taken');
     } else if (currentPage === 'overdue') {
          heading.textContent = "⚠️ Muddati o'tgan qarzdorlar";
          subheading.textContent = "To'lov muddati o'tib ketgan faol qarzlar";
          container.innerHTML = renderDebtListHTML('overdue');
     } else if (currentPage === 'debtors') {
          heading.textContent = "Qarzdorlar katalogi (Bitta-bitta)";
          subheading.textContent = "Har bir shaxs bo'yicha alohida balans va batafsil profilga o'tish";
          container.innerHTML = renderDebtorsDirectoryHTML();
     } else if (currentPage === 'person_detail') {
          heading.textContent = selectedPersonName;
          subheading.textContent = "Shaxsiy varaqa, rekvizitlar va barcha qarz bitimlari tarixi";
          container.innerHTML = renderPersonDetailHTML(selectedPersonName);
     } else if (currentPage === 'plans') {
          heading.textContent = "💎 Tariflar va Obuna";
          subheading.textContent = "Tekin tarif yoki Pro obuna rejalari";
          container.innerHTML = renderPlansPageHTML();
     } else if (currentPage === 'profile') {
          heading.textContent = "👤 Mening Profilim";
          subheading.textContent = "Hisob ma'lumotlari, parolni o'zgartirish va to'lov so'rovlari";
          container.innerHTML = renderProfilePageHTML();
     } else if (currentPage === 'admin_panel' && currentUser.role === 'admin') {
          heading.textContent = "👑 Admin: Tariflar va To'lovlar";
          subheading.textContent = "Foydalanuvchilar tariflari, EmailJS va to'lov so'rovlarini boshqarish";
          container.innerHTML = renderAdminPanelHTML();
     }

     bindDynamicActionListeners(container);
}

function bindDynamicActionListeners(root) {
     if (!root) return;
     root.querySelectorAll('.js-person-link').forEach(el => {
          el.addEventListener('click', () => navigate('person_detail', el.dataset.person));
     });
     root.querySelectorAll('.js-add-debt-person').forEach(el => {
          el.addEventListener('click', () => openDebtModalForPerson(el.dataset.person));
     });
     root.querySelectorAll('.js-pay-debt').forEach(el => {
          el.addEventListener('click', () => openPaymentModal(el.dataset.id));
     });
     root.querySelectorAll('.js-edit-debt').forEach(el => {
          el.addEventListener('click', () => openDebtModal(el.dataset.id));
     });
     root.querySelectorAll('.js-delete-debt').forEach(el => {
          el.addEventListener('click', () => deleteDebt(el.dataset.id));
     });
     root.querySelectorAll('.js-admin-user-modal').forEach(el => {
          el.addEventListener('click', () => openAdminSubModal(el.dataset.username));
     });
     root.querySelectorAll('.js-admin-user-delete').forEach(el => {
          el.addEventListener('click', () => adminDeleteUser(el.dataset.username));
     });
}

// --- PLANS & PROFILE PAGES ---
function renderPlansPageHTML() {
     const st = getSettings();
     const f = n => Number(n || 0).toLocaleString('uz-UZ');
     const p1 = planPrice(1).total;
     const p3 = planPrice(3).total;
     const p6 = planPrice(6).total;
     const p12 = planPrice(12).total;
     const activePlan = getUserPlan(currentUser);

     return `
          <div class="plans-grid">
               <div class="plan-card ${activePlan === 'free' ? 'featured' : ''}">
                    <div>
                         <span class="badge badge-paid">🆓 Tekin tarif</span>
                         <div class="plan-price">0 so'm <span class="td-sub">/ abadiy</span></div>
                         <ul class="plan-features">
                              <li>• ${st.freeDebtLimit} tagacha qarz yozuvi</li>
                              <li>• Berilgan va olingan qarzlar nazorati</li>
                              <li>• JSON zaxira va tiklash</li>
                         </ul>
                    </div>
                    ${activePlan === 'free'
                         ? `<button type="button" class="btn btn-outline btn-block" disabled>Joriy tarifingiz</button>`
                         : `<button type="button" class="btn btn-outline btn-block" onclick="activateFreePlanFromApp()">Tekin tarifga o'tish</button>`}
               </div>

               <div class="plan-card ${activePlan === 'pro' ? 'featured' : ''}">
                    <div>
                         <span class="badge badge-given">⚡ Pro 1 oy</span>
                         <div class="plan-price">${f(p1)} so'm <span class="td-sub">/ 30 kun</span></div>
                         <ul class="plan-features">
                              <li>• Cheksiz qarz yozuvlari va qarzdorlar</li>
                              <li>• To'lovlar tarixi va muddat nazorati</li>
                              <li>• ${st.trialDays} kunlik bepul sinov imkoniyati</li>
                         </ul>
                    </div>
                    <button type="button" class="btn btn-primary btn-block" onclick="selectPlanAndPay(1)">1 oylik Pro tanlash</button>
               </div>

               <div class="plan-card">
                    <div>
                         <span class="badge badge-taken">🔥 Pro 3 oy (−${st.discount3}%)</span>
                         <div class="plan-price">${f(p3)} so'm <span class="td-sub">/ 90 kun</span></div>
                         <ul class="plan-features">
                              <li>• Barcha Pro funksiyalar</li>
                              <li>• ${st.discount3}% chegirma bilan tejamkor to'lov</li>
                         </ul>
                    </div>
                    <button type="button" class="btn btn-success btn-block" onclick="selectPlanAndPay(3)">3 oylik Pro tanlash</button>
               </div>

               <div class="plan-card">
                    <div>
                         <span class="badge badge-paid">💎 Pro 6 / 12 oy</span>
                         <div class="plan-price">${f(p6)} / ${f(p12)} so'm</div>
                         <ul class="plan-features">
                              <li>• 6 oy: −${st.discount6}% chegirma</li>
                              <li>• 12 oy: −${st.discount12}% eng katta chegirma</li>
                         </ul>
                    </div>
                    <button type="button" class="btn btn-primary btn-block" onclick="selectPlanAndPay(6)">6 oylik Pro tanlash</button>
               </div>
          </div>

          <div class="card" id="appPaymentCardSection">
               <div class="card-header">
                    <h3>💳 Pro obunani uzaytirish yoki yangilash</h3>
               </div>
               <div class="payment-card-info">
                    <div>💳 Karta raqami: <strong>${escapeHtml(st.cardNumber)}</strong><button type="button" class="copy-btn" onclick="copyCard()">Nusxalash</button></div>
                    <div>👤 Karta egasi: <strong>${escapeHtml(st.cardHolder)}</strong></div>
                    <div>💵 Bazaviy oylik narx: <strong>${f(st.monthlyPrice)} so'm</strong></div>
               </div>
               <form onsubmit="submitPaymentProof(event)" class="form-grid-2">
                    <div class="form-group">
                         <label for="payPlanMonths">Tarif muddati</label>
                         <select id="payPlanMonths" class="form-control" required>
                              <option value="1">${planLabel(1, 30)}</option>
                              <option value="3">${planLabel(3, 90)}</option>
                              <option value="6">${planLabel(6, 180)}</option>
                              <option value="12">${planLabel(12, 365)}</option>
                         </select>
                    </div>
                    <div class="form-group">
                         <label for="payProofNote">Chek ID yoki izoh *</label>
                         <input type="text" id="payProofNote" class="form-control" placeholder="Masalan: Chek #12045" required>
                    </div>
                    <div class="form-group form-align-end">
                         <button type="submit" class="btn btn-success btn-block">To'lov so'rovini yuborish</button>
                    </div>
               </form>
          </div>
     `;
}

function activateFreePlanFromApp() {
     if (!currentUser || currentUser.role === 'admin' || isDemoUser(currentUser)) return;
     const users = getUsers();
     const u = users.find(item => normalizeLogin(item.username) === normalizeLogin(currentUser.username));
     if (!u) return;
     u.plan = 'free';
     u.subExpiresAt = '2099-12-31';
     saveUsers(users);
     currentUser = u;
     refreshSubPill();
     renderPage();
     showToast("Tekin tarif (0 so'm) faollashtirildi!");
}

function selectPlanAndPay(months) {
     const sel = document.getElementById('payPlanMonths');
     if (sel) sel.value = String(months);
     const sec = document.getElementById('appPaymentCardSection');
     if (sec) sec.scrollIntoView({ behavior: 'smooth' });
}

function renderProfilePageHTML() {
     const myReqs = getPayRequests().filter(r => normalizeLogin(r.username) === normalizeLogin(currentUser.username));
     const planName = currentUser.role === 'admin'
          ? 'Super Admin'
          : isDemoUser(currentUser)
               ? 'Demo rejim'
               : currentUser.plan === 'free'
                    ? "Tekin tarif (0 so'm)"
                    : `Pro tarif (${currentUser.subExpiresAt} gacha)`;

     return `
          <div class="card">
               <div class="card-header">
                    <h3>👤 Shaxsiy profil ma'lumotlari</h3>
                    <span class="badge badge-paid">${escapeHtml(planName)}</span>
               </div>
               <form onsubmit="saveProfileInfo(event)" class="form-grid-2">
                    <div class="form-group">
                         <label for="profShopName">Do'kon nomi</label>
                         <input type="text" id="profShopName" class="form-control" value="${escapeHtml(currentUser.shopName || '')}" required>
                    </div>
                    <div class="form-group">
                         <label for="profFullName">To'liq ism (F.I.SH)</label>
                         <input type="text" id="profFullName" class="form-control" value="${escapeHtml(currentUser.fullName || '')}" required>
                    </div>
                    <div class="form-group">
                         <label for="profEmail">Elektron pochta</label>
                         <input type="email" id="profEmail" class="form-control" value="${escapeHtml(currentUser.email || '')}">
                    </div>
                    <div class="form-group">
                         <label for="profPhone">Telefon raqami</label>
                         <input type="text" id="profPhone" class="form-control" value="${escapeHtml(currentUser.phone || '')}" required>
                    </div>
                    <div class="form-group form-align-end">
                         <button type="submit" class="btn btn-primary btn-block">Profilni saqlash</button>
                    </div>
               </form>
          </div>

          <div class="card">
               <div class="card-header">
                    <h3>🔒 Parolni o'zgartirish</h3>
               </div>
               <form onsubmit="changeUserPassword(event)" class="form-grid-2">
                    <div class="form-group">
                         <label for="oldPassInput">Joriy parol</label>
                         <div class="password-wrap">
                              <input type="password" id="oldPassInput" class="form-control" required>
                              <button type="button" class="pw-toggle-btn" onclick="togglePasswordVisibility('oldPassInput', this)">👁️</button>
                         </div>
                    </div>
                    <div class="form-group">
                         <label for="newPassInput">Yangi parol (kamida 4 belgi)</label>
                         <div class="password-wrap">
                              <input type="password" id="newPassInput" class="form-control" minlength="4" required>
                              <button type="button" class="pw-toggle-btn" onclick="togglePasswordVisibility('newPassInput', this)">👁️</button>
                         </div>
                    </div>
                    <div class="form-group form-align-end">
                         <button type="submit" class="btn btn-success btn-block">Parolni yangilash</button>
                    </div>
               </form>
          </div>

          <div class="card">
               <div class="card-header">
                    <h3>📨 Yuborilgan to'lov so'rovlari (${myReqs.length} ta)</h3>
               </div>
               ${myReqs.length === 0
                    ? `<p class="text-muted-msg">Siz hali to'lov so'rovi yubormagansiz.</p>`
                    : `<div class="table-responsive"><table><thead><tr><th>Sana</th><th>Tarif</th><th>Summa</th><th>Chek / Izoh</th><th>Holat</th></tr></thead><tbody>${myReqs.map(r => {
                         const stBadge = r.status === 'approved'
                              ? '<span class="badge badge-paid">Tasdiqlangan</span>'
                              : r.status === 'rejected'
                                   ? '<span class="badge badge-overdue">Rad etilgan</span>'
                                   : '<span class="badge badge-taken">Kutilmoqda</span>';
                         return `<tr><td>${escapeHtml(r.date)}</td><td>${r.months} oy</td><td><strong>${Number(r.amount).toLocaleString('uz-UZ')} so'm</strong></td><td>${escapeHtml(r.proof)}</td><td>${stBadge}</td></tr>`;
                    }).join('')}</tbody></table></div>`}
          </div>
     `;
}

function saveProfileInfo(e) {
     e.preventDefault();
     if (isDemoUser(currentUser)) {
          showToast("Demo hisob ma'lumotlari o'zgartirilmaydi.");
          return;
     }
     const users = getUsers();
     const u = users.find(item => normalizeLogin(item.username) === normalizeLogin(currentUser.username));
     if (!u) return;

     u.shopName = document.getElementById('profShopName').value.trim();
     u.fullName = document.getElementById('profFullName').value.trim();
     u.email = document.getElementById('profEmail').value.trim().toLowerCase();
     u.phone = document.getElementById('profPhone').value.trim();
     saveUsers(users);
     currentUser = u;

     document.getElementById('currentUserFull').textContent = u.shopName || u.fullName;
     document.getElementById('currentUserLogin').textContent = (u.shopName ? u.fullName + ' · ' : '') + '@' + u.username;
     showToast("Profil ma'lumotlari saqlandi!");
}

function changeUserPassword(e) {
     e.preventDefault();
     if (isDemoUser(currentUser)) {
          showToast("Demo hisob parolini o'zgartirib bo'lmaydi.");
          return;
     }
     const oldP = document.getElementById('oldPassInput').value;
     const newP = document.getElementById('newPassInput').value;

     if (oldP !== currentUser.password) {
          showToast("Joriy parol noto'g'ri!");
          return;
     }

     const users = getUsers();
     const u = users.find(item => normalizeLogin(item.username) === normalizeLogin(currentUser.username));
     if (!u) return;

     u.password = newP;
     saveUsers(users);
     currentUser = u;
     document.getElementById('oldPassInput').value = '';
     document.getElementById('newPassInput').value = '';
     showToast("Parol muvaffaqiyatli yangilandi!");
}

// --- ADMIN PANEL VIEW ---
function renderAdminPanelHTML() {
     const users = getUsers().filter(u => u.role !== 'admin');
     const reqs = getPayRequests();
     const settings = getSettings();

     return `
          <div class="card">
               <div class="card-header">
                    <h3>💳 Tarif, Karta va EmailJS sozlamalari</h3>
               </div>
               <form onsubmit="saveAdminSettingsForm(event)" class="form-grid-2">
                    <div class="form-group">
                         <label for="setMonthlyPrice">Oylik Pro narxi (so'm)</label>
                         <input type="number" id="setMonthlyPrice" class="form-control" value="${settings.monthlyPrice}" required>
                    </div>
                    <div class="form-group">
                         <label for="setFreeLimit">Tekin tarif qarz limiti (ta)</label>
                         <input type="number" id="setFreeLimit" class="form-control" min="1" value="${settings.freeDebtLimit}" required>
                    </div>
                    <div class="form-group">
                         <label for="setTrialDays">Pro sinov muddati (kun)</label>
                         <input type="number" id="setTrialDays" class="form-control" value="${settings.trialDays}" required>
                    </div>
                    <div class="form-group">
                         <label for="setCardNumber">Karta raqami</label>
                         <input type="text" id="setCardNumber" class="form-control" value="${escapeHtml(settings.cardNumber)}" required>
                    </div>
                    <div class="form-group">
                         <label for="setCardHolder">Karta egasi F.I.SH</label>
                         <input type="text" id="setCardHolder" class="form-control" value="${escapeHtml(settings.cardHolder)}" required>
                    </div>
                    <div class="form-group">
                         <label for="setAdminTg">Admin Telegram manzili</label>
                         <input type="text" id="setAdminTg" class="form-control" value="${escapeHtml(settings.adminTelegram)}" required>
                    </div>
                    <div class="form-group">
                         <label for="setDisc3">3 oylik chegirma (%)</label>
                         <input type="number" min="0" max="90" id="setDisc3" class="form-control" value="${settings.discount3}" required>
                    </div>
                    <div class="form-group">
                         <label for="setDisc6">6 oylik chegirma (%)</label>
                         <input type="number" min="0" max="90" id="setDisc6" class="form-control" value="${settings.discount6}" required>
                    </div>
                    <div class="form-group">
                         <label for="setDisc12">12 oylik chegirma (%)</label>
                         <input type="number" min="0" max="90" id="setDisc12" class="form-control" value="${settings.discount12}" required>
                    </div>
                    <div class="form-group">
                         <label for="setEmailService">EmailJS Service ID</label>
                         <input type="text" id="setEmailService" class="form-control" value="${escapeHtml(settings.emailjsServiceId || '')}">
                    </div>
                    <div class="form-group">
                         <label for="setEmailTemplate">EmailJS Template ID</label>
                         <input type="text" id="setEmailTemplate" class="form-control" value="${escapeHtml(settings.emailjsTemplateId || '')}">
                    </div>
                    <div class="form-group">
                         <label for="setEmailPublic">EmailJS Public Key</label>
                         <input type="text" id="setEmailPublic" class="form-control" value="${escapeHtml(settings.emailjsPublicKey || '')}">
                    </div>
                    <div class="form-group">
                         <label for="setClickService">Click Service ID (ixtiyoriy)</label>
                         <input type="text" id="setClickService" class="form-control" value="${escapeHtml(settings.clickServiceId || '')}">
                    </div>
                    <div class="form-group">
                         <label for="setClickMerchant">Click Merchant ID (ixtiyoriy)</label>
                         <input type="text" id="setClickMerchant" class="form-control" value="${escapeHtml(settings.clickMerchantId || '')}">
                    </div>
                    <div class="form-group form-align-end">
                         <button type="submit" class="btn btn-primary btn-block">Sozlamalarni saqlash</button>
                    </div>
               </form>
          </div>

          <div class="card">
               <div class="card-header">
                    <h3>📩 Kelib tushgan to'lov so'rovlari (${reqs.filter(r => r.status === 'pending').length} ta yangi)</h3>
               </div>
               ${reqs.length === 0
                    ? `<p class="text-muted-msg">Hozircha to'lov so'rovlari yo'q.</p>`
                    : `<div class="table-responsive"><table><thead><tr><th>Foydalanuvchi</th><th>Tarif</th><th>Summa</th><th>Chek / Izoh</th><th>Sana</th><th>Holat / Amal</th></tr></thead><tbody>${reqs.map(r => `
                         <tr>
                              <td><strong>${escapeHtml(r.shopName ? '🏪 ' + r.shopName : r.fullName)}</strong><div class="td-sub">${r.shopName ? escapeHtml(r.fullName) + ' · ' : ''}@${escapeHtml(r.username)} (${escapeHtml(r.phone)})</div></td>
                              <td>${r.months} oy (${r.months * 30} kun)</td>
                              <td><strong>${Number(r.amount).toLocaleString('uz-UZ')} so'm</strong></td>
                              <td>${escapeHtml(r.proof)}</td>
                              <td>${escapeHtml(r.date)}</td>
                              <td>
                                   ${r.status === 'pending'
                                        ? `<div class="row-actions"><button type="button" class="btn btn-sm btn-success" onclick="approvePaymentReq('${r.id}')">✅ Tasdiqlash</button><button type="button" class="btn btn-sm btn-danger" onclick="rejectPaymentReq('${r.id}')">✕ Rad etish</button></div>`
                                        : r.status === 'approved'
                                             ? '<span class="badge badge-paid">Tasdiqlangan</span>'
                                             : '<span class="badge badge-overdue">Rad etilgan</span>'}
                              </td>
                         </tr>
                    `).join('')}</tbody></table></div>`}
          </div>

          <div class="card">
               <div class="card-header">
                    <h3>👥 Barcha foydalanuvchilar (${users.length} ta)</h3>
               </div>
               <div class="table-responsive"><table><thead><tr><th>Do'kon / Foydalanuvchi</th><th>Email / Telefon</th><th>Tarif va Muddat</th><th>Boshqarish</th></tr></thead><tbody>${users.map(u => {
                    const active = isSubscriptionActive(u);
                    const days = getRemainingSubDays(u);
                    let statusBadge = '';
                    if (isDemoUser(u)) {
                         statusBadge = '<span class="badge badge-given">Demo hisob</span>';
                    } else if (u.plan === 'free') {
                         statusBadge = '<span class="badge badge-paid">🆓 Tekin tarif</span>';
                    } else if (active) {
                         statusBadge = `<span class="badge badge-paid">Pro faol (${days} kun qoldi · ${u.subExpiresAt})</span>`;
                    } else {
                         statusBadge = `<span class="badge badge-overdue">Bloklangan (${u.subExpiresAt || '-'})</span>`;
                    }

                    return `
                         <tr>
                              <td><strong>${u.shopName ? '🏪 ' + escapeHtml(u.shopName) : escapeHtml(u.fullName)}</strong><div class="td-sub">${u.shopName ? escapeHtml(u.fullName) + ' · ' : ''}@${escapeHtml(u.username)}</div></td>
                              <td><div>${escapeHtml(u.email || '-')}</div><div class="td-sub">${escapeHtml(u.phone || '-')}</div></td>
                              <td>${statusBadge}</td>
                              <td>
                                   <div class="row-actions">
                                        <button type="button" class="btn btn-sm btn-primary js-admin-user-modal" data-username="${escapeHtml(u.username)}">⚙️ Tarif / Muddat</button>
                                        ${isDemoUser(u) ? '' : `<button type="button" class="btn btn-sm btn-danger js-admin-user-delete" data-username="${escapeHtml(u.username)}">🗑️ O'chirish</button>`}
                                   </div>
                              </td>
                         </tr>
                    `;
               }).join('')}</tbody></table></div>
          </div>
     `;
}

function saveAdminSettingsForm(e) {
     e.preventDefault();
     saveSettings({
          monthlyPrice: Number(document.getElementById('setMonthlyPrice').value),
          freeDebtLimit: Number(document.getElementById('setFreeLimit').value),
          trialDays: Number(document.getElementById('setTrialDays').value),
          cardNumber: document.getElementById('setCardNumber').value.trim(),
          cardHolder: document.getElementById('setCardHolder').value.trim(),
          adminTelegram: document.getElementById('setAdminTg').value.trim(),
          discount3: Number(document.getElementById('setDisc3').value),
          discount6: Number(document.getElementById('setDisc6').value),
          discount12: Number(document.getElementById('setDisc12').value),
          emailjsServiceId: document.getElementById('setEmailService').value.trim(),
          emailjsTemplateId: document.getElementById('setEmailTemplate').value.trim(),
          emailjsPublicKey: document.getElementById('setEmailPublic').value.trim(),
          clickServiceId: document.getElementById('setClickService').value.trim(),
          clickMerchantId: document.getElementById('setClickMerchant').value.trim()
     });
     showToast("Admin sozlamalari saqlandi!");
}

function approvePaymentReq(reqId) {
     const reqs = getPayRequests();
     const req = reqs.find(r => r.id === reqId);
     if (!req) return;

     const users = getUsers();
     const user = users.find(u => normalizeLogin(u.username) === normalizeLogin(req.username));
     if (user) {
          const today = getTodayStr(0);
          const currentExp = parseLocalDate(user.subExpiresAt);
          const todayDate = parseLocalDate(today);
          const baseDate = (user.plan === 'pro' && currentExp && currentExp > todayDate) ? currentExp : todayDate;
          baseDate.setDate(baseDate.getDate() + (req.months * 30));
          user.plan = 'pro';
          user.subExpiresAt = formatLocalDate(baseDate);
          saveUsers(users);
     }

     req.status = 'approved';
     savePayRequests(reqs);
     updateBadges();
     renderPage();
     showToast(`@${req.username} Pro obunasi ${req.months} oyga uzaytirildi!`);
}

function rejectPaymentReq(reqId) {
     const reqs = getPayRequests();
     const req = reqs.find(r => r.id === reqId);
     if (!req) return;
     req.status = 'rejected';
     savePayRequests(reqs);
     updateBadges();
     renderPage();
     showToast("So'rov rad etildi");
}

function adminDeleteUser(username) {
     if (!currentUser || currentUser.role !== 'admin') return;
     const target = normalizeLogin(username);
     const u = getUsers().find(item => normalizeLogin(item.username) === target);
     if (!u || u.role === 'admin' || isDemoUser(u)) return;
     const label = (u.shopName ? u.shopName + ' (' + u.fullName + ')' : u.fullName) + ' (@' + u.username + ')';
     askConfirm(label + " foydalanuvchisini o'chirmoqchimisiz? Uning barcha qarz yozuvlari va to'lov so'rovlari ham o'chiriladi.", () => {
          saveUsers(getUsers().filter(item => normalizeLogin(item.username) !== target));
          localStorage.removeItem('qd_debts_' + target);
          savePayRequests(getPayRequests().filter(r => normalizeLogin(r.username) !== target));
          renderPage();
          showToast("Foydalanuvchi o'chirildi: @" + u.username);
     });
}

function openAdminSubModal(username) {
     const u = getUsers().find(item => normalizeLogin(item.username) === normalizeLogin(username));
     if (!u) return;
     document.getElementById('adminTargetUser').value = u.username;
     document.getElementById('adminTargetInfo').innerHTML = `
          <strong>${escapeHtml(u.shopName ? u.shopName + ' — ' + u.fullName : u.fullName)}</strong> (@${escapeHtml(u.username)})<br>
          Joriy tarif: <strong>${u.plan === 'free' ? 'Tekin' : 'Pro'}</strong> · Muddat: <strong>${u.subExpiresAt || '-'}</strong>
     `;
     document.getElementById('adminNewExpiryDate').value = u.subExpiresAt >= getTodayStr(0) ? u.subExpiresAt : getTodayStr(30);
     document.getElementById('adminSubModal').classList.add('open');
}

function quickExtendDays(days) {
     const username = document.getElementById('adminTargetUser').value;
     const u = getUsers().find(item => normalizeLogin(item.username) === normalizeLogin(username));
     if (!u) return;
     const today = parseLocalDate(getTodayStr(0));
     const currentExp = parseLocalDate(u.subExpiresAt);
     const base = (u.plan === 'pro' && currentExp && currentExp > today) ? currentExp : today;
     base.setDate(base.getDate() + days);
     document.getElementById('adminNewExpiryDate').value = formatLocalDate(base);
}

function quickSetFreePlan() {
     const username = document.getElementById('adminTargetUser').value;
     const users = getUsers();
     const u = users.find(item => normalizeLogin(item.username) === normalizeLogin(username));
     if (!u) return;
     u.plan = 'free';
     u.subExpiresAt = '2099-12-31';
     saveUsers(users);
     closeModal('adminSubModal');
     renderPage();
     showToast(`@${username} Tekin tarifga o'tkazildi.`);
}

function quickBlockUser() {
     document.getElementById('adminNewExpiryDate').value = getTodayStr(-1);
}

function saveAdminSubChange(e) {
     e.preventDefault();
     const username = document.getElementById('adminTargetUser').value;
     const newDate = document.getElementById('adminNewExpiryDate').value;
     const users = getUsers();
     const u = users.find(item => normalizeLogin(item.username) === normalizeLogin(username));
     if (u) {
          u.plan = 'pro';
          u.subExpiresAt = newDate;
          saveUsers(users);
     }
     closeModal('adminSubModal');
     renderPage();
     showToast(`@${username} uchun Pro muddat saqlandi: ${newDate}`);
}

// --- DASHBOARD & DEBT VIEWS ---
function renderDashboardHTML() {
     const debts = getDebts();
     const currencies = ['UZS', 'USD', 'EUR', 'RUB'];

     const calcRemaining = (type, curr) => debts
          .filter(d => d.type === type && d.currency === curr && getDebtStatus(d) !== 'paid')
          .reduce((acc, d) => acc + (Number(d.amount || 0) - Number(d.paid || 0)), 0);

     const calcOverdue = (curr) => debts
          .filter(d => d.currency === curr && getDebtStatus(d) === 'overdue')
          .reduce((acc, d) => acc + (Number(d.amount || 0) - Number(d.paid || 0)), 0);

     const formatMultiCurr = (fn) => {
          const parts = currencies
               .map(c => ({ c, val: fn(c) }))
               .filter(item => item.val > 0)
               .map(item => formatMoney(item.val, item.c));
          return parts.length ? parts.join(' + ') : '0 UZS';
     };

     const overdueList = debts.filter(d => getDebtStatus(d) === 'overdue');

     return `
          <div class="stats-grid">
               <div class="stat-card info-border">
                    <div class="stat-label">OLINISHI KERAK (BERILGAN QARZLAR)</div>
                    <div class="stat-value info">${formatMultiCurr(c => calcRemaining('given', c))}</div>
                    <div class="stat-sub">Faol berilgan qarzlar qoldig'i</div>
               </div>
               <div class="stat-card warning-border">
                    <div class="stat-label">BERILISHI KERAK (OLINGAN QARZLAR)</div>
                    <div class="stat-value warning">${formatMultiCurr(c => calcRemaining('taken', c))}</div>
                    <div class="stat-sub">Faol olingan qarzlar qoldig'i</div>
               </div>
               <div class="stat-card danger-border">
                    <div class="stat-label">MUDDATI O'TGAN QARZLAR</div>
                    <div class="stat-value danger">${formatMultiCurr(c => calcOverdue(c))}</div>
                    <div class="stat-sub">${overdueList.length} ta kechikkan bitim</div>
               </div>
               <div class="stat-card success-border">
                    <div class="stat-label">JAMI YOPILGAN BITIMLAR</div>
                    <div class="stat-value success">${debts.filter(d => getDebtStatus(d) === 'paid').length} ta</div>
                    <div class="stat-sub">Jami ${debts.length} ta yozuvdan</div>
               </div>
          </div>

          <div class="card">
               <div class="card-header">
                    <h3>⚠️ Diqqat talab: Muddati o'tgan qarzlar</h3>
                    <button type="button" class="btn btn-sm btn-outline" onclick="navigate('overdue')">Barchasini ko'rish →</button>
               </div>
               ${overdueList.length === 0
                    ? `<p class="text-muted-msg">Hozircha muddati o'tgan qarzlar yo'q. Ajoyib!</p>`
                    : buildDebtTable(overdueList)}
          </div>
     `;
}

function renderDebtListHTML(mode) {
     let debts = getDebts();
     if (mode === 'given') debts = debts.filter(d => d.type === 'given');
     if (mode === 'taken') debts = debts.filter(d => d.type === 'taken');
     if (mode === 'overdue') debts = debts.filter(d => getDebtStatus(d) === 'overdue');

     const filtered = debts.filter(d => {
          const q = filterSearch.toLowerCase();
          const matchText = !q ||
               String(d.personName || '').toLowerCase().includes(q) ||
               (d.phone && String(d.phone).toLowerCase().includes(q)) ||
               (d.note && String(d.note).toLowerCase().includes(q));
          const matchCurr = filterCurrency === 'ALL' || d.currency === filterCurrency;
          const st = getDebtStatus(d);
          const matchStatus = filterStatus === 'ALL' || st === filterStatus;
          return matchText && matchCurr && matchStatus;
     });

     return `
          <div class="card">
               <div class="filters-bar">
                    <input type="text" class="form-control" placeholder="Qidirish (ism, tel, izoh)..." data-sk="s1" value="${escapeHtml(filterSearch)}" oninput="onSearchInput(this)">
                    <select class="form-control" onchange="filterCurrency = this.value; renderPage();">
                         <option value="ALL" ${filterCurrency === 'ALL' ? 'selected' : ''}>Barcha valyutalar</option>
                         <option value="UZS" ${filterCurrency === 'UZS' ? 'selected' : ''}>UZS (So'm)</option>
                         <option value="USD" ${filterCurrency === 'USD' ? 'selected' : ''}>USD ($)</option>
                         <option value="EUR" ${filterCurrency === 'EUR' ? 'selected' : ''}>EUR (€)</option>
                         <option value="RUB" ${filterCurrency === 'RUB' ? 'selected' : ''}>RUB (₽)</option>
                    </select>
                    ${mode !== 'overdue' ? `
                    <select class="form-control" onchange="filterStatus = this.value; renderPage();">
                         <option value="ALL" ${filterStatus === 'ALL' ? 'selected' : ''}>Barcha holatlar</option>
                         <option value="active" ${filterStatus === 'active' ? 'selected' : ''}>Faol (Jarayonda)</option>
                         <option value="overdue" ${filterStatus === 'overdue' ? 'selected' : ''}>Muddati o'tgan</option>
                         <option value="paid" ${filterStatus === 'paid' ? 'selected' : ''}>To'liq yopilgan</option>
                    </select>` : ''}
               </div>
               ${filtered.length === 0
                    ? `<p class="text-muted-msg">Mos keluvchi ma'lumot topilmadi.</p>`
                    : buildDebtTable(filtered)}
          </div>
     `;
}

function buildDebtTable(list) {
     return `
          <div class="table-responsive">
               <table>
                    <thead>
                         <tr>
                              <th>Qarzdor / Shaxs</th>
                              <th>Turi</th>
                              <th>Umumiy summa</th>
                              <th>To'langan</th>
                              <th>Qoldiq</th>
                              <th>Muddat</th>
                              <th>Holat</th>
                              <th>Amallar</th>
                         </tr>
                    </thead>
                    <tbody>
                         ${list.map(d => {
                              const rem = Math.max(0, Number(d.amount || 0) - Number(d.paid || 0));
                              const status = getDebtStatus(d);
                              const typeBadge = d.type === 'given'
                                   ? '<span class="badge badge-given">Berilgan (Olinadi)</span>'
                                   : '<span class="badge badge-taken">Olingan (Beriladi)</span>';
                              let statusBadge = '<span class="badge badge-given">Faol</span>';
                              if (status === 'paid') statusBadge = '<span class="badge badge-paid">Yopilgan</span>';
                              if (status === 'overdue') statusBadge = `<span class="badge badge-overdue">Muddati o'tgan</span>`;

                              return `
                                   <tr>
                                        <td>
                                             <a class="person-link js-person-link" data-person="${escapeHtml(d.personName)}">${escapeHtml(d.personName)}</a>
                                             <div class="td-sub">${escapeHtml(d.phone || '')}</div>
                                        </td>
                                        <td>${typeBadge}</td>
                                        <td><strong>${formatMoney(d.amount, d.currency)}</strong></td>
                                        <td class="td-paid">${formatMoney(d.paid, d.currency)}</td>
                                        <td class="${rem > 0 ? 'td-rem-active' : 'td-rem-zero'}">${formatMoney(rem, d.currency)}</td>
                                        <td>
                                             <div>${escapeHtml(d.dueDate || '')}</div>
                                             <div class="td-sub">Boshlandi: ${escapeHtml(d.startDate || '')}</div>
                                        </td>
                                        <td>${statusBadge}</td>
                                        <td>
                                             <div class="row-actions">
                                                  ${rem > 0 ? `<button type="button" class="btn btn-sm btn-success js-pay-debt" data-id="${escapeHtml(d.id)}" title="To'lov qo'shish">+ To'lov</button>` : ''}
                                                  <button type="button" class="btn btn-sm btn-outline js-edit-debt" data-id="${escapeHtml(d.id)}" title="Tahrirlash">✏️</button>
                                                  <button type="button" class="btn btn-sm btn-danger js-delete-debt" data-id="${escapeHtml(d.id)}" title="O'chirish">🗑️</button>
                                             </div>
                                        </td>
                                   </tr>
                              `;
                         }).join('')}
                    </tbody>
               </table>
          </div>
     `;
}

function renderDebtorsDirectoryHTML() {
     const debts = getDebts();
     const map = new Map();

     debts.forEach(d => {
          const cleanName = String(d.personName || '').trim();
          const key = cleanName.toLowerCase();
          if (!key) return;
          if (!map.has(key)) {
               map.set(key, { name: cleanName, phone: d.phone, address: d.address, items: [] });
          }
          map.get(key).items.push(d);
     });

     const people = Array.from(map.values()).filter(p =>
          !filterSearch ||
          p.name.toLowerCase().includes(filterSearch.toLowerCase()) ||
          (p.phone && String(p.phone).includes(filterSearch))
     );

     return `
          <div class="filters-bar">
               <input type="text" class="form-control search-wide" placeholder="Qarzdor ismi yoki raqami bo'yicha qidirish..." data-sk="s2" value="${escapeHtml(filterSearch)}" oninput="onSearchInput(this)">
          </div>
          <div class="debtors-grid">
               ${people.length === 0
                    ? `<p class="text-muted-msg">Hali birorta qarzdor kiritilmagan.</p>`
                    : people.map(p => {
                         const overdueCount = p.items.filter(i => getDebtStatus(i) === 'overdue').length;
                         const activeCount = p.items.filter(i => getDebtStatus(i) !== 'paid').length;
                         return `
                              <div class="debtor-card">
                                   <div class="debtor-card-top">
                                        <div>
                                             <h3 class="debtor-name">${escapeHtml(p.name)}</h3>
                                             <p class="debtor-phone">📞 ${escapeHtml(p.phone || 'Kiritilmagan')}</p>
                                        </div>
                                        ${overdueCount > 0 ? `<span class="badge badge-overdue">${overdueCount} kechikkan</span>` : ''}
                                   </div>
                                   <p class="debtor-address">📍 ${escapeHtml(p.address || "Manzil ko'rsatilmagan")}</p>
                                   <div class="debtor-card-footer">
                                        <span class="debtor-count">Jami bitim: ${p.items.length} ta (${activeCount} faol)</span>
                                        <button type="button" class="btn btn-sm btn-primary js-person-link" data-person="${escapeHtml(p.name)}">Profilni ochish →</button>
                                   </div>
                              </div>
                         `;
                    }).join('')}
          </div>
     `;
}

function renderPersonDetailHTML(personName) {
     const debts = getDebts().filter(d => String(d.personName || '').trim().toLowerCase() === String(personName || '').trim().toLowerCase());
     if (debts.length === 0) {
          return `<div class="card"><p class="text-muted-msg">Ma'lumot topilmadi.</p><button type="button" class="btn btn-outline mt-10" onclick="navigate('debtors')">← Orqaga</button></div>`;
     }

     const latest = debts[debts.length - 1];

     return `
          <div class="detail-toolbar">
               <button type="button" class="btn btn-outline btn-sm" onclick="navigate('debtors')">← Qarzdorlar ro'yxatiga qaytish</button>
               <button type="button" class="btn btn-primary btn-sm js-add-debt-person" data-person="${escapeHtml(latest.personName)}">+ Shu shaxsga yangi qarz qo'shish</button>
          </div>

          <div class="card">
               <h3>Shaxsiy ma'lumotlar va rekvizitlar</h3>
               <div class="profile-grid">
                    <div class="info-item"><small>To'liq ismi (F.I.SH)</small><strong>${escapeHtml(latest.personName)}</strong></div>
                    <div class="info-item"><small>Asosiy telefon</small><strong>${escapeHtml(latest.phone || '-')}</strong></div>
                    <div class="info-item"><small>Qo'shimcha aloqa / Telegram</small><strong>${escapeHtml(latest.altContact || '-')}</strong></div>
                    <div class="info-item"><small>Pasport / JSHSHIR</small><strong>${escapeHtml(latest.passport || '-')}</strong></div>
                    <div class="info-item"><small>Manzil</small><strong>${escapeHtml(latest.address || '-')}</strong></div>
                    <div class="info-item"><small>Kafil shaxs</small><strong>${escapeHtml(latest.guarantor || '-')}</strong></div>
               </div>
          </div>

          <div class="card">
               <div class="card-header"><h3>Barcha qarz bitimlari (${debts.length} ta)</h3></div>
               ${buildDebtTable(debts)}
          </div>

          <div class="card">
               <div class="card-header"><h3>To'lovlar (Bo'lib to'lash) tarixi</h3></div>
               ${renderPersonPaymentsHistory(debts)}
          </div>
     `;
}

function renderPersonPaymentsHistory(debts) {
     const allPayments = [];
     debts.forEach(d => {
          (d.payments || []).forEach(p => {
               allPayments.push({
                    ...p,
                    currency: d.currency,
                    debtType: d.type === 'given' ? 'Berilgan qarzdan' : 'Olingan qarzdan'
               });
          });
     });

     if (allPayments.length === 0) {
          return `<p class="text-muted-msg">Hali qisman yoki to'liq to'lovlar qayd etilmagan.</p>`;
     }

     return `
          <div class="table-responsive">
               <table>
                    <thead>
                         <tr>
                              <th>Sana</th>
                              <th>Yo'nalish</th>
                              <th>To'langan summa</th>
                              <th>Izoh</th>
                         </tr>
                    </thead>
                    <tbody>
                         ${allPayments.map(p => `
                              <tr>
                                   <td>${escapeHtml(p.date || '')}</td>
                                   <td>${escapeHtml(p.debtType)}</td>
                                   <td class="td-paid">+${formatMoney(p.amount, p.currency)}</td>
                                   <td>${escapeHtml(p.note || '-')}</td>
                              </tr>
                         `).join('')}
                    </tbody>
               </table>
          </div>
     `;
}

function openDebtModal(debtId = null) {
     const debts = getDebts();
     if (!debtId && !canAddMoreDebts(currentUser, debts.length)) {
          const limit = Number(getSettings().freeDebtLimit) || 15;
          showToast(`Tekin tarif limiti (${limit} ta qarz) to'lgan! Ko'proq qarz yozish uchun Pro tarifga o'ting.`);
          navigate('plans');
          return;
     }

     const form = document.getElementById('debtForm');
     form.reset();
     document.getElementById('debtId').value = '';
     populatePeopleDatalist();
     document.getElementById('debtStartDate').value = getTodayStr(0);

     if (debtId) {
          const d = debts.find(item => String(item.id) === String(debtId));
          if (!d) return;
          document.getElementById('debtModalTitle').textContent = "Qarz ma'lumotlarini tahrirlash";
          document.getElementById('debtId').value = d.id;
          document.getElementById('debtType').value = d.type;
          document.getElementById('personName').value = d.personName;
          document.getElementById('personPhone').value = d.phone || '';
          document.getElementById('personAltContact').value = d.altContact || '';
          document.getElementById('personPassport').value = d.passport || '';
          document.getElementById('personAddress').value = d.address || '';
          document.getElementById('personGuarantor').value = d.guarantor || '';
          document.getElementById('debtCurrency').value = d.currency;
          document.getElementById('debtAmount').value = d.amount;
          document.getElementById('debtPaid').value = d.paid;
          document.getElementById('debtStartDate').value = d.startDate;
          document.getElementById('debtDueDate').value = d.dueDate;
          document.getElementById('debtNote').value = d.note || '';
     } else {
          document.getElementById('debtModalTitle').textContent = "Yangi qarz yozish";
          if (currentPage === 'taken') document.getElementById('debtType').value = 'taken';
     }

     document.getElementById('debtModal').classList.add('open');
}

function openDebtModalForPerson(name) {
     openDebtModal();
     if (!document.getElementById('debtModal').classList.contains('open')) return;
     document.getElementById('personName').value = name;
     autofillPersonDetails();
}

function populatePeopleDatalist() {
     const dl = document.getElementById('existingPeople');
     const names = [...new Set(getDebts().map(d => d.personName).filter(Boolean))];
     dl.innerHTML = names.map(n => `<option value="${escapeHtml(n)}">`).join('');
}

function autofillPersonDetails() {
     const name = document.getElementById('personName').value.trim().toLowerCase();
     const match = getDebts().slice().reverse().find(d => String(d.personName || '').trim().toLowerCase() === name);
     if (match) {
          document.getElementById('personPhone').value = match.phone || '';
          document.getElementById('personAltContact').value = match.altContact || '';
          document.getElementById('personPassport').value = match.passport || '';
          document.getElementById('personAddress').value = match.address || '';
          document.getElementById('personGuarantor').value = match.guarantor || '';
     }
}

function saveDebt(e) {
     e.preventDefault();
     const debts = getDebts().slice();
     const id = document.getElementById('debtId').value;
     const amount = parseFloat(document.getElementById('debtAmount').value);
     const paid = parseFloat(document.getElementById('debtPaid').value || 0);

     if (paid > amount) {
          showToast("To'langan summa umumiy qarz summasidan katta bo'lishi mumkin emas!");
          return;
     }

     const payload = {
          id: id || 'debt_' + Date.now(),
          type: document.getElementById('debtType').value,
          personName: document.getElementById('personName').value.trim(),
          phone: document.getElementById('personPhone').value.trim(),
          altContact: document.getElementById('personAltContact').value.trim(),
          passport: document.getElementById('personPassport').value.trim(),
          address: document.getElementById('personAddress').value.trim(),
          guarantor: document.getElementById('personGuarantor').value.trim(),
          currency: document.getElementById('debtCurrency').value,
          amount,
          paid,
          startDate: document.getElementById('debtStartDate').value,
          dueDate: document.getElementById('debtDueDate').value,
          note: document.getElementById('debtNote').value.trim(),
          payments: []
     };

     if (id) {
          const idx = debts.findIndex(d => String(d.id) === String(id));
          if (idx !== -1) {
               const existingPayments = Array.isArray(debts[idx].payments) ? debts[idx].payments.slice() : [];
               const prevPaid = Number(debts[idx].paid || 0);
               if (Math.abs(paid - prevPaid) > 0.0001) {
                    const diff = Number((paid - prevPaid).toFixed(2));
                    existingPayments.push({
                         date: getTodayStr(0),
                         amount: diff,
                         note: diff > 0 ? "Tahrirlash orqali to'lov qo'shildi" : "Tahrirlash orqali to'lov tuzatildi"
                    });
               }
               payload.payments = existingPayments;
               debts[idx] = payload;
          }
     } else {
          if (!canAddMoreDebts(currentUser, debts.length)) {
               const limit = Number(getSettings().freeDebtLimit) || 15;
               showToast(`Tekin tarif limiti (${limit} ta qarz) to'lgan!`);
               closeModal('debtModal');
               navigate('plans');
               return;
          }
          if (paid > 0) {
               payload.payments.push({ date: payload.startDate, amount: paid, note: "Boshlang'ich to'lov" });
          }
          debts.unshift(payload);
     }

     saveDebts(debts);
     closeModal('debtModal');
     renderPage();
     showToast("Qarz ma'lumotlari saqlandi!");
}

function askConfirm(message, onYes) {
     const old = document.getElementById('confirmModal');
     if (old) old.remove();
     const m = document.createElement('div');
     m.className = 'modal-backdrop open';
     m.id = 'confirmModal';
     m.innerHTML = `
          <div class="modal modal-confirm">
               <div class="confirm-icon">🗑️</div>
               <h3 class="confirm-title">O'chirishni tasdiqlang</h3>
               <p class="confirm-msg"></p>
               <div class="confirm-actions">
                    <button type="button" class="btn btn-outline btn-block" id="cfNo">Bekor</button>
                    <button type="button" class="btn btn-danger btn-block" id="cfYes">Ha, o'chirish</button>
               </div>
          </div>
     `;
     m.querySelector('p').textContent = message;
     document.body.appendChild(m);
     m.querySelector('#cfNo').onclick = () => m.remove();
     m.onclick = (e) => {
          if (e.target === m) m.remove();
     };
     m.querySelector('#cfYes').onclick = () => {
          m.remove();
          onYes();
     };
}

function deleteDebt(id) {
     askConfirm("Haqiqatan ham ushbu qarz yozuvini o'chirmoqchimisiz? Bu amalni qaytarib bo'lmaydi.", () => {
          const debts = getDebts().filter(d => String(d.id) !== String(id));
          saveDebts(debts);
          renderPage();
          showToast("Yozuv o'chirildi");
     });
}

function openPaymentModal(id) {
     const d = getDebts().find(item => String(item.id) === String(id));
     if (!d) return;
     const rem = Math.max(0, Number(d.amount || 0) - Number(d.paid || 0));
     document.getElementById('payDebtId').value = d.id;
     document.getElementById('payAmount').max = rem;
     document.getElementById('payAmount').value = rem;
     document.getElementById('payDate').value = getTodayStr(0);
     document.getElementById('payNote').value = '';
     document.getElementById('payDebtSummary').innerHTML = `
          <strong>${escapeHtml(d.personName)}</strong><br>
          Qolgan qarz: <strong class="td-rem-active">${formatMoney(rem, d.currency)}</strong>
     `;
     document.getElementById('paymentModal').classList.add('open');
}

function submitPayment(e) {
     e.preventDefault();
     const id = document.getElementById('payDebtId').value;
     const payAmt = parseFloat(document.getElementById('payAmount').value);
     const payDate = document.getElementById('payDate').value;
     const payNote = document.getElementById('payNote').value.trim();

     const debts = getDebts().slice();
     const d = debts.find(item => String(item.id) === String(id));
     if (!d) return;

     const rem = Number(d.amount || 0) - Number(d.paid || 0);
     if (payAmt <= 0 || payAmt > rem + 0.0001) {
          showToast("To'lov summasi qoldiqdan oshmasligi kerak!");
          return;
     }

     d.paid = Number((Number(d.paid || 0) + payAmt).toFixed(2));
     d.payments = Array.isArray(d.payments) ? d.payments : [];
     d.payments.push({ date: payDate, amount: payAmt, note: payNote || "Qisman to'lov" });

     saveDebts(debts);
     closeModal('paymentModal');
     renderPage();
     showToast("To'lov muvaffaqiyatli qo'shildi!");
}

function closeModal(modalId) {
     document.getElementById(modalId).classList.remove('open');
}

function exportJSON() {
     const data = JSON.stringify(getDebts(), null, 2);
     const blob = new Blob([data], { type: 'application/json' });
     const url = URL.createObjectURL(blob);
     const a = document.createElement('a');
     a.href = url;
     a.download = `qarz-daftarim-${currentUser.username}-${getTodayStr(0)}.json`;
     a.click();
     URL.revokeObjectURL(url);
}

function sanitizeImportedDebt(raw, index) {
     if (!raw || typeof raw !== 'object') return null;
     const personName = String(raw.personName || '').trim();
     const amount = Number(raw.amount);
     if (!personName || !Number.isFinite(amount) || amount <= 0) return null;

     const type = raw.type === 'taken' ? 'taken' : 'given';
     const validCurr = ['UZS', 'USD', 'EUR', 'RUB'];
     const currency = validCurr.includes(raw.currency) ? raw.currency : 'UZS';
     const rawPaid = Number(raw.paid || 0);
     const paid = Number.isFinite(rawPaid) && rawPaid >= 0 ? Math.min(rawPaid, amount) : 0;

     const payments = Array.isArray(raw.payments)
          ? raw.payments
               .filter(p => p && Number.isFinite(Number(p.amount)) && Number(p.amount) > 0)
               .map(p => ({
                    date: String(p.date || getTodayStr(0)),
                    amount: Number(p.amount),
                    note: String(p.note || "Qisman to'lov")
               }))
          : [];

     return {
          id: String(raw.id || `imp_${Date.now()}_${index}`),
          type,
          personName,
          phone: String(raw.phone || ''),
          altContact: String(raw.altContact || ''),
          passport: String(raw.passport || ''),
          address: String(raw.address || ''),
          guarantor: String(raw.guarantor || ''),
          currency,
          amount,
          paid,
          startDate: String(raw.startDate || getTodayStr(0)),
          dueDate: String(raw.dueDate || getTodayStr(14)),
          note: String(raw.note || ''),
          payments
     };
}

function importJSON(e) {
     const file = e.target.files[0];
     if (!file) return;
     const reader = new FileReader();
     reader.onload = (ev) => {
          try {
               const parsed = JSON.parse(ev.target.result);
               if (!Array.isArray(parsed)) throw new Error("Noto'g'ri format");
               const cleaned = parsed.map(sanitizeImportedDebt).filter(Boolean);
               if (cleaned.length === 0 && parsed.length > 0) {
                    throw new Error("Yaroqli qarz yozuvlari topilmadi");
               }
               if (currentUser && currentUser.role !== 'admin' && !isDemoUser(currentUser) && currentUser.plan === 'free') {
                    const limit = Number(getSettings().freeDebtLimit) || 15;
                    if (cleaned.length > limit) {
                         showToast(`Tekin tarifda eng ko'pi bilan ${limit} ta qarz import qilish mumkin.`);
                         return;
                    }
               }
               saveDebts(cleaned);
               renderPage();
               showToast(`Ma'lumotlar tiklandi (${cleaned.length} ta yozuv)!`);
          } catch (_err) {
               showToast("Fayl formati noto'g'ri!");
          } finally {
               e.target.value = '';
          }
     };
     reader.readAsText(file);
}

function escapeHtml(str) {
     return String(str || '').replace(/[&<>"']/g, m => ({
          '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
     }[m]));
}