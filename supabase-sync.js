(function () {
     const SUPABASE_URL = 'https://ichuamzpsmdxgrvlbnaz.supabase.co';
     const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImljaHVhbXpwc21keGdydmxibmF6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTU5NzIwNjIsImV4cCI6MjExMTU0ODA2Mn0.RabKFA2npGbkroBKIpzagPt8x29N43wKi3tj3kUEfrY';

     if (!window.supabase) {
          console.error('Supabase SDK yuklanmagan! index.html ni tekshiring.');
          return;
     }

     const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

     function toDbUser(u) {
          return {
               username: normalizeLogin(u.username),
               shop_name: u.shopName || '',
               full_name: u.fullName || '',
               email: u.email || '',
               email_verified: !!u.emailVerified,
               phone: u.phone || '',
               password: u.password || '',
               role: u.role || 'user',
               plan: u.plan || 'free',
               sub_expires_at: u.subExpiresAt || '2099-12-31'
          };
     }

     function fromDbUser(row) {
          return {
               shopName: row.shop_name || '',
               fullName: row.full_name || '',
               email: row.email || '',
               emailVerified: !!row.email_verified,
               phone: row.phone || '',
               username: normalizeLogin(row.username),
               password: row.password || '',
               role: row.role || 'user',
               plan: row.plan || 'free',
               subExpiresAt: row.sub_expires_at || '2099-12-31'
          };
     }

     function toDbDebt(d, ownerUsername) {
          return {
               id: String(d.id),
               owner_username: normalizeLogin(ownerUsername),
               type: d.type,
               person_name: d.personName,
               phone: d.phone || '',
               alt_contact: d.altContact || '',
               passport: d.passport || '',
               address: d.address || '',
               guarantor: d.guarantor || '',
               currency: d.currency || 'UZS',
               amount: Number(d.amount || 0),
               paid: Number(d.paid || 0),
               start_date: d.startDate || '',
               due_date: d.dueDate || '',
               note: d.note || '',
               payments: Array.isArray(d.payments) ? d.payments : [],
               updated_at: new Date().toISOString()
          };
     }

     function fromDbDebt(row) {
          return {
               id: row.id,
               type: row.type,
               personName: row.person_name,
               phone: row.phone || '',
               altContact: row.alt_contact || '',
               passport: row.passport || '',
               address: row.address || '',
               guarantor: row.guarantor || '',
               currency: row.currency || 'UZS',
               amount: Number(row.amount || 0),
               paid: Number(row.paid || 0),
               startDate: row.start_date || '',
               dueDate: row.due_date || '',
               note: row.note || '',
               payments: Array.isArray(row.payments) ? row.payments : []
          };
     }

     async function refreshCloudUsers() {
          const { data, error } = await sb.from('app_users').select('*');
          if (error) {
               console.error('Supabase app_users read error:', error);
               return getUsers();
          }
          const cloudList = (data || []).map(fromDbUser);
          const localList = getUsers();
          const mergedMap = new Map();
          localList.forEach(u => mergedMap.set(normalizeLogin(u.username), u));
          cloudList.forEach(u => mergedMap.set(normalizeLogin(u.username), u));
          const merged = Array.from(mergedMap.values());
          localStorage.setItem(USERS_KEY, JSON.stringify(merged));
          return merged;
     }

     async function syncUsersToCloud(users) {
          const rows = (users || [])
               .filter(u => normalizeLogin(u.username) !== DEMO_LOGIN)
               .map(toDbUser);
          if (!rows.length) return;
          const { error } = await sb.from('app_users').upsert(rows, { onConflict: 'username' });
          if (error) {
               console.error('Supabase app_users write error:', error);
               showToast('Baza xatosi (user): ' + error.message);
          }
     }

     async function refreshCloudDebts(username) {
          if (!username) return [];
          const norm = normalizeLogin(username);
          if (norm === DEMO_LOGIN) return [];
          const { data, error } = await sb.from('debts').select('*').eq('owner_username', norm);
          if (error) {
               console.error('Supabase debts read error:', error);
               return JSON.parse(localStorage.getItem(`qd_debts_${norm}`) || '[]');
          }
          const list = (data || []).map(fromDbDebt);
          localStorage.setItem(`qd_debts_${norm}`, JSON.stringify(list));
          return list;
     }

     async function syncDebtsToCloud(username, debts) {
          const norm = normalizeLogin(username);
          if (!norm || norm === DEMO_LOGIN) return;

          const currentUserObj = getUsers().find(u => normalizeLogin(u.username) === norm);
          if (currentUserObj) {
               await sb.from('app_users').upsert(toDbUser(currentUserObj), { onConflict: 'username' });
          }

          const rows = (debts || []).map(d => toDbDebt(d, norm));
          const { data: existing, error: selErr } = await sb
               .from('debts')
               .select('id')
               .eq('owner_username', norm);

          if (selErr) {
               console.error('Supabase debts select error:', selErr);
               return;
          }

          const keepIds = new Set(rows.map(r => r.id));
          const toDelete = (existing || []).map(r => String(r.id)).filter(id => !keepIds.has(id));

          if (toDelete.length) {
               await sb.from('debts').delete().in('id', toDelete);
          }
          if (rows.length) {
               const { error: upErr } = await sb.from('debts').upsert(rows, { onConflict: 'id' });
               if (upErr) {
                    console.error('Supabase debts write error:', upErr);
                    showToast('Baza xatosi (qarz): ' + upErr.message);
               }
          }
     }

     const origSaveUsers = window.saveUsers;
     window.saveUsers = function (users) {
          origSaveUsers(users);
          syncUsersToCloud(users);
     };

     const origSaveDebts = window.saveDebts;
     window.saveDebts = function (debts) {
          origSaveDebts(debts);
          if (currentUser && !isDemoUser(currentUser)) {
               syncDebtsToCloud(currentUser.username, debts);
          }
     };

     window.handleLogin = async function (e) {
          if (e && e.preventDefault) e.preventDefault();
          const username = normalizeLogin(document.getElementById('loginUsername').value);
          const password = document.getElementById('loginPassword').value;
          const remember = document.getElementById('rememberMe').checked;

          const users = await refreshCloudUsers();
          const user = users.find(u => normalizeLogin(u.username) === username && u.password === password);
          if (!user) {
               showToast("Login yoki parol noto'g'ri!");
               return;
          }
          await refreshCloudDebts(user.username);
          completeLogin(user, remember);
     };

     const origEnterApp = window.enterApp;
     window.enterApp = async function (user) {
          if (user && !isDemoUser(user)) {
               await refreshCloudDebts(user.username);
          }
          origEnterApp(user);
          updateBadges();
          renderPage();
     };

     window.addEventListener('DOMContentLoaded', async () => {
          await syncUsersToCloud(getUsers());
          await refreshCloudUsers();
          const session = JSON.parse(localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY) || 'null');
          if (session && session.username && !currentUser) {
               const found = getUsers().find(u => normalizeLogin(u.username) === normalizeLogin(session.username));
               if (found) {
                    await refreshCloudDebts(found.username);
                    routeAfterAuth(found);
               }
          }
     });
})();
