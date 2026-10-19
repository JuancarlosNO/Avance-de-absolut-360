/**
 * Absolut 360 — js/auth.js (Día 3–4)
 * Login, registro, sesión y UI de autenticación
 * Requiere: config.js, state.js, security.js
 */
// ============================================
// AUTH / ROLES
// ============================================
function isLoggedIn() { return !!currentUser; }
function isAdmin() { return currentUser && currentUser.role === 'admin'; }
function isClient() { return currentUser && currentUser.role === 'client'; }

function login(email, password) {
  if (typeof Validators !== 'undefined') {
    const ve = Validators.email(email);
    if (!ve.ok) return { ok: false, msg: ve.msg };
    email = ve.value;
    const vp = Validators.password(password, { min: 1 });
    if (!vp.ok) return { ok: false, msg: 'Ingresa tu contraseña' };
    password = vp.value;
  } else {
    email = String(email || '').trim().toLowerCase();
  }
  const user = users.find(u => u.email.toLowerCase() === email.toLowerCase());
  const passOk = user && (typeof verifyPassword === 'function'
    ? verifyPassword(password, user.password)
    : user.password === password);
  if (!user || !passOk) return { ok: false, msg: 'Email o contraseña incorrectos' };
  currentUser = {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone || '',
    address: user.address || '',
    points: user.points || 0,
    level: user.level || getUserLevel(user.points || 0).name
  };
  saveCurrentUser();
  updateAuthUI();
  if (typeof logActivity === 'function') logActivity('login', `Inicio de sesión: ${currentUser.name} (${currentUser.role})`);
  return { ok: true, user: currentUser };
}

function register(name, email, password, extra = {}) {
  if (typeof Validators !== 'undefined') {
    const vn = Validators.name(name);
    if (!vn.ok) return { ok: false, msg: vn.msg };
    const ve = Validators.email(email);
    if (!ve.ok) return { ok: false, msg: ve.msg };
    const vp = Validators.password(password, { min: 6 });
    if (!vp.ok) return { ok: false, msg: vp.msg };
    name = vn.value;
    email = ve.value;
    password = vp.value;
  } else {
    name = String(name || '').trim();
    email = String(email || '').trim().toLowerCase();
    if (password.length < 6) return { ok: false, msg: 'La contraseña debe tener al menos 6 caracteres' };
  }
  if (users.some(u => u.email.toLowerCase() === email.toLowerCase())) {
    return { ok: false, msg: 'Ese email ya está registrado' };
  }
  if (extra.requireTerms && !extra.terms) {
    return { ok: false, msg: 'Debes aceptar los Términos y la Política de Privacidad' };
  }
  let phone = '';
  if (extra.phone) {
    if (typeof Validators !== 'undefined') {
      const vt = Validators.phonePE(extra.phone);
      if (!vt.ok) return { ok: false, msg: vt.msg };
      phone = vt.value;
    } else {
      phone = String(extra.phone || '').replace(/\D/g, '');
      if (phone && !phone.startsWith('51') && phone.length <= 9) phone = '51' + phone;
    }
  }
  const birth = extra.birth || '';
  const newUser = {
    id: Math.max(...users.map(u => u.id), 0) + 1,
    name: name.trim(),
    email: email.trim().toLowerCase(),
    password: (typeof hashPassword === 'function' ? hashPassword(password) : password),
    role: 'client',
    phone: phone,
    address: '',
    birthDate: birth,
    newsletter: !!extra.newsletter,
    createdAt: new Date().toISOString().slice(0, 10),
    points: 50,
    level: 'Bronce'
  };
  users.push(newUser);
  saveUsers();
  currentUser = {
    id: newUser.id, name: newUser.name, email: newUser.email, role: 'client',
    phone: newUser.phone, address: '', points: 50, level: 'Bronce'
  };
  saveCurrentUser();
  updateAuthUI();
  return { ok: true, user: currentUser };
}

function logout() {
  currentUser = null;
  localStorage.removeItem('currentUser');
  updateAuthUI();
  closeModal(document.getElementById('clientDashboard'));
  if (window.location.pathname.includes('admin')) {
    window.location.href = 'app.html';
    return;
  }
  showToast('Sesión cerrada');
}

function updateAuthUI() {
  const authArea = document.getElementById('authArea');
  if (!authArea) return;
  // Página admin tiene su propio UI
  if (document.body.classList.contains('admin-body')) return;

  if (isLoggedIn()) {
    // Día 5: el admin PUEDE ver la tienda (sin redirección forzada)
    const roleBadge = isAdmin()
      ? '<span class="role-badge admin">Admin</span>'
      : '<span class="role-badge client">Cliente</span>';
    authArea.innerHTML = `
      <div class="user-menu">
        <button class="user-btn" id="userMenuBtn">
          <span class="user-avatar">${escapeHtml((currentUser.name || 'U')[0].toUpperCase())}</span>
          <span class="user-name">${escapeHtml((currentUser.name || 'Usuario').split(' ')[0])}</span>
          ${roleBadge}
        </button>
        <div class="user-dropdown" id="userDropdown">
          ${isAdmin()
            ? '<button onclick="openAdminPanel()">📊 Panel Admin</button>'
            : '<button onclick="openClientDashboard()">👤 Mi Dashboard</button>'}
          <button onclick="logout()">🚪 Cerrar sesión</button>
        </div>
      </div>`;
    const menuBtn = document.getElementById('userMenuBtn');
    const dropdown = document.getElementById('userDropdown');
    if (menuBtn && dropdown) {
      menuBtn.onclick = (e) => {
        e.stopPropagation();
        dropdown.classList.toggle('show');
      };
      document.addEventListener('click', () => dropdown.classList.remove('show'));
    }
  } else {
    authArea.innerHTML = `
      <button class="btn-auth" id="openLoginBtn">Iniciar sesión</button>
      <button class="btn-auth btn-auth-outline" id="openRegisterBtn">Registrarse</button>`;
    document.getElementById('openLoginBtn')?.addEventListener('click', () => openModal(document.getElementById('authModal')));
    document.getElementById('openRegisterBtn')?.addEventListener('click', () => {
      switchAuthTab('register');
      openModal(document.getElementById('authModal'));
    });
  }
}

function switchAuthTab(tab) {
  document.querySelectorAll('.auth-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tab));
  document.getElementById('loginFormBox').style.display = tab === 'login' ? 'block' : 'none';
  document.getElementById('registerFormBox').style.display = tab === 'register' ? 'block' : 'none';
}



/** Asegura usuarios demo + sesión coherente (no rompe iniciar sesión) */
function ensureDemoUsers() {
  try {
    if (!Array.isArray(users) || users.length === 0) {
      users = structuredClone(defaultUsers);
      if (typeof hashPlainUsers === 'function') hashPlainUsers(users);
      saveUsers();
      return;
    }
    // Si faltan cuentas demo, reinsertarlas sin borrar las demás
    defaultUsers.forEach(du => {
      if (!users.some(u => u.email.toLowerCase() === du.email.toLowerCase())) {
        users.push(structuredClone(du));
      }
    });
    // Garantizar al menos un admin
    if (!users.some(u => u.role === 'admin')) {
      const adm = structuredClone(defaultUsers.find(u => u.role === 'admin') || defaultUsers[0]);
      users.unshift(adm);
    }
    // Día 6: asegurar que ninguna contraseña quede en texto plano
    if (typeof hashPlainUsers === 'function') hashPlainUsers(users);
    saveUsers();
  } catch (e) {
    console.warn('ensureDemoUsers', e);
  }
}

function restoreSession() {
  try {
    ensureDemoUsers();
    if (!currentUser) return;
    // Revalidar que el usuario de sesión aún existe
    const u = users.find(x => x.id === currentUser.id || (x.email && currentUser.email && x.email.toLowerCase() === String(currentUser.email).toLowerCase()));
    if (!u) {
      currentUser = null;
      localStorage.removeItem('currentUser');
      return;
    }
    // Sincronizar datos frescos (puntos, rol, nombre)
    currentUser = {
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      phone: u.phone || '',
      address: u.address || '',
      points: u.points || 0,
      level: u.level || (typeof getUserLevel === 'function' ? getUserLevel(u.points || 0).name : 'Bronce')
    };
    saveCurrentUser();
  } catch (e) {
    console.warn('restoreSession', e);
  }
}

window.ensureDemoUsers = ensureDemoUsers;
window.restoreSession = restoreSession;
