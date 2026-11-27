// ============================================
// Panel de gestión — rol operador
// ============================================

const ADMIN_SECTION_META = {
  dashboard: { title: 'Dashboard', sub: 'Resumen general de tu tienda' },
  products: { title: 'Productos', sub: 'Gestiona el catálogo e inventario' },
  orders: { title: 'Pedidos', sub: 'Historial de compras de clientes' },
  quotes: { title: 'Cotizaciones', sub: 'Solicitudes de clientes' },
  clients: { title: 'Clientes', sub: 'Usuarios registrados y actividad' },
  finance: { title: 'Finanzas', sub: 'Ingresos, gastos y balance (local)' },
  receipts: { title: 'Comprobantes', sub: 'Facturas y boletas registradas' },
  team: { title: 'Equipo', sub: 'Roles admin y vendedor' },
  emails: { title: 'Correos', sub: 'Avisos del sistema (cotizaciones y pedidos)' },
  claims: { title: 'Reclamaciones', sub: 'Libro de reclamaciones de la tienda' },
  profile: { title: 'Mi Perfil', sub: 'Datos de cuenta y EmailJS' },
  settings: { title: 'Empresa', sub: 'Logo, pagos y datos de empresa' }
};


/* ===== Día 5: empty states + responsive helpers ===== */
function adminEmptyHTML({ icon, title, text, primaryLabel, primaryAction, secondaryLabel, secondaryAction }) {
  const esc = (typeof escapeHtml === 'function') ? escapeHtml : (s) => String(s || '');
  let actions = '';
  if (primaryLabel || secondaryLabel) {
    actions = '<div class="empty-actions">';
    function actionAttrs(expr) {
      const s = String(expr || '').trim();
      let m = s.match(/^([a-zA-Z_$][\w$]*)\(\)$/);
      if (m) return `data-action="${m[1]}"`;
      m = s.match(/^([a-zA-Z_$][\w$]*)\('([^']*)'\)$/);
      if (m) return `data-action="${m[1]}" data-arg="${m[2]}"`;
      m = s.match(/^([a-zA-Z_$][\w$]*)\("([^"]*)"\)$/);
      if (m) return `data-action="${m[1]}" data-arg="${m[2]}"`;
      // fallback: show element by id .classList.add('show')
      m = s.match(/^document\.getElementById\('([^']+)'\)\?\.classList\.add\('show'\)$/);
      if (m) return `data-action="showEl" data-arg="${m[1]}"`;
      return `data-action="noop"`;
    }
    if (primaryLabel && primaryAction) {
      actions += `<button type="button" class="btn-primary btn-sm" ${actionAttrs(primaryAction)}>${esc(primaryLabel)}</button>`;
    }
    if (secondaryLabel && secondaryAction) {
      actions += `<button type="button" class="btn-secondary btn-sm" ${actionAttrs(secondaryAction)}>${esc(secondaryLabel)}</button>`;
    }
    actions += '</div>';
  }
  return `<div class="empty-admin">
    <div class="big">${icon || '📭'}</div>
    <h3>${esc(title || 'Sin datos')}</h3>
    <p>${text || ''}</p>
    ${actions}
  </div>`;
}

function setAdminSidebarOpen(open) {
  const sidebar = document.getElementById('adminSidebar');
  let backdrop = document.getElementById('adminSidebarBackdrop');
  if (!backdrop) {
    backdrop = document.createElement('div');
    backdrop.id = 'adminSidebarBackdrop';
    backdrop.className = 'admin-sidebar-backdrop';
    backdrop.addEventListener('click', () => setAdminSidebarOpen(false));
    document.body.appendChild(backdrop);
  }
  if (!sidebar) return;
  sidebar.classList.toggle('open', !!open);
  backdrop.classList.toggle('show', !!open);
  document.body.style.overflow = open && window.innerWidth <= 960 ? 'hidden' : '';
}

function guardAdminPage() {
  if (!isLoggedIn() || !isAdmin()) {
    window.location.href = 'app.html';
    return false;
  }
  return true;
}

function adminLogout() {
  logout();
  window.location.href = 'app.html';
}

function switchAdminSection(section) {
  // secciones nuevas se renderizan abajo

  document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
  document.querySelectorAll('.sidebar-nav .nav-item').forEach(n => {
    n.classList.toggle('active', n.dataset.section === section);
  });
  const el = document.getElementById('section-' + section);
  if (el) el.classList.add('active');

  const meta = ADMIN_SECTION_META[section] || { title: section, sub: '' };
  const titleEl = document.getElementById('adminSectionTitle');
  const subEl = document.getElementById('adminSectionSub');
  if (titleEl) titleEl.textContent = meta.title;
  if (subEl) subEl.textContent = meta.sub;

  if (section === 'dashboard') {
    renderAdminDashboard();
    renderActivityFeed();
  } else if (section === 'products') {
    renderAdminTable();
  } else if (section === 'orders') {
    renderAdminOrders();
    updateAdminBadges();
  } else if (section === 'clients') {
    renderAdminClients();
    updateAdminBadges();
  } else if (section === 'emails') {
    try { renderAdminEmails(); } catch (e) { console.warn(e); }
  } else if (section === 'quotes') {
    renderAdminQuotes();
    updateAdminBadges();
  } else if (section === 'profile') {
    renderAdminProfile();
    try { if (typeof loadEmailJSKeysIntoForm === 'function') loadEmailJSKeysIntoForm(); } catch (_) {}
    try { if (typeof updateEmailJSStatus === 'function') updateEmailJSStatus(); } catch (_) {}
  }

  updateAdminNavBadges();
  // Close mobile sidebar
  try { setAdminSidebarOpen(false); } catch (_) { document.getElementById('adminSidebar')?.classList.remove('open'); }

  if (section === 'finance') renderFinance();
  if (section === 'receipts') renderReceipts();
  if (section === 'team') renderTeam();
  if (section === 'claims') { try { renderAdminClaims(); } catch (e) { console.warn(e); } }
  if (section === 'settings') { try { if (typeof renderCompanySettings === 'function') renderCompanySettings(); } catch (e) { console.warn(e); } }

}

function renderActivityFeed() {
  const feed = document.getElementById('activityFeed');
  if (!feed) return;

  const items = [];

  const log = (typeof activityLog !== 'undefined' && Array.isArray(activityLog))
    ? activityLog
    : JSON.parse(localStorage.getItem('activityLog') || '[]');
  log.slice(0, 6).forEach(a => {
    items.push({
      time: a.date ? new Date(a.date).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' }) : '—',
      text: `👤 <strong>${a.user || 'Sistema'}</strong> (${a.role || '—'}): ${a.text}`
    });
  });

  // Recent orders
  orders.slice(0, 4).forEach(o => {
    const pay = o.paymentMethod ? ` · ${String(o.paymentMethod).toUpperCase()}` : '';
    items.push({
      time: new Date(o.date).toLocaleString('es', { dateStyle: 'short', timeStyle: 'short' }),
      text: `Pedido <strong>${o.id}</strong> por ${formatPrice(o.total)} · ${o.items.length} producto(s)${pay}`
    });
  });

  // Low stock
  products.filter(p => p.stock > 0 && p.stock <= 5).slice(0, 3).forEach(p => {
    items.push({
      time: 'Stock',
      text: `⚠️ <strong>${p.name}</strong> tiene solo ${p.stock} unidad(es)`
    });
  });

  // Out of stock
  products.filter(p => p.stock <= 0).slice(0, 2).forEach(p => {
    items.push({
      time: 'Agotado',
      text: `❌ <strong>${p.name}</strong> sin stock`
    });
  });

  // New clients
  users.filter(u => u.role === 'client').slice(-2).forEach(u => {
    items.push({
      time: u.createdAt || '—',
      text: `👤 Nuevo cliente: <strong>${u.name}</strong>`
    });
  });

  if (items.length === 0) {
    feed.innerHTML = adminEmptyHTML({
      icon: '✨',
      title: 'Sin actividad reciente',
      text: 'Aquí verás inicios de sesión, pedidos y cambios del sistema.',
      primaryLabel: 'Ver pedidos',
      primaryAction: "switchAdminSection('orders')"
    });
    return;
  }

  feed.innerHTML = items.slice(0, 8).map(i => `
    <div class="activity-item">
      <div class="act-time">${i.time}</div>
      <div class="act-text">${i.text}</div>
    </div>
  `).join('');
}

function renderAdminOrders() {
  const list = document.getElementById('adminOrdersList');
  if (!list) return;

  const q = (document.getElementById('adminOrdersSearch')?.value || '').toLowerCase().trim();
  const sort = document.getElementById('adminOrdersSort')?.value || 'recent';
  const statusFilter = document.getElementById('adminOrdersStatus')?.value || 'all';

  let rows = [...orders];
  if (q) {
    rows = rows.filter(o => {
      const user = users.find(u => u.id === o.userId);
      const hay = [
        o.id,
        user?.name,
        user?.email,
        o.userName,
        o.userEmail,
        o.paymentMethod,
        o.status,
        ...(o.items || []).map(it => it.name)
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }
  if (statusFilter !== 'all') {
    rows = rows.filter(o => (o.status || 'pendiente').toLowerCase() === statusFilter);
  }

  if (sort === 'recent') rows.sort((a, b) => new Date(b.date) - new Date(a.date));
  else if (sort === 'oldest') rows.sort((a, b) => new Date(a.date) - new Date(b.date));
  else if (sort === 'amount-desc') rows.sort((a, b) => (b.total || 0) - (a.total || 0));
  else if (sort === 'amount-asc') rows.sort((a, b) => (a.total || 0) - (b.total || 0));
  else if (sort === 'unseen') rows.sort((a, b) => Number(!b.seenByAdmin) - Number(!a.seenByAdmin));

  const countEl = document.getElementById('adminOrdersCount');
  const unseen = orders.filter(o => o.seenByAdmin === false).length;
  if (countEl) {
    countEl.textContent = rows.length + ' de ' + orders.length + ' pedidos' +
      (unseen ? ' · ' + unseen + ' nuevo' + (unseen > 1 ? 's' : '') : '');
  }

  if (rows.length === 0) {
    list.innerHTML = adminEmptyHTML({
      icon: orders.length ? '🔎' : '🛒',
      title: orders.length ? 'Sin resultados' : 'Aún no hay pedidos',
      text: orders.length
        ? 'Prueba otro término de búsqueda o limpia los filtros.'
        : 'Cuando un cliente compre o acepte una cotización, los pedidos aparecerán aquí.',
      primaryLabel: orders.length ? 'Limpiar búsqueda' : 'Ver tienda',
      primaryAction: orders.length
        ? "document.getElementById('adminOrdersSearch').value='';renderAdminOrders();"
        : "location.href='app.html'",
      secondaryLabel: 'Ir a cotizaciones',
      secondaryAction: "switchAdminSection('quotes')"
    });
    updateAdminBadges();
    return;
  }

  const statuses = (typeof ORDER_STATUSES !== 'undefined') ? ORDER_STATUSES : [
    { id: 'pendiente', label: 'Pendiente' },
    { id: 'pagado', label: 'Pagado' },
    { id: 'preparando', label: 'Preparando' },
    { id: 'enviado', label: 'Enviado' },
    { id: 'entregado', label: 'Entregado' },
    { id: 'cancelado', label: 'Cancelado' }
  ];

  list.innerHTML = rows.map(o => {
    const user = users.find(u => u.id === o.userId);
    const st = (typeof orderStatusMeta === 'function')
      ? orderStatusMeta(o.status)
      : { id: o.status || 'pendiente', label: o.status || 'Pendiente', class: 'in' };
    const isNew = o.seenByAdmin === false;
    const opts = statuses.map(s =>
      `<option value="${s.id}" ${(o.status || 'pagado') === s.id ? 'selected' : ''}>${s.label}</option>`
    ).join('');
    return `
      <div class="order-row${isNew ? ' order-new' : ''}" data-order-id="${o.id}">
        <div class="order-row-main">
          <div class="u-747a392f">
            <strong class="order-id">${o.id}</strong>
            ${isNew ? '<span class="badge-new-order">NUEVO</span>' : ''}
          </div>
          <div class="order-meta">
            ${o.userName || user?.name || 'Usuario #' + o.userId} · ${o.userEmail || user?.email || ''} · ${new Date(o.date).toLocaleString('es')}
          </div>
          <div class="order-items">
            ${(o.items || []).map(it => `${it.name} ×${it.qty}`).join(' · ')}
          </div>
        </div>
        <div class="order-row-side">
          <div class="order-total">${formatPrice(o.total)}</div>
          ${o.discount > 0 ? `<small class="order-disc">Desc: -${formatPrice(o.discount)}</small>` : ''}
          <div class="order-pills">
            <span class="status-pill ${st.class}">${st.label}</span>
            ${o.paymentMethod ? `<span class="status-pill offer">${String(o.paymentMethod).toUpperCase()}</span>` : ''}
            <span class="status-pill ${(typeof paymentStatusMeta==='function'?paymentStatusMeta(o.paymentStatus).class:'in')}">${typeof paymentStatusMeta==='function'?paymentStatusMeta(o.paymentStatus).label:(o.paymentStatus||'cobro')}</span>
          </div>
          <label class="order-status-label">Envío
            <select class="admin-select order-status-select" data-order-id="${o.id}" onchange="adminUpdateOrderStatus('${o.id}', this.value)">
              ${opts}
            </select>
          </label>
          <label class="order-status-label">Cobro
            <select class="admin-select order-status-select" onchange="adminUpdatePaymentStatus('${o.id}', this.value)">
              ${(typeof PAYMENT_STATUSES !== 'undefined' ? PAYMENT_STATUSES : [{id:'pendiente',label:'Pendiente de pago'},{id:'prepagado',label:'Prepagado'},{id:'parcial',label:'Pago parcial'},{id:'pagado',label:'Pagado'},{id:'anulado',label:'Anulado'}]).map(s => `<option value="${s.id}" ${(o.paymentStatus || 'pagado') === s.id ? 'selected' : ''}>${s.label}</option>`).join('')}
            </select>
          </label>
          <div class="order-admin-actions">
            <button type="button" class="btn-ghost btn-sm" data-action="adminMarkOrderSeen" data-arg="${o.id}">✓ Visto</button>
            <button type="button" class="btn-ghost btn-sm" data-action="printOrder" data-arg="${o.id}">🖨️ Imprimir</button>
            <button type="button" class="btn-secondary btn-sm" data-action="openPaymentLogModal" data-arg="${o.id}" data-arg2="${Number(o.total)||0}">💵 Cobro</button>
            <a class="btn-secondary btn-sm" target="_blank" rel="noopener"
              href="${typeof getWhatsAppOrderUrl === 'function' ? getWhatsAppOrderUrl(o) : '#'}"
              class="u-116e33d4">💬 WA</a>
          </div>
          ${(o.paymentLogs && o.paymentLogs.length) ? `<div class="u-736dfc49">${o.paymentLogs.map(pl => `${pl.method}: S/ ${Number(pl.amount).toFixed(2)}`).join(' · ')}</div>` : ''}
        </div>
      </div>`;
  }).join('');
  updateAdminBadges();
}

function adminUpdateOrderStatus(orderId, status) {
  const o = orders.find(x => x.id === orderId);
  if (!o) return;
  o.status = status;
  o.seenByAdmin = true;
  saveOrders();
  showToast('Estado actualizado: ' + status, 'success');
  renderAdminOrders();
}

function adminMarkOrderSeen(orderId) {
  const o = orders.find(x => x.id === orderId);
  if (!o) return;
  o.seenByAdmin = true;
  saveOrders();
  renderAdminOrders();
}

function adminMarkAllOrdersSeen() {
  orders.forEach(o => { o.seenByAdmin = true; });
  saveOrders();
  renderAdminOrders();
  showToast('Todos los pedidos marcados como vistos', 'success');
}

function adminUpdatePaymentStatus(orderId, status) {
  const o = orders.find(x => x.id === orderId);
  if (!o) return;
  o.paymentStatus = status;
  o.seenByAdmin = true;
  saveOrders();
  showToast('Cobro actualizado: ' + status, 'success');
  renderAdminOrders();
}

function renderAdminQuotes() {
  const list = document.getElementById('adminQuotesList');
  if (!list) return;
  const qlist = (typeof quotes !== 'undefined' && Array.isArray(quotes))
    ? quotes
    : JSON.parse(localStorage.getItem('quotes') || '[]');
  const countEl = document.getElementById('adminQuotesCount');
  const unseen = qlist.filter(q => q.seenByAdmin === false).length;
  if (countEl) countEl.textContent = qlist.length + ' cotizaciones' + (unseen ? ' · ' + unseen + ' nuevas' : '');

  if (!qlist.length) {
    list.innerHTML = adminEmptyHTML({
      icon: '📋',
      title: 'No hay cotizaciones',
      text: 'Las solicitudes de cotización de la tienda aparecerán aquí para formalizar y enviar.',
      primaryLabel: 'Ir al dashboard',
      primaryAction: "switchAdminSection('dashboard')"
    });
    return;
  }

  list.innerHTML = qlist.map(q => {
    const isNew = q.seenByAdmin === false;
    return `
      <div class="order-row${isNew ? ' order-new' : ''}">
        <div class="order-row-main">
          <div class="u-36eedc12">
            <strong class="order-id">${q.id}</strong>
            ${isNew ? '<span class="badge-new-order">NUEVA</span>' : ''}
            <span class="status-pill ${q.status === 'atendida' ? 'in' : q.status === 'cerrada' ? 'out' : 'low'}">${q.status || 'nueva'}</span>
          </div>
          <div class="order-meta">${q.name}${q.company ? ' · ' + q.company : ''} · ${q.email} · ${q.phone} · ${new Date(q.date || q.createdAt || Date.now()).toLocaleString('es-PE')}</div>
          <div class="order-items">
            <span class="status-pill ${q.clientType==='empresa'?'offer':'in'}" style="margin-right:6px">${q.clientType==='empresa'?'Empresa':'Persona'}</span>
            ${q.document ? '<span class="quote-doc-meta">' + (q.clientType==='empresa'?'RUC':'DNI') + ': ' + q.document + '</span>' : ''}
            <strong>${q.productName || 'General'}</strong> ×${q.qty || 1}
            ${q.discountPercent ? ' · Dto. ' + q.discountPercent + '%' : ''}
            ${q.includeIgv === false ? ' · Sin IGV' : ' · Con IGV'}
            ${q.message ? ' — ' + q.message : ''}
            ${q.internalNotes ? '<div class="quote-internal-note">📝 Interno: ' + q.internalNotes + '</div>' : ''}
          </div>
        </div>
        <div class="order-row-side">
          <label class="order-status-label">Estado
            <select class="admin-select order-status-select" onchange="adminUpdateQuoteStatus('${q.id}', this.value)">
              <option value="nueva" ${q.status==='nueva'?'selected':''}>Nueva</option>
              <option value="en_proceso" ${q.status==='en_proceso'?'selected':''}>En proceso</option>
              <option value="enviada" ${q.status==='enviada'?'selected':''}>Enviada</option>
              <option value="aceptada" ${q.status==='aceptada'?'selected':''}>Aceptada</option>
              <option value="atendida" ${q.status==='atendida'?'selected':''}>Atendida</option>
              <option value="cerrada" ${q.status==='cerrada'?'selected':''}>Cerrada</option>
            </select>
          </label>
          <div class="order-admin-actions">
            <button type="button" class="btn-primary btn-sm" data-action="adminOpenFormalizeQuote" data-arg="${q.id}">📤 Enviar cotización</button>
            <button type="button" class="btn-ghost btn-sm" data-action="adminCopyQuoteLink" data-arg="${q.id}">🔗 Link</button>
            <button type="button" class="btn-ghost btn-sm" data-action="downloadQuotePDF" data-arg="${q.id}">⬇️ Descargar PDF</button>
            <button type="button" class="btn-ghost btn-sm" data-action="printQuote" data-arg="${q.id}" data-arg2="{ autoPrint: true }">🖨️ Imprimir</button>
            <a class="btn-secondary btn-sm" target="_blank" rel="noopener"
              href="https://wa.me/${String(q.phone||'').replace(/\D/g,'')}?text=${encodeURIComponent('Hola '+q.name+', sobre tu cotización '+q.id+' de '+q.productName)}"
              class="u-116e33d4">💬 WA cliente</a>
            <button type="button" class="btn-ghost btn-sm" data-action="adminMarkQuoteSeen" data-arg="${q.id}">✓ Vista</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

function adminUpdateQuoteStatus(id, status) {
  const qlist = (typeof quotes !== 'undefined') ? quotes : JSON.parse(localStorage.getItem('quotes') || '[]');
  const q = qlist.find(x => x.id === id);
  if (!q) return;
  q.status = status;
  q.seenByAdmin = true;
  if (typeof quotes !== 'undefined') { quotes = qlist; saveQuotes(); }
  else localStorage.setItem('quotes', JSON.stringify(qlist));
  renderAdminQuotes();
  updateAdminBadges();
}

function adminMarkQuoteSeen(id) {
  const qlist = (typeof quotes !== 'undefined') ? quotes : JSON.parse(localStorage.getItem('quotes') || '[]');
  const q = qlist.find(x => x.id === id);
  if (!q) return;
  q.seenByAdmin = true;
  if (typeof quotes !== 'undefined') { quotes = qlist; saveQuotes(); }
  else localStorage.setItem('quotes', JSON.stringify(qlist));
  renderAdminQuotes();
  updateAdminBadges();
}

function adminMarkAllQuotesSeen() {
  const qlist = (typeof quotes !== 'undefined') ? quotes : JSON.parse(localStorage.getItem('quotes') || '[]');
  qlist.forEach(q => { q.seenByAdmin = true; });
  if (typeof quotes !== 'undefined') { quotes = qlist; saveQuotes(); }
  else localStorage.setItem('quotes', JSON.stringify(qlist));
  renderAdminQuotes();
  updateAdminBadges();
  showToast('Cotizaciones marcadas como vistas', 'success');
}


function renderAdminClients() {
  const list = document.getElementById('adminClientsList');
  if (!list) return;

  const q = (document.getElementById('adminClientsSearch')?.value || '').toLowerCase().trim();
  let clients = users.filter(u => u.role === 'client');
  if (q) {
    clients = clients.filter(c =>
      (c.name || '').toLowerCase().includes(q) ||
      (c.email || '').toLowerCase().includes(q) ||
      (c.phone || '').toLowerCase().includes(q)
    );
  }

  const countEl = document.getElementById('adminClientsCount');
  const totalClients = users.filter(u => u.role === 'client').length;
  if (countEl) countEl.textContent = clients.length + ' de ' + totalClients + ' clientes';

  if (clients.length === 0) {
    list.innerHTML = adminEmptyHTML({
      icon: totalClients ? '🔎' : '👥',
      title: totalClients ? 'Sin resultados' : 'No hay clientes registrados',
      text: totalClients
        ? 'Ningún cliente coincide con la búsqueda.'
        : 'Los registros desde la tienda aparecerán aquí automáticamente.',
      primaryLabel: totalClients ? 'Limpiar búsqueda' : 'Ver tienda',
      primaryAction: totalClients
        ? "document.getElementById('adminClientsSearch').value='';renderAdminClients();"
        : "location.href='app.html'"
    });
    return;
  }

  list.innerHTML = clients.map(c => {
    const clientOrders = orders.filter(o => o.userId === c.id);
    const spent = clientOrders.reduce((s, o) => s + o.total, 0);
    const level = c.level || (typeof getUserLevel === 'function' ? getUserLevel(c.points || 0).name : 'Bronce');
    return `
      <div class="client-row">
        <div class="client-row-main">
          <div class="user-avatar client-avatar">${(c.name || 'C')[0].toUpperCase()}</div>
          <div>
            <strong>${typeof escapeHtml==='function'?escapeHtml(c.name):c.name}</strong>
            <div class="client-email">${typeof escapeHtml==='function'?escapeHtml(c.email):c.email}</div>
            <div class="client-sub">
              Desde ${c.createdAt || '—'}
              ${c.phone ? ' · ' + c.phone : ''}
              · ${level}
              ${c.points != null ? ' · ' + c.points + ' pts' : ''}
            </div>
          </div>
        </div>
        <div class="client-row-side">
          <div class="client-orders-n">${clientOrders.length} pedidos</div>
          <div class="client-spent">${formatPrice(spent)} gastados</div>
        </div>
      </div>`;
  }).join('');
}

function updateAdminNavBadges() {
  const bp = document.getElementById('badgeProducts');
  const bo = document.getElementById('badgeOrders');
  const bc = document.getElementById('badgeClients');
  if (bp) {
    bp.textContent = products.length || '';
    bp.style.display = products.length ? 'inline-flex' : 'none';
  }
  if (bo) {
    bo.textContent = orders.length || '';
    bo.style.display = orders.length ? 'inline-flex' : 'none';
  }
  if (bc) {
    const n = users.filter(u => u.role === 'client').length;
    bc.textContent = n || '';
    bc.style.display = n ? 'inline-flex' : 'none';
  }
  try {
    const claims = JSON.parse(localStorage.getItem('claims') || '[]');
    const cu = claims.filter(c => c.seenByAdmin === false).length;
    const bcl = document.getElementById('badgeClaims');
    if (bcl) {
      if (cu > 0) { bcl.textContent = cu; bcl.style.display = 'inline-flex'; bcl.classList.add('badge-alert'); }
      else { bcl.textContent = ''; bcl.style.display = 'none'; bcl.classList.remove('badge-alert'); }
    }
  } catch (_) {}
  try {
    const qlist = (typeof quotes !== 'undefined' && Array.isArray(quotes)) ? quotes : JSON.parse(localStorage.getItem('quotes') || '[]');
    const uq = qlist.filter(q => q.seenByAdmin === false).length;
    const bq = document.getElementById('badgeQuotes');
    if (bq) {
      if (uq > 0) { bq.textContent = uq; bq.style.display = 'inline-flex'; bq.classList.add('badge-alert'); }
      else { bq.textContent = ''; bq.style.display = 'none'; bq.classList.remove('badge-alert'); }
    }
  } catch (_) {}
}


function renderAdminProfile() {
  if (!currentUser) return;
  const avatar = document.getElementById('profileAvatarLg');
  const nameEl = document.getElementById('profileDisplayName');
  const meta = document.getElementById('profileMeta');

  if (avatar) avatar.textContent = (currentUser.name || 'A')[0].toUpperCase();
  if (nameEl) nameEl.textContent = currentUser.name || 'Administrador';

  const fullUser = users.find(u => u.id === currentUser.id) || currentUser;
  if (meta) {
    meta.innerHTML = `
      <div class="profile-meta-item"><span>Email</span><span>${fullUser.email || '—'}</span></div>
      <div class="profile-meta-item"><span>Teléfono</span><span>${fullUser.phone || '—'}</span></div>
      <div class="profile-meta-item"><span>Dirección</span><span>${fullUser.address || '—'}</span></div>
      <div class="profile-meta-item"><span>Miembro desde</span><span>${fullUser.createdAt || '—'}</span></div>
      <div class="profile-meta-item"><span>Rol</span><span>Administrador</span></div>
    `;
  }

  const n = document.getElementById('adminProfName');
  const e = document.getElementById('adminProfEmail');
  const p = document.getElementById('adminProfPhone');
  const a = document.getElementById('adminProfAddress');
  if (n) n.value = fullUser.name || '';
  if (e) e.value = fullUser.email || '';
  if (p) p.value = fullUser.phone || '';
  if (a) a.value = fullUser.address || '';
}

function initAdminPage() {
  if (!guardAdminPage()) return;

  // Theme
  initTheme();
  // Tema oscuro del panel; respeta el toggle
  if (localStorage.getItem('theme') !== 'light') {
    document.body.classList.add('dark-mode');
    const t = document.getElementById('themeToggle');
    if (t) t.textContent = '☀️';
  }

  // User chip
  const chipName = document.getElementById('adminUserName');
  const chipAvatar = document.querySelector('#adminUserChip .user-avatar');
  if (chipName) chipName.textContent = (currentUser.name || 'Admin').split(' ')[0];
  if (chipAvatar) chipAvatar.textContent = (currentUser.name || 'A')[0].toUpperCase();

  // Sidebar toggle mobile (Día 5)
  const sidebarEl = document.getElementById('adminSidebar');
  document.getElementById('sidebarToggle')?.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = !sidebarEl?.classList.contains('open');
    setAdminSidebarOpen(open);
  });
  document.addEventListener('click', (e) => {
    if (!sidebarEl || !sidebarEl.classList.contains('open')) return;
    if (window.innerWidth > 960) return;
    if (!sidebarEl.contains(e.target) && !e.target.closest('#sidebarToggle')) {
      setAdminSidebarOpen(false);
    }
  });
  window.addEventListener('resize', () => {
    if (window.innerWidth > 960) setAdminSidebarOpen(false);
  });

  // Profile form
  const form = document.getElementById('adminProfileForm');
  if (form) {
    form.onsubmit = (e) => {
      e.preventDefault();
      const name = document.getElementById('adminProfName').value.trim();
      const phone = document.getElementById('adminProfPhone').value.trim();
      const address = document.getElementById('adminProfAddress').value.trim();
      const newPass = document.getElementById('adminProfPassword').value;
      const idx = users.findIndex(u => u.id === currentUser.id);
      if (idx === -1) return;
      users[idx].name = name;
      users[idx].phone = phone;
      users[idx].address = address;
      if (newPass && newPass.length >= 6) users[idx].password = (typeof hashPassword === 'function' ? hashPassword(newPass) : newPass);
      saveUsers();
      currentUser.name = name;
      currentUser.phone = phone;
      currentUser.address = address;
      saveCurrentUser();
      showToast('✅ Perfil actualizado');
      renderAdminProfile();
      if (chipName) chipName.textContent = name.split(' ')[0];
      if (chipAvatar) chipAvatar.textContent = name[0].toUpperCase();
    };
  }

  // Product form & filters (reuse global setup)
  setupGlobalEvents();

  // Orders / clients filters
  document.getElementById('adminOrdersSearch')?.addEventListener('input', renderAdminOrders);
  document.getElementById('adminOrdersSort')?.addEventListener('change', renderAdminOrders);
  document.getElementById('adminOrdersStatus')?.addEventListener('change', renderAdminOrders);
  document.getElementById('adminMarkAllSeen')?.addEventListener('click', () => {
    if (typeof adminMarkAllOrdersSeen === 'function') adminMarkAllOrdersSeen();
  });
  document.getElementById('adminClientsSearch')?.addEventListener('input', renderAdminClients);

  if (typeof updateAdminBadges === 'function') updateAdminBadges();
  else if (typeof updateAdminNavBadges === 'function') updateAdminNavBadges();

  // Initial render
  switchAdminSection('dashboard');
}

function updateAdminBadges() {
  const bp = document.getElementById('badgeProducts');
  const bo = document.getElementById('badgeOrders');
  const bc = document.getElementById('badgeClients');
  if (bp) {
    bp.textContent = products.length || '';
    bp.style.display = products.length ? 'inline-flex' : 'none';
  }
  if (bo) {
    const unseen = orders.filter(o => o.seenByAdmin === false).length;
    bo.textContent = unseen ? String(unseen) : (orders.length || '');
    bo.style.display = (unseen || orders.length) ? 'inline-flex' : 'none';
    bo.classList.toggle('badge-alert', unseen > 0);
    if (unseen) bo.title = unseen + ' pedidos nuevos';
  }
  if (bc) {
    const clients = users.filter(u => u.role === 'client' || (!u.role && u.email !== 'admin@tienda.com'));
    bc.textContent = clients.length || '';
    bc.style.display = clients.length ? 'inline-flex' : 'none';
  }
  const bq = document.getElementById('badgeQuotes');
  if (bq) {
    const qlist = (typeof quotes !== 'undefined' && Array.isArray(quotes)) ? quotes : JSON.parse(localStorage.getItem('quotes') || '[]');
    const unseenQ = qlist.filter(q => q.seenByAdmin === false).length;
    bq.textContent = unseenQ ? String(unseenQ) : (qlist.length || '');
    bq.style.display = (unseenQ || qlist.length) ? 'inline-flex' : 'none';
    bq.classList.toggle('badge-alert', unseenQ > 0);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (window.location.pathname.includes('admin') || document.body.classList.contains('admin-body')) {
    initAdminPage();
    try { updateAdminNavBadges(); } catch (_) {}
    /* CLAIMS-INIT */
    try {
      if (document.getElementById('section-claims')?.classList.contains('active')) {
        renderAdminClaims();
      }
    } catch (_) {}
  }
});


/* ========== PRIORIDAD MEDIA / BAJA ========== */

function openPaymentLogModal(orderId, suggested) {
  const modal = document.getElementById('paymentLogModal');
  const idEl = document.getElementById('payLogOrderId');
  const amt = document.getElementById('payLogAmount');
  if (idEl) idEl.value = orderId;
  if (amt) amt.value = suggested ? Number(suggested).toFixed(2) : '';
  if (modal) modal.classList.add('show');
}

function savePaymentLog() {
  const orderId = document.getElementById('payLogOrderId')?.value;
  const amount = parseFloat(document.getElementById('payLogAmount')?.value || '0');
  const method = document.getElementById('payLogMethod')?.value || 'otro';
  const note = document.getElementById('payLogNote')?.value || '';
  if (!orderId || !(amount > 0)) {
    alert('Ingresa un monto válido');
    return;
  }
  const orders = JSON.parse(localStorage.getItem('orders') || '[]');
  const idx = orders.findIndex(o => String(o.id) === String(orderId));
  if (idx < 0) { alert('Pedido no encontrado'); return; }
  if (!orders[idx].paymentLogs) orders[idx].paymentLogs = [];
  orders[idx].paymentLogs.push({
    amount, method, note, date: new Date().toISOString()
  });
  const paid = orders[idx].paymentLogs.reduce((s, p) => s + Number(p.amount), 0);
  const total = Number(orders[idx].total) || 0;
  if (paid >= total - 0.01) orders[idx].paymentStatus = 'pagado';
  else if (paid > 0) orders[idx].paymentStatus = 'parcial';
  localStorage.setItem('orders', JSON.stringify(orders));
  // finanzas auto ingreso
  try {
    const fin = JSON.parse(localStorage.getItem('financeEntries') || '[]');
    fin.unshift({
      id: 'FIN-' + Date.now(),
      type: 'ingreso',
      concept: 'Cobro pedido ' + orderId,
      amount,
      date: new Date().toISOString().slice(0, 10),
      note: method + (note ? ' · ' + note : '')
    });
    localStorage.setItem('financeEntries', JSON.stringify(fin));
  } catch (_) {}
  document.getElementById('paymentLogModal')?.classList.remove('show');
  if (typeof renderAdminOrders === 'function') renderAdminOrders();
  alert('Cobro registrado');
}

function printOrder(orderId) {
  const orders = JSON.parse(localStorage.getItem('orders') || '[]');
  const o = orders.find(x => String(x.id) === String(orderId));
  if (!o) return alert('Pedido no encontrado');
  const items = (o.items || []).map(it =>
    `<tr><td>${it.name}</td><td>${it.qty}</td><td>S/ ${Number(it.price||0).toFixed(2)}</td><td>S/ ${(Number(it.price||0)*Number(it.qty||0)).toFixed(2)}</td></tr>`
  ).join('');
  const w = window.open('', '_blank', 'width=800,height=900');
  if (!w) return alert('Permite ventanas emergentes para imprimir');
  w.document.write(`<!DOCTYPE html><html><head><title>Pedido ${o.id}</title>
    <style>
      body{font-family:system-ui,sans-serif;padding:32px;color:#111}
      h1{font-size:20px;margin:0 0 4px}
      .muted{color:#666;font-size:13px}
      table{width:100%;border-collapse:collapse;margin-top:20px}
      th,td{border-bottom:1px solid #ddd;padding:8px;text-align:left;font-size:13px}
      th{background:#f5f5f5}
      .total{font-size:18px;font-weight:800;margin-top:16px}
      @media print{button{display:none}}
    </style></head><body>
    <h1>Absolut 360 — Pedido ${o.id}</h1>
    <p class="muted">${new Date(o.date).toLocaleString('es')} · ${o.userName||''} · ${o.userEmail||''}</p>
    <p class="muted">Estado: ${o.status||'-'} · Cobro: ${o.paymentStatus||'-'} · Método: ${o.paymentMethod||'-'}</p>
    <table><thead><tr><th>Producto</th><th>Cant.</th><th>P. unit.</th><th>Subtotal</th></tr></thead>
    <tbody>${items}</tbody></table>
    <p class="total">Total: S/ ${Number(o.total||0).toFixed(2)}</p>
    ${(o.paymentLogs||[]).length ? '<p class="muted">Cobros: '+o.paymentLogs.map(p=>p.method+' S/ '+Number(p.amount).toFixed(2)).join(', ')+'</p>' : ''}
    <button data-action="windowPrint">Imprimir / Guardar PDF</button>
    </body></html>`);
  w.document.close();
}

function printQuote(quoteId, opts) {
  opts = opts || {};
  const quotes = JSON.parse(localStorage.getItem('quotes') || '[]');
  const q = quotes.find(x => String(x.id) === String(quoteId));
  if (!q) return alert('Cotización no encontrada');
  const storeEmail = (typeof STORE_CONTACT !== 'undefined' && STORE_CONTACT.email)
    ? STORE_CONTACT.email
    : 'comercial@absolut-360.com';
  const qty = Number(q.qty) || 1;
  const total = Number(q.amount != null ? q.amount : (q.total || 0));
  const unit = q.unitPrice != null ? Number(q.unitPrice) : (qty ? total / qty : total);
  const lineName = q.productName || (q.items && q.items[0] && q.items[0].name) || 'Ítem cotizado';
  const fecha = q.date ? new Date(q.date).toLocaleString('es-PE') : new Date().toLocaleString('es-PE');
  const acceptUrl = (typeof getQuoteAcceptUrl === 'function') ? getQuoteAcceptUrl(q) : '';
  const w = window.open('', '_blank', 'width=820,height=960');
  if (!w) return alert('Permite ventanas emergentes para generar el PDF');
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Cotización ${q.id} — Absolut 360</title>
    <style>
      *{box-sizing:border-box}
      body{font-family:Inter,system-ui,Segoe UI,sans-serif;padding:40px 48px;color:#0f172a;max-width:800px;margin:0 auto}
      .head{display:flex;justify-content:space-between;align-items:flex-start;background:linear-gradient(135deg,#2e1f4a,#6c5ce7);color:#fff;padding:20px 24px;border-radius:14px;margin:0 0 24px}
      .brand{font-size:22px;font-weight:800;letter-spacing:-0.02em;color:#fff}
      .brand span{display:block;font-size:12px;font-weight:600;color:#ddd6fe;margin-top:4px}
      .doc-meta{text-align:right;font-size:13px;color:#e9e4ff}
      .doc-meta strong{display:block;font-size:16px;color:#fff;margin-bottom:4px;background:rgba(255,255,255,.15);padding:6px 12px;border-radius:8px}
      h2{font-size:14px;text-transform:uppercase;letter-spacing:0.08em;color:#64748b;margin:0 0 10px}
      .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:24px}
      .card{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:14px 16px;font-size:13px;line-height:1.55}
      .card strong{display:block;font-size:11px;text-transform:uppercase;letter-spacing:0.06em;color:#94a3b8;margin-bottom:6px}
      table{width:100%;border-collapse:collapse;margin:8px 0 20px}
      th,td{padding:10px 12px;text-align:left;font-size:13px;border-bottom:1px solid #e2e8f0}
      th{background:#f1f5f9;font-size:11px;text-transform:uppercase;letter-spacing:0.05em;color:#64748b}
      td.num,th.num{text-align:right}
      .totals{margin-left:auto;width:260px;font-size:14px}
      .totals .row{display:flex;justify-content:space-between;padding:6px 0}
      .totals .grand{font-size:18px;font-weight:800;border-top:2px solid #0f172a;margin-top:8px;padding-top:10px;color:#6d5ce7}
      .notes{font-size:13px;color:#475569;background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:12px 14px;margin:16px 0}
      .footer{margin-top:32px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:11px;color:#94a3b8;line-height:1.5}
      .actions{margin-top:24px;display:flex;gap:10px;flex-wrap:wrap}
      .actions button{padding:10px 18px;border-radius:10px;border:none;font-weight:700;cursor:pointer;font-size:14px}
      .btn-print{background:linear-gradient(135deg,#6d5ce7,#c9a227);color:#fff}
      .btn-close{background:#e2e8f0;color:#334155}
      @media print{
        body{padding:0}
        .actions{display:none!important}
        .notes{break-inside:avoid}
      }
    </style></head><body>
    <div class="head">
      <div class="brand">Absolut 360<span>Agencia de publicidad · NFC & merchandising</span></div>
      <div class="doc-meta">
        <strong>COTIZACIÓN</strong>
        ${q.id}<br>
        ${fecha}<br>
        Estado: ${(q.status||'nueva').toUpperCase()}
      </div>
    </div>
    <div class="grid">
      <div class="card">
        <strong>Cliente</strong>
        ${(q.name||q.clientName||'—')}<br>
        ${(q.email||q.clientEmail||'')}<br>
        ${(q.phone||'')}
      </div>
      <div class="card">
        <strong>Emitido por / Enviar a</strong>
        Absolut 360<br>
        ${storeEmail}<br>
        WhatsApp comercial disponible
      </div>
    </div>
    <h2>Detalle</h2>
    <table>
      <thead><tr><th>Descripción</th><th class="num">Cant.</th><th class="num">P. unit. (S/)</th><th class="num">Subtotal (S/)</th></tr></thead>
      <tbody>
        <tr>
          <td>${lineName}${q.message ? '<br><span class="u-8ba16d70">'+String(q.message).replace(/</g,'&lt;')+'</span>' : ''}</td>
          <td class="num">${qty}</td>
          <td class="num">${unit.toFixed(2)}</td>
          <td class="num">${(unit*qty).toFixed(2)}</td>
        </tr>
      </tbody>
    </table>
    <div class="totals">
      <div class="row"><span>Subtotal</span><span>S/ ${total.toFixed(2)}</span></div>
      <div class="row grand"><span>Total</span><span>S/ ${total.toFixed(2)}</span></div>
    </div>
    ${q.notes ? '<div class="notes"><strong>Notas:</strong> '+String(q.notes).replace(/</g,'&lt;')+'</div>' : ''}
    ${acceptUrl ? '<p class="u-44b98a59">Link de aceptación: <a href="'+acceptUrl+'">'+acceptUrl+'</a></p>' : ''}
    <div class="footer">
      Documento generado por Absolut 360 · Copia comercial: ${storeEmail}<br>
      Para guardar como PDF: usa el botón o Ctrl+P → “Guardar como PDF”.
    </div>
    <div class="actions">
      <button class="btn-print" data-action="windowPrint">🖨️ Imprimir / Guardar PDF</button>
      <button class="btn-close" data-action="windowClose">Cerrar</button>
    </div>
    <script>
      ${opts.autoPrint ? 'setTimeout(function(){ window.print(); }, 400);' : ''}
    <\/script>
    </body></html>`);
  w.document.close();
  return w;
}

/* Finanzas */

/** Carga jsPDF una sola vez desde CDN */
function loadJsPDF() {
  return new Promise((resolve, reject) => {
    if (window.jspdf && window.jspdf.jsPDF) return resolve(window.jspdf.jsPDF);
    if (window.jsPDF) return resolve(window.jsPDF);
    const existing = document.querySelector('script[data-jspdf]');
    if (existing) {
      existing.addEventListener('load', () => resolve((window.jspdf && window.jspdf.jsPDF) || window.jsPDF));
      existing.addEventListener('error', reject);
      return;
    }
    const s = document.createElement('script');
    s.src = 'js/vendor/jspdf.umd.min.js';
    s.async = true;
    s.dataset.jspdf = '1';
    s.onload = () => resolve((window.jspdf && window.jspdf.jsPDF) || window.jsPDF);
    s.onerror = () => reject(new Error('No se pudo cargar jsPDF'));
    document.head.appendChild(s);
  });
}

function getQuoteForPdf(quoteId) {
  const quotes = JSON.parse(localStorage.getItem('quotes') || '[]');
  return quotes.find(x => String(x.id) === String(quoteId));
}

/** Descarga un PDF real de la cotización (archivo .pdf) — diseño comercial Absolut 360 */
async function downloadQuotePDF(quoteId) {
  const q = getQuoteForPdf(quoteId);
  if (!q) {
    if (typeof showToast === 'function') showToast('Cotización no encontrada', 'error');
    else alert('Cotización no encontrada');
    return;
  }
  const storeEmail = (typeof STORE_CONTACT !== 'undefined' && STORE_CONTACT.email)
    ? STORE_CONTACT.email
    : 'comercial@absolut-360.com';
  const storeWa = (typeof STORE_CONTACT !== 'undefined' && STORE_CONTACT.whatsapp)
    ? String(STORE_CONTACT.whatsapp).replace(/\D/g, '')
    : '51901345791';
  const storeName = (typeof STORE_CONTACT !== 'undefined' && STORE_CONTACT.name) || 'Absolut 360';
  const qty = Number(q.qty) || 1;
  const total = Number(q.amount != null ? q.amount : (q.total || 0));
  const unit = q.unitPrice != null ? Number(q.unitPrice) : (qty ? total / qty : total);
  const lineName = q.productName || 'Ítem cotizado';
  const fecha = q.date ? new Date(q.date).toLocaleString('es-PE', { dateStyle: 'long', timeStyle: 'short' })
    : new Date().toLocaleString('es-PE', { dateStyle: 'long', timeStyle: 'short' });
  const cliente = q.name || q.client_name || 'Cliente';
  const emailCli = q.email || q.client_email || '—';
  const phoneCli = q.phone || q.client_phone || '—';
  const acceptUrl = (typeof getQuoteAcceptUrl === 'function') ? getQuoteAcceptUrl(q) : '';

  // Paleta marca (logo púrpura)
  const P = {
    primary: [108, 92, 231],
    primaryDark: [46, 31, 74],
    accent: [167, 139, 250],
    soft: [244, 242, 248],
    line: [226, 221, 238],
    text: [30, 27, 46],
    muted: [100, 90, 130],
    white: [255, 255, 255],
    success: [16, 185, 129]
  };

  try {
    if (typeof showToast === 'function') showToast('Generando PDF…', 'info');
    const JsPDF = await loadJsPDF();
    const doc = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 16;
    const contentW = pageW - margin * 2;

    // —— Fondo superior de marca ——
    doc.setFillColor(...P.primaryDark);
    doc.rect(0, 0, pageW, 42, 'F');
    doc.setFillColor(...P.primary);
    doc.rect(0, 42, pageW, 3, 'F');

    // Título marca
    doc.setTextColor(...P.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(22);
    doc.text(storeName, margin, 18);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...P.accent);
    doc.text('Agencia de publicidad · NFC · Merchandising', margin, 25);
    doc.setTextColor(200, 190, 230);
    doc.setFontSize(8);
    doc.text(storeEmail + '  ·  +' + storeWa.replace(/(\d{2})(\d{3})(\d{3})(\d{3})/, '$1 $2 $3 $4'), margin, 31);

    // Badge documento
    doc.setFillColor(...P.white);
    doc.roundedRect(pageW - margin - 52, 10, 52, 22, 3, 3, 'F');
    doc.setTextColor(...P.primary);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('COTIZACIÓN', pageW - margin - 26, 18, { align: 'center' });
    doc.setFontSize(11);
    doc.setTextColor(...P.primaryDark);
    doc.text(String(q.id || '—'), pageW - margin - 26, 26, { align: 'center' });

    let y = 56;

    // Fecha / validez
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...P.muted);
    doc.text('Fecha de emisión: ' + fecha, margin, y);
    y += 10;

    // —— Tarjetas cliente / empresa ——
    const cardH = 32;
    doc.setFillColor(...P.soft);
    doc.roundedRect(margin, y, contentW / 2 - 3, cardH, 2, 2, 'F');
    doc.roundedRect(margin + contentW / 2 + 3, y, contentW / 2 - 3, cardH, 2, 2, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...P.primary);
    doc.text('CLIENTE', margin + 4, y + 7);
    doc.text('EMISOR', margin + contentW / 2 + 7, y + 7);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(...P.text);
    doc.text(String(cliente).slice(0, 40), margin + 4, y + 14);
    doc.setFontSize(8);
    doc.setTextColor(...P.muted);
    doc.text(String(emailCli).slice(0, 42), margin + 4, y + 20);
    doc.text(String(phoneCli).slice(0, 24), margin + 4, y + 25);

    doc.setFontSize(10);
    doc.setTextColor(...P.text);
    doc.text(storeName, margin + contentW / 2 + 7, y + 14);
    doc.setFontSize(8);
    doc.setTextColor(...P.muted);
    doc.text(storeEmail, margin + contentW / 2 + 7, y + 20);
    doc.text('WhatsApp +' + storeWa, margin + contentW / 2 + 7, y + 25);

    y += cardH + 12;

    // —— Tabla de ítems ——
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...P.primaryDark);
    doc.text('Detalle de la cotización', margin, y);
    y += 6;

    // Header tabla
    const colX = [margin, margin + 88, margin + 110, margin + 138, pageW - margin];
    doc.setFillColor(...P.primary);
    doc.roundedRect(margin, y, contentW, 9, 1, 1, 'F');
    doc.setTextColor(...P.white);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'bold');
    doc.text('Descripción', colX[0] + 3, y + 6);
    doc.text('Cant.', colX[1] + 2, y + 6);
    doc.text('P. unitario', colX[2] + 2, y + 6);
    doc.text('Importe', colX[3] + 2, y + 6);
    y += 9;

    // Fila producto
    doc.setFillColor(252, 251, 255);
    doc.rect(margin, y, contentW, 14, 'F');
    doc.setDrawColor(...P.line);
    doc.setLineWidth(0.2);
    doc.line(margin, y + 14, pageW - margin, y + 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...P.text);
    const descLines = doc.splitTextToSize(String(lineName), 82);
    doc.text(descLines, colX[0] + 3, y + 5);
    doc.text(String(qty), colX[1] + 2, y + 5);
    doc.text('S/ ' + unit.toFixed(2), colX[2] + 2, y + 5);
    doc.setFont('helvetica', 'bold');
    doc.text('S/ ' + (unit * qty).toFixed(2), colX[3] + 2, y + 5);
    y += 16;

    if (q.message) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8);
      doc.setTextColor(...P.muted);
      const msg = doc.splitTextToSize('Mensaje del cliente: ' + String(q.message), contentW - 4);
      doc.text(msg, margin + 2, y);
      y += msg.length * 4 + 4;
    }

    // —— Total box ——
    y += 4;
    const boxW = 70;
    const boxX = pageW - margin - boxW;
    doc.setFillColor(...P.soft);
    doc.roundedRect(boxX, y, boxW, 28, 2, 2, 'F');
    doc.setDrawColor(...P.primary);
    doc.setLineWidth(0.6);
    doc.roundedRect(boxX, y, boxW, 28, 2, 2, 'S');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...P.muted);
    doc.text('Subtotal', boxX + 4, y + 8);
    doc.text('S/ ' + total.toFixed(2), boxX + boxW - 4, y + 8, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...P.primary);
    doc.text('TOTAL', boxX + 4, y + 20);
    doc.text('S/ ' + total.toFixed(2), boxX + boxW - 4, y + 20, { align: 'right' });
    y += 36;

    // Notas
    if (q.notes) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(...P.primaryDark);
      doc.text('Notas / condiciones', margin, y);
      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...P.text);
      const notes = doc.splitTextToSize(String(q.notes), contentW);
      doc.text(notes, margin, y);
      y += notes.length * 4 + 6;
    }

    // Link aceptación
    if (acceptUrl) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...P.primary);
      doc.text('Link para aceptar cotización:', margin, y);
      y += 4;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(...P.muted);
      const linkLines = doc.splitTextToSize(acceptUrl, contentW);
      doc.text(linkLines, margin, y);
      y += linkLines.length * 3.5 + 6;
    }

    // Pie de página
    const footerY = pageH - 18;
    doc.setDrawColor(...P.line);
    doc.setLineWidth(0.4);
    doc.line(margin, footerY - 4, pageW - margin, footerY - 4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...P.muted);
    doc.text(storeName + ' · ' + storeEmail + ' · WhatsApp +' + storeWa, margin, footerY);
    doc.text('Documento generado electrónicamente — página 1 de 1', pageW - margin, footerY, { align: 'right' });
    doc.setFontSize(6.5);
    doc.text('Gracias por confiar en nosotros. Este documento es una cotización comercial y no constituye factura.', margin, footerY + 5);

    const filename = 'Cotizacion-' + String(q.id).replace(/[^\w\-]+/g, '_') + '-Absolut360.pdf';
    doc.save(filename);
    if (typeof showToast === 'function') showToast('PDF descargado: ' + filename, 'success');
  } catch (err) {
    console.error(err);
    if (typeof showToast === 'function') showToast('Error al generar PDF. Usando vista de impresión…', 'error');
    else alert('Error al generar PDF');
    try { printQuote(quoteId, { autoPrint: true }); } catch (_) {}
  }
}

window.downloadQuotePDF = downloadQuotePDF;
window.printQuote = printQuote;


function getFinanceEntries() {
  return JSON.parse(localStorage.getItem('financeEntries') || '[]');
}
function saveFinanceEntries(list) {
  localStorage.setItem('financeEntries', JSON.stringify(list));
}
function openFinanceModal(type) {
  document.getElementById('financeType').value = type;
  document.getElementById('financeModalTitle').textContent = type === 'ingreso' ? '➕ Registrar ingreso' : '➖ Registrar gasto';
  document.getElementById('financeConcept').value = '';
  document.getElementById('financeAmount').value = '';
  document.getElementById('financeDate').value = new Date().toISOString().slice(0, 10);
  document.getElementById('financeNote').value = '';
  document.getElementById('financeModal')?.classList.add('show');
}
function saveFinanceEntry() {
  const type = document.getElementById('financeType').value;
  const concept = document.getElementById('financeConcept').value.trim();
  const amount = parseFloat(document.getElementById('financeAmount').value || '0');
  const date = document.getElementById('financeDate').value || new Date().toISOString().slice(0, 10);
  const note = document.getElementById('financeNote').value || '';
  if (!concept || !(amount > 0)) return alert('Completa concepto y monto');
  const list = getFinanceEntries();
  list.unshift({ id: 'FIN-' + Date.now(), type, concept, amount, date, note });
  saveFinanceEntries(list);
  document.getElementById('financeModal')?.classList.remove('show');
  renderFinance();
}
function renderFinance() {
  const list = getFinanceEntries();
  const ingresos = list.filter(x => x.type === 'ingreso').reduce((s, x) => s + Number(x.amount), 0);
  const gastos = list.filter(x => x.type === 'gasto').reduce((s, x) => s + Number(x.amount), 0);
  const stats = document.getElementById('financeStats');
  if (stats) {
    stats.innerHTML = `
      <div class="stat-card glass stat-success"><div class="stat-icon">📈</div><div class="stat-info"><div class="stat-value">S/ ${ingresos.toFixed(2)}</div><div class="stat-label">Ingresos</div></div></div>
      <div class="stat-card glass stat-danger"><div class="stat-icon">📉</div><div class="stat-info"><div class="stat-value">S/ ${gastos.toFixed(2)}</div><div class="stat-label">Gastos</div></div></div>
      <div class="stat-card glass stat-info"><div class="stat-icon">💵</div><div class="stat-info"><div class="stat-value">S/ ${(ingresos-gastos).toFixed(2)}</div><div class="stat-label">Balance</div></div></div>
      <div class="stat-card glass"><div class="stat-icon">📋</div><div class="stat-info"><div class="stat-value">${list.length}</div><div class="stat-label">Movimientos</div></div></div>`;
  }
  const meta = document.getElementById('financeMeta');
  if (meta) meta.textContent = list.length + ' movimientos · datos locales';
  const el = document.getElementById('financeList');
  if (!el) return;
  if (!list.length) {
    el.innerHTML = adminEmptyHTML({
      icon: '💰',
      title: 'Sin movimientos',
      text: 'Registra ingresos o gastos para ver el balance de la demo.',
      primaryLabel: 'Registrar movimiento',
      primaryAction: "document.getElementById('financeModal')?.classList.add('show')"
    });
    return;
  }
  el.innerHTML = list.map(f => `
    <div class="order-row">
      <div class="order-row-main">
        <strong>${f.type === 'ingreso' ? '🟢' : '🔴'} ${f.concept}</strong>
        <div class="order-meta">${f.date}${f.note ? ' · ' + f.note : ''}</div>
      </div>
      <div class="order-row-side">
        <div class="order-total" style="color:${f.type==='ingreso'?'#34d399':'#f87171'}">${f.type==='ingreso'?'+':'-'} S/ ${Number(f.amount).toFixed(2)}</div>
        <button type="button" class="btn-ghost btn-sm" data-action="deleteFinanceEntry" data-arg="${f.id}">Eliminar</button>
      </div>
    </div>`).join('');
}
function deleteFinanceEntry(id) {
  if (!confirm('¿Eliminar movimiento?')) return;
  saveFinanceEntries(getFinanceEntries().filter(x => x.id !== id));
  renderFinance();
}

/* Comprobantes */
function getReceipts() {
  return JSON.parse(localStorage.getItem('receipts') || '[]');
}
function saveReceipt() {
  const fileInput = document.getElementById('receiptFileInput');
  const vendor = document.getElementById('receiptVendor')?.value.trim() || '';
  const amount = parseFloat(document.getElementById('receiptAmount')?.value || '0');
  const date = document.getElementById('receiptDate')?.value || new Date().toISOString().slice(0, 10);
  const note = document.getElementById('receiptNote')?.value || '';
  const file = fileInput?.files?.[0];
  const finish = (dataUrl) => {
    const list = getReceipts();
    list.unshift({
      id: 'RCP-' + Date.now(),
      vendor, amount, date, note,
      fileName: file?.name || '',
      preview: dataUrl || null,
      createdAt: new Date().toISOString()
    });
    localStorage.setItem('receipts', JSON.stringify(list));
    if (amount > 0) {
      const fin = getFinanceEntries();
      fin.unshift({ id: 'FIN-' + Date.now(), type: 'gasto', concept: 'Comprobante ' + (vendor || file?.name || ''), amount, date, note });
      saveFinanceEntries(fin);
    }
    if (fileInput) fileInput.value = '';
    document.getElementById('receiptVendor').value = '';
    document.getElementById('receiptAmount').value = '';
    document.getElementById('receiptNote').value = '';
    renderReceipts();
    alert('Comprobante guardado (local)');
  };
  if (file && file.type.startsWith('image/')) {
    const reader = new FileReader();
    reader.onload = () => finish(reader.result);
    reader.readAsDataURL(file);
  } else {
    finish(null);
  }
}
function renderReceipts() {
  const el = document.getElementById('receiptsList');
  if (!el) return;
  const list = getReceipts();
  if (!list.length) {
    el.innerHTML = adminEmptyHTML({
      icon: '🧾',
      title: 'Sin comprobantes',
      text: 'Aún no hay facturas o boletas registradas en esta demo.',
      primaryLabel: 'Ver pedidos',
      primaryAction: "switchAdminSection('orders')"
    });
    return;
  }
  el.innerHTML = list.map(r => `
    <div class="order-row">
      <div class="order-row-main" class="u-1188506b">
        ${r.preview ? `<img src="${r.preview}" alt="" class="u-d0be6094">` : '<div class="u-67e4d346">📄</div>'}
        <div>
          <strong>${r.vendor || r.fileName || r.id}</strong>
          <div class="order-meta">${r.date}${r.note ? ' · ' + r.note : ''}</div>
        </div>
      </div>
      <div class="order-row-side">
        <div class="order-total">S/ ${Number(r.amount||0).toFixed(2)}</div>
        <button type="button" class="btn-ghost btn-sm" data-action="deleteReceipt" data-arg="${r.id}">Eliminar</button>
      </div>
    </div>`).join('');
}
function deleteReceipt(id) {
  if (!confirm('¿Eliminar comprobante?')) return;
  localStorage.setItem('receipts', JSON.stringify(getReceipts().filter(x => x.id !== id)));
  renderReceipts();
}

/* Equipo / roles */
function getStaff() {
  let staff = JSON.parse(localStorage.getItem('staffUsers') || '[]');
  if (!staff.length) {
    staff = [
      { id: 'staff-admin', name: 'Administrador', email: 'admin@tienda.com', role: 'admin', password: 'sha256$a1b2c3d4e5f60708$8dd87bc4093c288812c2cfd94d10e264d88e1f8c0659071a29668ba536690fa1' },
      { id: 'staff-vend', name: 'Vendedor Demo', email: 'vendedor@tienda.com', role: 'vendedor', password: 'sha256$c3d4e5f60708192a$77d2030606297f7edafab08a4a99ab420ad48193be9683685940c2b79aa6dfc3' }
    ];
    localStorage.setItem('staffUsers', JSON.stringify(staff));
  }
  return staff;
}
function renderTeam() {
  const el = document.getElementById('teamList');
  if (!el) return;
  const staff = getStaff();
  if (!staff.length) {
    el.innerHTML = adminEmptyHTML({
      icon: '👔',
      title: 'Sin miembros de equipo',
      text: 'Agrega administradores o vendedores para gestionar la tienda.',
      primaryLabel: 'Agregar staff',
      primaryAction: "openTeamModal()"
    });
    return;
  }
  el.innerHTML = staff.map(s => `
    <div class="order-row">
      <div class="order-row-main">
        <strong>${s.name}</strong>
        <div class="order-meta">${s.email}</div>
      </div>
      <div class="order-row-side">
        <span class="status-pill ${s.role==='admin'?'in':'offer'}">${s.role === 'admin' ? 'Administrador' : 'Vendedor'}</span>
        ${s.id !== 'staff-admin' ? `<button type="button" class="btn-ghost btn-sm" data-action="deleteStaff" data-arg="${s.id}">Eliminar</button>` : ''}
      </div>
    </div>`).join('') +
    `<p class="u-3770cf32">Demo: el rol “vendedor” puede limitarse a Pedidos y Cotizaciones. Login staff: vendedor@tienda.com / vendedor123</p>`;
}
function openTeamModal() {
  document.getElementById('teamName').value = '';
  document.getElementById('teamEmail').value = '';
  document.getElementById('teamRole').value = 'vendedor';
  document.getElementById('teamPassword').value = 'vendedor123';
  document.getElementById('teamModal')?.classList.add('show');
}
function saveTeamMember() {
  const name = document.getElementById('teamName').value.trim();
  const email = document.getElementById('teamEmail').value.trim().toLowerCase();
  const role = document.getElementById('teamRole').value;
  const password = document.getElementById('teamPassword').value || '';
  if (!name || !email) return alert('Nombre y email requeridos');
  const staff = getStaff();
  if (staff.some(s => s.email === email)) return alert('Ese email ya existe');
  staff.push({ id: 'staff-' + Date.now(), name, email, role, password });
  localStorage.setItem('staffUsers', JSON.stringify(staff));
  // also ensure in users store for login if used
  try {
    const users = JSON.parse(localStorage.getItem('users') || '[]');
    if (!users.some(u => (u.email||'').toLowerCase() === email)) {
      users.push({ id: Date.now(), name, email, password: (typeof hashPassword === 'function' ? hashPassword(password) : password), role, points: 0 });
      localStorage.setItem('users', JSON.stringify(users));
    }
  } catch (_) {}
  document.getElementById('teamModal')?.classList.remove('show');
  renderTeam();
}
function deleteStaff(id) {
  if (!confirm('¿Eliminar usuario del equipo?')) return;
  localStorage.setItem('staffUsers', JSON.stringify(getStaff().filter(s => s.id !== id)));
  renderTeam();
}

/* Backup */
function downloadStoreBackup() {
  const data = {
    exportedAt: new Date().toISOString(),
    version: 'absolut360-demo-backup',
    products: JSON.parse(localStorage.getItem('products') || '[]'),
    orders: JSON.parse(localStorage.getItem('orders') || '[]'),
    quotes: JSON.parse(localStorage.getItem('quotes') || '[]'),
    users: JSON.parse(localStorage.getItem('users') || '[]'),
    productReviews: JSON.parse(localStorage.getItem('productReviews') || '[]'),
    financeEntries: getFinanceEntries(),
    receipts: getReceipts(),
    staffUsers: getStaff()
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'absolut360-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  URL.revokeObjectURL(a.href);
}
function downloadStoreBackupSQL() {
  const products = JSON.parse(localStorage.getItem('products') || '[]');
  const orders = JSON.parse(localStorage.getItem('orders') || '[]');
  let sql = '-- Absolut 360 demo export (no es MySQL real)\n';
  sql += '-- Generado: ' + new Date().toISOString() + '\n\n';
  sql += 'CREATE TABLE IF NOT EXISTS products (id INT, name TEXT, price DECIMAL(10,2), stock INT);\n';
  products.forEach(p => {
    sql += `INSERT INTO products VALUES (${Number(p.id)}, '${String(p.name||'').replace(/'/g,"''")}', ${Number(p.price)||0}, ${Number(p.stock)||0});\n`;
  });
  sql += '\nCREATE TABLE IF NOT EXISTS orders (id TEXT, total DECIMAL(10,2), status TEXT, date TEXT);\n';
  orders.forEach(o => {
    sql += `INSERT INTO orders VALUES ('${String(o.id).replace(/'/g,"''")}', ${Number(o.total)||0}, '${String(o.status||'').replace(/'/g,"''")}', '${String(o.date||'')}');\n`;
  });
  const blob = new Blob([sql], { type: 'text/plain' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'absolut360-backup-' + new Date().toISOString().slice(0, 10) + '.sql';
  a.click();
  URL.revokeObjectURL(a.href);
}
function restoreStoreBackup() {
  const input = document.getElementById('restoreBackupInput');
  const file = input?.files?.[0];
  if (!file) return alert('Selecciona un archivo JSON');
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!confirm('Esto reemplazará los datos locales. ¿Continuar?')) return;
      ['products','orders','quotes','users','productReviews','financeEntries','receipts','staffUsers'].forEach(k => {
        if (data[k]) localStorage.setItem(k === 'financeEntries' ? 'financeEntries' : k, JSON.stringify(data[k]));
      });
      alert('Respaldo restaurado. Recarga la página.');
      location.reload();
    } catch (e) {
      alert('JSON inválido');
    }
  };
  reader.readAsText(file);
}
function renderBackupStatus() {
  const el = document.getElementById('emailjsStatus');
  if (!el) return;
  const cfg = (typeof getEmailJSConfig === 'function') ? getEmailJSConfig() : (typeof EMAILJS_CONFIG !== 'undefined' ? EMAILJS_CONFIG : { enabled: false });
  if (cfg.ready) {
    el.innerHTML = '<span class="u-5e253c52">● EmailJS listo (claves OK)</span>';
  } else if (cfg.enabled) {
    el.innerHTML = '<span class="u-38288887">● EmailJS activado — falta pegar publicKey / serviceId / templateId en app.js o localStorage EMAILJS_KEYS</span>';
  } else {
    el.innerHTML = '<span class="u-38288887">○ EmailJS desactivado (mailto + WhatsApp activos)</span>';
  }
}
function testEmailJSHint() {
  alert('Para activar EmailJS:\n1) Crea cuenta en https://www.emailjs.com\n2) Crea un Service y Template\n3) En app.js busca EMAILJS_CONFIG y pon:\n   enabled: true,\n   publicKey, serviceId, templateId\n4) Recarga la tienda.\n\nHasta entonces se usan mailto y WhatsApp.');
}

function adminGetQuotes() {
  if (typeof quotes !== 'undefined' && Array.isArray(quotes)) return quotes;
  return JSON.parse(localStorage.getItem('quotes') || '[]');
}
function adminSaveQuotes(list) {
  if (typeof quotes !== 'undefined') { quotes = list; }
  localStorage.setItem('quotes', JSON.stringify(list));
  if (typeof saveQuotes === 'function') try { saveQuotes(); } catch (_) {}
}

function adminOpenFormalizeQuote(id) {
  const list = adminGetQuotes();
  const q = list.find(x => x.id === id);
  if (!q) return (typeof showToast === 'function' ? showToast('Cotización no encontrada', 'error') : alert('No encontrada'));
  let overlay = document.getElementById('formalizeQuoteModal');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'formalizeQuoteModal';
    overlay.className = 'modal-overlay show';
    document.body.appendChild(overlay);
  }
  const suggested = q.amount != null ? Number(q.amount) : '';
  overlay.innerHTML = `
    <div class="modal" class="u-3658bb8f">
      <button class="modal-close" type="button" class="u-325f7162" aria-label="Cerrar">&times;</button>
      <h3 class="u-1f06255c">📤 Enviar cotización formal (PDF)</h3>
      <p class="u-adc56e16">${q.id} · ${q.name} · ${q.productName || ''}</p>
      <div class="u-01c9fbb7">
        <strong class="u-f0a08b5f">📧 Correo comercial (como en el video)</strong><br>
        La copia del PDF se envía a:<br>
        <code class="u-73f03650">${(typeof STORE_CONTACT !== 'undefined' && STORE_CONTACT.email) ? STORE_CONTACT.email : 'comercial@absolut-360.com'}</code>
        <div class="u-6be6b76b">Cliente recibe: <strong class="u-15f0c2e8">${q.email || 'sin email'}</strong></div>
      </div>
      <div class="form-group" class="u-a7409f75"><label class="u-525124ee">Monto total (S/)</label>
        <input type="number" id="fqAmount" min="0" step="0.01" value="${suggested}" class="u-23ff736e"></div>
      <div class="form-group" class="u-a7409f75"><label class="u-525124ee">Precio unitario (opcional)</label>
        <input type="number" id="fqUnit" min="0" step="0.01" value="${q.unitPrice != null ? q.unitPrice : ''}" class="u-23ff736e"></div>
      <div class="form-group" class="u-a7409f75"><label class="u-525124ee">Notas / detalle</label>
        <textarea id="fqNotes" rows="3" class="u-23ff736e">${(q.notes || '').replace(/</g,'&lt;')}</textarea></div>
      <div class="u-d5ca0e16">
        <button type="button" class="btn-primary" data-action="adminSendFormalQuote" data-arg="${q.id}">PDF + enviar correos</button>
        <button type="button" class="btn-ghost" data-action="closeFormalizeModal">Cancelar</button>
      </div>
    </div>`;
  overlay.querySelector('.modal-close').onclick = () => overlay.classList.remove('show');
  overlay.classList.add('show');
}

function adminSendFormalQuote(id) {
  const amount = Number(document.getElementById('fqAmount')?.value || 0);
  const unit = document.getElementById('fqUnit')?.value;
  const notes = document.getElementById('fqNotes')?.value || '';
  if (!amount || amount <= 0) {
    return (typeof showToast === 'function' ? showToast('Ingresa un monto válido', 'error') : alert('Monto inválido'));
  }
  let q;
  if (typeof formalizeQuote === 'function') {
    q = formalizeQuote(id, amount, unit === '' ? null : Number(unit), notes);
  } else {
    const list = adminGetQuotes();
    q = list.find(x => x.id === id);
    if (!q) return;
    q.amount = amount;
    q.unitPrice = unit === '' ? null : Number(unit);
    q.notes = notes;
    q.status = 'enviada';
    q.seenByAdmin = true;
    if (!q.token) q.token = (typeof genSecureToken === 'function' ? genSecureToken('COT') : 'T' + Math.random().toString(36).slice(2, 10).toUpperCase());
    adminSaveQuotes(list);
  }
  document.getElementById('formalizeQuoteModal')?.classList.remove('show');

  // 1) PDF de cotización (imprimir / guardar como PDF) — como en el video
  // PDF descargable + vista imprimible
  try { downloadQuotePDF(q.id); } catch (e) { console.warn(e); }
  try { printQuote(q.id, { autoPrint: false }); } catch (e) { console.warn(e); }

  let link;
  if (typeof getQuoteAcceptUrl === 'function') link = getQuoteAcceptUrl(q);
  else link = 'app.html?acceptQuote=' + encodeURIComponent(q.token);

  const storeEmail = (typeof STORE_CONTACT !== 'undefined' && STORE_CONTACT.email)
    ? STORE_CONTACT.email
    : 'comercial@absolut-360.com';

  const subjectClient = 'Cotización ' + q.id + ' — Absolut 360 (PDF)';
  const bodyClient = [
    'Hola ' + q.name + ',',
    '',
    'Adjuntamos / generamos tu cotización formal de Absolut 360 en PDF.',
    '',
    'Nº cotización: ' + q.id,
    'Producto: ' + (q.productName || '-'),
    'Cantidad: ' + (q.qty || 1),
    'Total: S/ ' + Number(q.amount || 0).toFixed(2),
    q.notes ? ('Detalle: ' + q.notes) : '',
    '',
    'Se abrió una ventana para Imprimir → Guardar como PDF.',
    'Adjunta ese PDF a este correo si lo envías manualmente.',
    '',
    'Para ACEPTAR la cotización abre este enlace:',
    link,
    '',
    '— Absolut 360',
    storeEmail
  ].filter(Boolean).join('\n');

  // 2) Correo al CLIENTE
  const mailtoClient = 'mailto:' + encodeURIComponent(q.email || '') +
    '?subject=' + encodeURIComponent(subjectClient) +
    '&body=' + encodeURIComponent(bodyClient);
  window.open(mailtoClient, '_blank');

  // 3) Copia al correo comercial (como se ve en el video)
  const subjectAdmin = 'Cotización PDF ' + q.id + ' → ' + (q.name || '');
  const bodyAdmin = [
    'Copia comercial — cotización formal enviada',
    '',
    'Nº: ' + q.id,
    'Cliente: ' + q.name,
    'Email cliente: ' + q.email,
    'Teléfono: ' + q.phone,
    'Producto: ' + (q.productName || '-'),
    'Cantidad: ' + (q.qty || 1),
    'Monto: S/ ' + Number(q.amount || 0).toFixed(2),
    q.notes ? ('Notas: ' + q.notes) : '',
    '',
    'Link aceptación: ' + link,
    '',
    'El PDF se generó en la ventana de impresión (Guardar como PDF).',
    '',
    'Destinatario comercial: ' + storeEmail
  ].filter(Boolean).join('\n');

  setTimeout(() => {
    const mailtoAdmin = 'mailto:' + encodeURIComponent(storeEmail) +
      '?subject=' + encodeURIComponent(subjectAdmin) +
      '&body=' + encodeURIComponent(bodyAdmin);
    window.open(mailtoAdmin, '_blank');
  }, 600);

  // 4) EmailJS automático (si hay claves)
  try {
    if (typeof sendGenericEmailJS === 'function') {
      sendGenericEmailJS({
        subject: subjectAdmin,
        message: bodyAdmin,
        client_name: q.name,
        order_id: q.id
      });
    } else if (typeof sendOrderEmailJS === 'function') {
      sendOrderEmailJS({
        id: q.id,
        userName: q.name,
        userEmail: q.email,
        userPhone: q.phone,
        total: q.amount,
        items: [{ name: q.productName, qty: q.qty }],
        paymentMethod: 'cotizacion',
        extraSubject: subjectAdmin,
        extraMessage: bodyAdmin
      });
    }
  } catch (_) {}

  const phone = String(q.phone || '').replace(/\D/g, '');
  if (phone && confirm('¿Abrir WhatsApp al cliente con el link de aceptación?')) {
    window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(
      'Hola ' + q.name + ', tu cotización ' + q.id + ' por S/ ' + Number(q.amount).toFixed(2) +
      ' está lista (PDF). Acéptala aquí: ' + link
    ), '_blank');
  }
  if (typeof showToast === 'function') {
    showToast('PDF + correo a cliente y a ' + storeEmail, 'success');
  }
  if (typeof renderAdminQuotes === 'function') renderAdminQuotes();
  if (typeof updateAdminBadges === 'function') updateAdminBadges();
}

function adminCopyQuoteLink(id) {
  const list = adminGetQuotes();
  const q = list.find(x => x.id === id);
  if (!q) return;
  if (!q.token) {
    q.token = (typeof genSecureToken === 'function' ? genSecureToken('COT') : 'T' + Math.random().toString(36).slice(2, 10).toUpperCase());
    adminSaveQuotes(list);
  }
  const link = (typeof getQuoteAcceptUrl === 'function')
    ? getQuoteAcceptUrl(q)
    : ('app.html?acceptQuote=' + q.token);
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(link).then(() => {
      if (typeof showToast === 'function') showToast('Link copiado', 'success');
    }).catch(() => prompt('Copia el link:', link));
  } else {
    prompt('Copia el link de aceptación:', link);
  }
}

window.adminOpenFormalizeQuote = adminOpenFormalizeQuote;
window.adminSendFormalQuote = adminSendFormalQuote;
window.adminCopyQuoteLink = adminCopyQuoteLink;


/* ===== Bandeja de correos (video Absolut 360) ===== */
function renderAdminEmails() {
  const list = document.getElementById('adminEmailsList');
  const countEl = document.getElementById('adminEmailsCount');
  if (!list) return;
  const emails = (typeof getSystemEmails === 'function')
    ? getSystemEmails()
    : JSON.parse(localStorage.getItem('systemEmails') || '[]');
  const unread = emails.filter(e => !e.read).length;
  if (countEl) countEl.textContent = emails.length + ' correos' + (unread ? ' · ' + unread + ' sin leer' : '');
  const badge = document.getElementById('badgeEmails');
  if (badge) {
    if (unread > 0) {
      badge.textContent = unread;
      badge.style.display = 'inline-flex';
      badge.classList.add('badge-alert');
    } else {
      badge.textContent = '';
      badge.style.display = 'none';
      badge.classList.remove('badge-alert');
    }
  }
  if (!emails.length) {
    list.innerHTML = adminEmptyHTML({
      icon: '📧',
      title: 'Bandeja vacía',
      text: 'Los correos se generan al aceptar cotizaciones o confirmar pedidos.',
      primaryLabel: 'Ver cotizaciones',
      primaryAction: "switchAdminSection('quotes')"
    });
    return;
  }
  list.innerHTML = emails.map(e => {
    const when = e.date ? new Date(e.date).toLocaleString('es') : '';
    const bodyPreview = String(e.body || '').slice(0, 180).replace(/</g, '&lt;') + (String(e.body||'').length > 180 ? '…' : '');
    return `<div class="order-row ${e.read ? '' : 'order-new'}">
      <div class="order-row-main">
        <div class="order-id">${e.read ? '' : '<span class="badge-new-order">NUEVO</span> '}📧 ${e.subject || '(sin asunto)'}</div>
        <div class="order-meta">Para: ${e.to || '—'} · ${when} · ${e.type || ''}</div>
        <div class="order-items">${bodyPreview}</div>
      </div>
      <div class="order-row-side">
        <div class="order-admin-actions">
          <button type="button" class="btn-primary btn-sm" data-action="adminOpenEmail" data-arg="${e.id}">Ver / Reenviar</button>
          <button type="button" class="btn-ghost btn-sm" data-action="adminMarkEmailRead" data-arg="${e.id}">Leído</button>
        </div>
      </div>
    </div>`;
  }).join('');
}

function adminOpenEmail(id) {
  const emails = (typeof getSystemEmails === 'function')
    ? getSystemEmails()
    : JSON.parse(localStorage.getItem('systemEmails') || '[]');
  const e = emails.find(x => x.id === id);
  if (!e) return;
  e.read = true;
  localStorage.setItem('systemEmails', JSON.stringify(emails));
  const mailto = 'mailto:' + encodeURIComponent(e.to || '') +
    '?subject=' + encodeURIComponent(e.subject || '') +
    '&body=' + encodeURIComponent(e.body || '');
  if (typeof showEmailSentModal === 'function') {
    showEmailSentModal({
      title: 'Correo del sistema',
      subject: e.subject,
      body: e.body,
      to: e.to,
      mailto
    });
  } else {
    window.open(mailto, '_blank');
  }
  renderAdminEmails();
}

function adminMarkEmailRead(id) {
  const emails = JSON.parse(localStorage.getItem('systemEmails') || '[]');
  const e = emails.find(x => x.id === id);
  if (e) e.read = true;
  localStorage.setItem('systemEmails', JSON.stringify(emails));
  renderAdminEmails();
}

function adminMarkAllEmailsRead() {
  const emails = JSON.parse(localStorage.getItem('systemEmails') || '[]');
  emails.forEach(e => e.read = true);
  localStorage.setItem('systemEmails', JSON.stringify(emails));
  renderAdminEmails();
  if (typeof showToast === 'function') showToast('Correos marcados como leídos', 'success');
}

function adminClearEmails() {
  if (!confirm('¿Vaciar la bandeja de correos del sistema?')) return;
  localStorage.setItem('systemEmails', '[]');
  renderAdminEmails();
}

window.renderAdminEmails = renderAdminEmails;
window.adminOpenEmail = adminOpenEmail;
window.adminMarkEmailRead = adminMarkEmailRead;
window.adminMarkAllEmailsRead = adminMarkAllEmailsRead;
window.adminClearEmails = adminClearEmails;


/* Día 1–2: EmailJS desde panel */
function saveEmailJSKeysFromAdmin() {
  const publicKey = (document.getElementById('ejPublicKey') || {}).value || '';
  const serviceId = (document.getElementById('ejServiceId') || {}).value || '';
  const templateId = (document.getElementById('ejTemplateId') || {}).value || '';
  if (!publicKey || !serviceId || !templateId) {
    if (typeof showToast === 'function') showToast('Completa Public Key, Service ID y Template ID', 'warning');
    return;
  }
  localStorage.setItem('EMAILJS_KEYS', JSON.stringify({
    enabled: true,
    publicKey: publicKey.trim(),
    serviceId: serviceId.trim(),
    templateId: templateId.trim()
  }));
  try { if (typeof initEmailJSFromConfig === 'function') initEmailJSFromConfig(); } catch (_) {}
  if (typeof updateEmailJSStatus === 'function') updateEmailJSStatus();
  if (typeof showToast === 'function') showToast('Claves EmailJS guardadas en este navegador', 'success');
}

function testEmailJSSend() {
  if (typeof isEmailJSReady !== 'function' || !isEmailJSReady()) {
    alert('EmailJS aún no está listo. Guarda las 3 claves y recarga si hace falta.');
    return;
  }
  const to = (typeof STORE_CONTACT !== 'undefined' && STORE_CONTACT.email) || 'comercial@absolut-360.com';
  sendGenericEmailJS({
    subject: 'Prueba EmailJS — Absolut 360',
    message: 'Este es un correo de prueba desde el panel admin.\nFecha: ' + new Date().toLocaleString('es'),
    client_name: 'Admin',
    order_id: 'TEST'
  }).then(ok => {
    if (typeof showToast === 'function') showToast(ok ? 'Correo de prueba enviado' : 'Falló el envío (revisa template/service)', ok ? 'success' : 'error');
  });
}

function loadEmailJSKeysIntoForm() {
  try {
    const saved = JSON.parse(localStorage.getItem('EMAILJS_KEYS') || 'null');
    if (!saved) return;
    const a = document.getElementById('ejPublicKey');
    const b = document.getElementById('ejServiceId');
    const c = document.getElementById('ejTemplateId');
    if (a && saved.publicKey) a.value = saved.publicKey;
    if (b && saved.serviceId) b.value = saved.serviceId;
    if (c && saved.templateId) c.value = saved.templateId;
  } catch (_) {}
}

// auto-load when profile/settings section may show
document.addEventListener('DOMContentLoaded', function () {
  try { loadEmailJSKeysIntoForm(); } catch (_) {}
  try { if (typeof updateEmailJSStatus === 'function') updateEmailJSStatus(); } catch (_) {}
});

window.saveEmailJSKeysFromAdmin = saveEmailJSKeysFromAdmin;
window.testEmailJSSend = testEmailJSSend;
window.loadEmailJSKeysIntoForm = loadEmailJSKeysIntoForm;


/* ===== Día 7: Reclamaciones en panel ===== */
function getClaimsList() {
  try { return JSON.parse(localStorage.getItem('claims') || '[]'); } catch (_) { return []; }
}
function saveClaimsList(list) {
  localStorage.setItem('claims', JSON.stringify(list));
}

function renderAdminClaims() {
  const list = document.getElementById('adminClaimsList');
  const countEl = document.getElementById('adminClaimsCount');
  if (!list) return;
  let rows = getClaimsList();
  const q = (document.getElementById('adminClaimsSearch')?.value || '').toLowerCase().trim();
  const filter = document.getElementById('adminClaimsFilter')?.value || 'all';
  if (filter === 'nuevos') rows = rows.filter(c => c.seenByAdmin === false);
  else if (filter === 'reclamo') rows = rows.filter(c => (c.type || '') === 'reclamo');
  else if (filter === 'queja') rows = rows.filter(c => (c.type || '') === 'queja');
  if (q) {
    rows = rows.filter(c => {
      const hay = [c.id, c.name, c.email, c.phone, c.doc, c.order, c.detail, c.request, c.type].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }
  const all = getClaimsList();
  const unseen = all.filter(c => c.seenByAdmin === false).length;
  if (countEl) {
    countEl.textContent = rows.length + ' de ' + all.length +
      (unseen ? ' · ' + unseen + ' nueva' + (unseen > 1 ? 's' : '') : '');
  }
  const badge = document.getElementById('badgeClaims');
  if (badge) {
    if (unseen > 0) {
      badge.textContent = unseen;
      badge.style.display = 'inline-flex';
      badge.classList.add('badge-alert');
    } else {
      badge.textContent = '';
      badge.style.display = 'none';
      badge.classList.remove('badge-alert');
    }
  }

  if (!rows.length) {
    list.innerHTML = adminEmptyHTML({
      icon: all.length ? '🔎' : '📕',
      title: all.length ? 'Sin resultados' : 'Sin reclamaciones',
      text: all.length
        ? 'Ninguna reclamación coincide con el filtro.'
        : 'Cuando un cliente envíe el libro de reclamaciones, aparecerá aquí.',
      primaryLabel: all.length ? 'Limpiar filtro' : 'Ver formulario',
      primaryAction: all.length
        ? "document.getElementById('adminClaimsSearch').value='';document.getElementById('adminClaimsFilter').value='all';renderAdminClaims();"
        : "location.href='reclamaciones.html'"
    });
    return;
  }

  const esc = (typeof escapeHtml === 'function') ? escapeHtml : (s) => String(s || '');
  list.innerHTML = rows.map(c => {
    const isNew = c.seenByAdmin === false;
    const typeLabel = c.type === 'queja' ? 'Queja' : 'Reclamo';
    const phone = String(c.phone || '').replace(/\D/g, '');
    const wa = phone
      ? `https://wa.me/${phone}?text=${encodeURIComponent('Hola ' + (c.name || '') + ', sobre tu ' + typeLabel.toLowerCase() + ' ' + (c.id || '') + ': ')}`
      : '#';
    const mail = 'mailto:' + encodeURIComponent(c.email || '') +
      '?subject=' + encodeURIComponent('Respuesta ' + typeLabel + ' ' + (c.id || '')) +
      '&body=' + encodeURIComponent('Hola ' + (c.name || '') + ',\n\nRespecto a tu ' + typeLabel.toLowerCase() + ' ' + (c.id || '') + ':\n\n');
    return `
      <div class="order-row${isNew ? ' order-new' : ''}">
        <div class="order-row-main">
          <div class="u-36eedc12">
            <strong class="order-id">${esc(c.id)}</strong>
            ${isNew ? '<span class="badge-new-order">NUEVA</span>' : ''}
            <span class="status-pill ${c.type === 'queja' ? 'offer' : 'low'}">${typeLabel}</span>
          </div>
          <div class="order-meta">${esc(c.name)} · ${esc(c.email)} · ${esc(c.phone)} · ${c.date ? new Date(c.date).toLocaleString('es') : ''}</div>
          <div class="order-items">
            ${c.doc ? '<div>Doc: ' + esc(c.doc) + '</div>' : ''}
            ${c.order ? '<div>Pedido: ' + esc(c.order) + '</div>' : ''}
            <div class="u-9e3c4ccb"><strong>Detalle:</strong> ${esc((c.detail || '').slice(0, 280))}${(c.detail || '').length > 280 ? '…' : ''}</div>
            ${c.request ? '<div class="u-a18ac805"><strong>Pedido:</strong> ' + esc(c.request) + '</div>' : ''}
          </div>
        </div>
        <div class="order-row-side">
          <div class="order-admin-actions">
            <a class="btn-secondary btn-sm" href="${wa}" target="_blank" rel="noopener" class="u-116e33d4">💬 WA</a>
            <a class="btn-ghost btn-sm" href="${mail}" class="u-116e33d4">✉️ Email</a>
            <button type="button" class="btn-ghost btn-sm" data-action="adminMarkClaimSeen" data-arg="${esc(c.id)}">✓ Vista</button>
            <button type="button" class="btn-ghost btn-sm" data-action="adminDeleteClaim" data-arg="${esc(c.id)}">🗑️</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

function adminMarkClaimSeen(id) {
  const list = getClaimsList();
  const c = list.find(x => x.id === id);
  if (c) c.seenByAdmin = true;
  saveClaimsList(list);
  renderAdminClaims();
  try { updateAdminNavBadges(); } catch (_) {}
}
function adminMarkAllClaimsSeen() {
  const list = getClaimsList();
  list.forEach(c => { c.seenByAdmin = true; });
  saveClaimsList(list);
  renderAdminClaims();
  if (typeof showToast === 'function') showToast('Reclamaciones marcadas como vistas', 'success');
  try { updateAdminNavBadges(); } catch (_) {}
}
function adminDeleteClaim(id) {
  if (!confirm('¿Eliminar esta reclamación?')) return;
  saveClaimsList(getClaimsList().filter(c => c.id !== id));
  renderAdminClaims();
  try { updateAdminNavBadges(); } catch (_) {}
}

window.renderAdminClaims = renderAdminClaims;
window.adminMarkClaimSeen = adminMarkClaimSeen;
window.adminMarkAllClaimsSeen = adminMarkAllClaimsSeen;
window.adminDeleteClaim = adminDeleteClaim;


/* CLAIMS-ADMIN-BIND */
document.addEventListener('DOMContentLoaded', function () {
  const f = document.getElementById('adminClaimsFilter');
  const s = document.getElementById('adminClaimsSearch');
  if (f) f.addEventListener('change', function () { try { renderAdminClaims(); } catch (_) {} });
  if (s) s.addEventListener('input', function () { try { renderAdminClaims(); } catch (_) {} });
});

window.switchAdminSection = switchAdminSection;
window.updateAdminNavBadges = updateAdminNavBadges;


/* ===== Control de negocio: venta multi-canal ===== */
function openManualSaleModal() {
  const modal = document.getElementById('manualSaleModal');
  const sel = document.getElementById('manualSaleProduct');
  if (sel) {
    const list = (typeof products !== 'undefined' && products.length) ? products : [];
    sel.innerHTML = list.length
      ? list.map(p => `<option value="${p.id}">${p.name} — S/ ${Number(p.price || 0).toFixed(2)}</option>`).join('')
      : '<option value="">Sin productos en catálogo</option>';
  }
  if (modal) modal.classList.add('show');
}
function closeManualSaleModal() {
  document.getElementById('manualSaleModal')?.classList.remove('show');
}
function saveManualSale() {
  const channel = document.getElementById('manualSaleChannel')?.value || 'admin';
  const client = (document.getElementById('manualSaleClient')?.value || 'Cliente canal').trim();
  const productId = document.getElementById('manualSaleProduct')?.value;
  const qty = Math.max(1, parseInt(document.getElementById('manualSaleQty')?.value, 10) || 1);
  const pay = document.getElementById('manualSalePayment')?.value || 'pagado';
  const note = (document.getElementById('manualSaleNote')?.value || '').trim();
  const p = (typeof products !== 'undefined' ? products : []).find(x => String(x.id) === String(productId));
  if (!p) {
    if (typeof showToast === 'function') showToast('Selecciona un producto del catálogo', 'error');
    return;
  }
  let total = parseFloat(document.getElementById('manualSaleTotal')?.value);
  if (!Number.isFinite(total) || total < 0) total = qty * (Number(p.price) || 0);
  const id = 'ORD-' + Date.now().toString(36).toUpperCase();
  const order = {
    id,
    userId: null,
    userName: client,
    userEmail: '',
    client_name: client,
    client_email: '',
    items: [{ id: p.id, name: p.name, qty, price: Number(p.price) || 0, quantity: qty }],
    total,
    status: pay === 'pagado' ? 'completado' : 'pendiente',
    paymentStatus: pay,
    payment_status: pay,
    paymentMethod: channel,
    channel,
    sales_channel: channel,
    note,
    date: new Date().toISOString(),
    created_at: new Date().toISOString(),
    seenByAdmin: true
  };
  if (typeof orders === 'undefined') window.orders = [];
  orders.unshift(order);
  try {
    if (typeof saveOrders === 'function') saveOrders();
    else localStorage.setItem('orders', JSON.stringify(orders));
  } catch (_) {}
  // Descontar stock si hay
  if (p.stock != null) {
    p.stock = Math.max(0, (p.stock || 0) - qty);
    p.inStock = p.stock > 0;
    try { if (typeof saveProducts === 'function') saveProducts(); } catch (_) {}
  }
  // Sync API si existe
  try {
    if (typeof DbApi !== 'undefined' && DbApi.createOrder) {
      DbApi.createOrder({
        id: order.id,
        client_name: client,
        client_email: '',
        items: order.items,
        total,
        status: order.status,
        payment_status: pay,
        channel
      }).catch(function () {});
    }
  } catch (_) {}
  closeManualSaleModal();
  try { renderAdminDashboard(); } catch (_) {}
  try { renderAdminOrders(); } catch (_) {}
  try { if (window.A360SalesAnalytics) A360SalesAnalytics.renderSalesAnalytics(); } catch (_) {}
  if (typeof showToast === 'function') showToast('Venta ' + id + ' registrada (' + channel + ')', 'success');
  if (typeof logActivity === 'function') logActivity('venta', 'Venta manual ' + id + ' canal ' + channel + ' S/ ' + total);
}
window.openManualSaleModal = openManualSaleModal;
window.closeManualSaleModal = closeManualSaleModal;
window.saveManualSale = saveManualSale;
