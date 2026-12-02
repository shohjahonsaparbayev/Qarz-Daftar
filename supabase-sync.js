(function () {
     const SUPABASE_URL = 'https://ichuamzpsmdxggrvlbnaz.supabase.co';
     const SUPABASE_ANON_KEY = 'sb_publishable_uW7lOa0waATj6CEnH7Ckng_86mRhzY7';

     if (!window.supabase || !SUPABASE_ANON_KEY || SUPABASE_ANON_KEY.startsWith('YOUR_')) {
          return;
     }

     const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
     let cloudUsersCache = [];
     let cloudDebtsCache = [];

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
          if (error) return;
          cloudUsersCache = (data || []).map(fromDbUser);
          localStorage.setItem(USERS_KEY, JSON.stringify(cloudUsersCache));
     }

     async function refreshCloudDebts(username) {
          if (!username) return;
          const norm = normalizeLogin(username);
          if (norm === DEMO_LOGIN) return;
          const { data, error } = await sb.from('debts').select('*').eq('owner_username', norm);
          if (error) return;
          cloudDebtsCache = (data || []).map(fromDbDebt);
          localStorage.setItem(`qd_debts_${norm}`, JSON.stringify(cloudDebtsCache));
     }

     const origSaveUsers = window.saveUsers;
     window.saveUsers = function (users) {
          origSaveUsers(users);
          const rows = (users || []).filter(u => normalizeLogin(u.username) !== DEMO_LOGIN).map(toDbUser);
          if (rows.length) {
               sb.from('app_users').upsert(rows, { onConflict: 'username' }).then(() => {});
          }
     };

     const origSaveDebts = window.saveDebts;
     window.saveDebts = function (debts) {
          origSaveDebts(debts);
          if (!currentUser || isDemoUser(currentUser)) return;
          const norm = normalizeLogin(currentUser.username);
          cloudDebtsCache = debts;
          const rows = (debts || []).map(d => toDbDebt(d, norm));
          sb.from('debts').select('id').eq('owner_username', norm).then(({ data: existing }) => {
               const keepIds = new Set(rows.map(r => r.id));
               const toDelete = (existing || []).map(r => String(r.id)).filter(id => !keepIds.has(id));
               const ops = [];
               if (toDelete.length) ops.push(sb.from('debts').delete().in('id', toDelete));
               if (rows.length) ops.push(sb.from('debts').upsert(rows, { onConflict: 'id' }));
               Promise.all(ops).catch(() => {});
          });
     };

     const origEnterApp = window.enterApp;
     window.enterApp = async function (user) {
          origEnterApp(user);
          if (user && !isDemoUser(user)) {
               await refreshCloudDebts(user.username);
               updateBadges();
               renderPage();
          }
     };

     window.addEventListener('DOMContentLoaded', async () => {
          await refreshCloudUsers();
          const session = JSON.parse(localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY) || 'null');
          if (session && session.username && !currentUser) {
               const found = getUsers().find(u => normalizeLogin(u.username) === normalizeLogin(session.username));
               if (found) routeAfterAuth(found);
          }
     });
})();
