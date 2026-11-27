/**
 * Absolut 360 — Mejoras admin: Excel, preview producto, empresa, cotizaciones avanzadas
 * Cargar después de admin.js / app.js
 */
(function (global) {
  'use strict';

  /* ========== EMPRESA / CONFIGURACIÓN ========== */
  const COMPANY_KEY = 'absolut360_company';
  const DEFAULT_COMPANY = {
    name: 'Absolut 360',
    legalName: 'Absolut 360 S.A.C.',
    ruc: '',
    email: 'comercial@absolut-360.com',
    phone: '+51 901 345 791',
    whatsapp: '51901345791',
    address: 'Lima, Perú',
    logoDataUrl: '',
    website: '',
    payments: {
      yape: true,
      plin: true,
      transferencia: true,
      tarjeta: true,
      efectivo: false,
      yapeNumber: '',
      plinNumber: '',
      bankAccount: '',
      bankName: 'BCP'
    },
    claimsEmail: 'comercial@absolut-360.com',
    claimsPhone: '+51 901 345 791',
    notes: ''
  };

  function getCompany() {
    try {
      const raw = localStorage.getItem(COMPANY_KEY);
      if (!raw) return { ...DEFAULT_COMPANY };
      return { ...DEFAULT_COMPANY, ...JSON.parse(raw), payments: { ...DEFAULT_COMPANY.payments, ...(JSON.parse(raw).payments || {}) } };
    } catch (_) {
      return { ...DEFAULT_COMPANY };
    }
  }

  function saveCompany(data) {
    localStorage.setItem(COMPANY_KEY, JSON.stringify(data));
    applyCompanyBranding();
    return data;
  }

  function applyCompanyBranding() {
    const c = getCompany();
    // Logo en header tienda y admin
    document.querySelectorAll('[data-store-logo], .logo-img, .site-logo img, #storeLogo, #adminLogo').forEach(el => {
      if (c.logoDataUrl) {
        if (el.tagName === 'IMG') {
          el.src = c.logoDataUrl;
          el.style.display = '';
        } else {
          el.innerHTML = `<img src="${c.logoDataUrl}" alt="${c.name}" style="max-height:40px;max-width:140px;object-fit:contain">`;
        }
      }
    });
    document.querySelectorAll('[data-store-name]').forEach(el => {
      el.textContent = c.name || 'Absolut 360';
    });
    // Actualizar STORE_CONTACT si existe
    try {
      if (typeof STORE_CONTACT !== 'undefined') {
        if (c.email) STORE_CONTACT.email = c.email;
        if (c.whatsapp) STORE_CONTACT.whatsapp = c.whatsapp;
        if (c.name) STORE_CONTACT.name = c.name;
      }
    } catch (_) {}
  }

  /* ========== EXPORT EXCEL (CSV UTF-8 BOM, abre en Excel) ========== */
  function downloadExcelCSV(filename, headers, rows) {
    const esc = (v) => {
      const s = v == null ? '' : String(v);
      return /[";\n,]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [headers.map(esc).join(';')];
    rows.forEach(r => lines.push(r.map(esc).join(';')));
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename.endsWith('.csv') ? filename : filename + '.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function exportProductsExcel() {
    const list = (typeof products !== 'undefined' && products) ? products : [];
    const headers = ['ID', 'SKU', 'Nombre', 'Categoría', 'Precio (S/)', 'Precio anterior', 'Stock', 'Costo', 'Margen %', 'IGV %', 'Rating', 'Reseñas', 'En stock', 'Oferta', 'Nuevo', 'Descripción'];
    const rows = list.map(p => [
      p.id, p.sku || '', p.name || '', p.category || '',
      Number(p.price || 0).toFixed(2), p.oldPrice != null ? Number(p.oldPrice).toFixed(2) : '',
      p.stock || 0, p.cost || '', p.margin || '', p.igv || '',
      p.rating || '', p.reviews || '', p.inStock ? 'Sí' : 'No', p.offer ? 'Sí' : 'No', p.isNew ? 'Sí' : 'No',
      (p.description || '').replace(/\n/g, ' ')
    ]);
    downloadExcelCSV(`productos_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    if (typeof showToast === 'function') showToast('📥 Productos exportados a Excel (CSV)');
  }

  function exportOrdersExcel() {
    const list = (typeof orders !== 'undefined' && orders) ? orders : JSON.parse(localStorage.getItem('orders') || '[]');
    const headers = ['ID', 'Fecha', 'Cliente', 'Email', 'Total (S/)', 'Descuento', 'Estado', 'Pago', 'Items'];
    const rows = list.map(o => [
      o.id, o.date || o.createdAt || '', o.customerName || o.name || '', o.email || '',
      Number(o.total || 0).toFixed(2), Number(o.discount || 0).toFixed(2),
      o.status || '', o.paymentStatus || '',
      (o.items || []).map(i => `${i.name} x${i.qty}`).join(' | ')
    ]);
    downloadExcelCSV(`pedidos_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    if (typeof showToast === 'function') showToast('📥 Pedidos exportados a Excel');
  }

  function exportClientsExcel() {
    const list = (typeof users !== 'undefined' && users) ? users.filter(u => u.role === 'client') : [];
    const headers = ['ID', 'Nombre', 'Email', 'Teléfono', 'Dirección', 'Puntos', 'Nivel', 'Registro'];
    const rows = list.map(c => [
      c.id, c.name || '', c.email || '', c.phone || '', c.address || '',
      c.points || 0, c.level || '', c.createdAt || ''
    ]);
    downloadExcelCSV(`clientes_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    if (typeof showToast === 'function') showToast('📥 Clientes exportados a Excel');
  }

  function exportQuotesExcel() {
    const list = (typeof quotes !== 'undefined' && quotes) ? quotes : JSON.parse(localStorage.getItem('quotes') || '[]');
    const headers = ['ID', 'Fecha', 'Tipo', 'Cliente', 'Empresa', 'RUC/DNI', 'Email', 'Teléfono', 'Producto', 'Cant.', 'Descuento %', 'IGV', 'Monto', 'Estado', 'Notas internas', 'Mensaje'];
    const rows = list.map(q => [
      q.id, q.date || q.createdAt || '', q.clientType || 'persona', q.name || '',
      q.company || '', q.document || '', q.email || '', q.phone || '',
      q.productName || '', q.qty || 1, q.discountPercent || 0, q.includeIgv ? 'Sí' : 'No',
      q.amount != null ? Number(q.amount).toFixed(2) : '', q.status || '',
      q.internalNotes || '', (q.message || '').replace(/\n/g, ' ')
    ]);
    downloadExcelCSV(`cotizaciones_${new Date().toISOString().slice(0, 10)}.csv`, headers, rows);
    if (typeof showToast === 'function') showToast('📥 Cotizaciones exportadas a Excel');
  }

  /* ========== PREVIEW EN VIVO DEL PRODUCTO ========== */
  function ensureProductPreviewUI() {
    const form = document.getElementById('productForm');
    if (!form || document.getElementById('productLivePreview')) return;

    const box = document.createElement('div');
    box.id = 'productLivePreview';
    box.className = 'product-live-preview';
    box.innerHTML = `
      <div class="plp-head">Vista previa en tienda</div>
      <div class="plp-card" id="plpCard">
        <div class="plp-img-wrap"><img id="plpImg" src="" alt=""></div>
        <div class="plp-body">
          <span class="plp-cat" id="plpCat">Categoría</span>
          <h4 id="plpName">Nombre del producto</h4>
          <div class="plp-price-row">
            <span class="plp-price" id="plpPrice">S/ 0.00</span>
            <span class="plp-old" id="plpOld"></span>
          </div>
          <div class="plp-meta" id="plpMeta"></div>
          <p class="plp-desc" id="plpDesc"></p>
        </div>
      </div>
      <p class="plp-hint">Se actualiza al editar los campos del formulario</p>
    `;
    form.parentNode.insertBefore(box, form);

    const ids = ['pName', 'pCategory', 'pPrice', 'pOldPrice', 'pStock', 'pDescription', 'pOffer', 'pInStock', 'pIsNew'];
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('input', updateProductLivePreview);
      el.addEventListener('change', updateProductLivePreview);
    });
    // Imagen
    const imgInput = document.getElementById('pImage') || document.getElementById('productImageInput');
    if (imgInput) imgInput.addEventListener('change', () => setTimeout(updateProductLivePreview, 200));
    updateProductLivePreview();
  }

  function updateProductLivePreview() {
    const name = document.getElementById('pName')?.value || 'Nombre del producto';
    const cat = document.getElementById('pCategory')?.value || 'Categoría';
    const price = parseFloat(document.getElementById('pPrice')?.value) || 0;
    const old = parseFloat(document.getElementById('pOldPrice')?.value) || 0;
    const stock = parseInt(document.getElementById('pStock')?.value, 10);
    const desc = document.getElementById('pDescription')?.value || '';
    const offer = document.getElementById('pOffer')?.checked;
    const inStock = document.getElementById('pInStock')?.checked !== false;
    const isNew = document.getElementById('pIsNew')?.checked;

    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    set('plpName', name);
    set('plpCat', cat);
    set('plpPrice', 'S/ ' + price.toFixed(2));
    const oldEl = document.getElementById('plpOld');
    if (oldEl) {
      if (old > price && old > 0) {
        oldEl.textContent = 'S/ ' + old.toFixed(2);
        oldEl.style.display = '';
      } else {
        oldEl.textContent = '';
        oldEl.style.display = 'none';
      }
    }
    const meta = [];
    if (offer) meta.push('🔥 Oferta');
    if (isNew) meta.push('✨ Nuevo');
    if (!inStock || stock === 0) meta.push('Agotado');
    else if (!isNaN(stock)) meta.push(`Stock: ${stock}`);
    set('plpMeta', meta.join(' · '));
    set('plpDesc', desc.slice(0, 120) + (desc.length > 120 ? '…' : ''));

    const img = document.getElementById('plpImg');
    if (img) {
      const preview = document.getElementById('imagePreview') || document.querySelector('#productModal img#previewImg, #productModal .image-preview img');
      let src = '';
      if (preview && preview.src && !preview.src.endsWith('#')) src = preview.src;
      if (!src && typeof productImages !== 'undefined' && productImages[0]?.dataUrl) src = productImages[0].dataUrl;
      if (!src && typeof DEFAULT_IMAGE !== 'undefined') src = DEFAULT_IMAGE;
      img.src = src || '';
      img.style.display = src ? '' : 'none';
    }
  }

  /* ========== SECCIÓN CONFIGURACIÓN EMPRESA EN ADMIN ========== */
  function renderCompanySettings() {
    const section = document.getElementById('section-settings');
    if (!section) return;
    const c = getCompany();
    const pay = c.payments || {};
    section.innerHTML = `
      <div class="admin-page-head">
        <div>
          <p class="admin-eyebrow">Configuración</p>
          <h2 class="admin-page-title">Empresa y pagos</h2>
          <p class="admin-page-sub">Logo, datos fiscales, métodos de pago y reclamaciones</p>
        </div>
      </div>
      <div class="settings-grid">
        <div class="glass settings-card">
          <h3>Identidad</h3>
          <div class="form-group">
            <label>Logo de la tienda</label>
            <div class="logo-upload-row">
              <div class="logo-preview-box" id="companyLogoPreview">
                ${c.logoDataUrl ? `<img src="${c.logoDataUrl}" alt="Logo">` : '<span>Sin logo</span>'}
              </div>
              <div>
                <input type="file" id="companyLogoInput" accept="image/*">
                <button type="button" class="btn-ghost btn-sm" id="companyLogoClear">Quitar logo</button>
              </div>
            </div>
          </div>
          <div class="form-group"><label>Nombre comercial</label>
            <input type="text" id="coName" value="${esc(c.name)}"></div>
          <div class="form-group"><label>Razón social</label>
            <input type="text" id="coLegal" value="${esc(c.legalName)}"></div>
          <div class="form-group"><label>RUC</label>
            <input type="text" id="coRuc" value="${esc(c.ruc)}" placeholder="20XXXXXXXXX"></div>
          <div class="form-group"><label>Email comercial</label>
            <input type="email" id="coEmail" value="${esc(c.email)}"></div>
          <div class="form-group"><label>WhatsApp (con código país)</label>
            <input type="text" id="coWa" value="${esc(c.whatsapp)}" placeholder="51901345791"></div>
          <div class="form-group"><label>Teléfono visible</label>
            <input type="text" id="coPhone" value="${esc(c.phone)}"></div>
          <div class="form-group"><label>Dirección</label>
            <input type="text" id="coAddress" value="${esc(c.address)}"></div>
        </div>
        <div class="glass settings-card">
          <h3>Métodos de pago</h3>
          <p class="settings-hint">Se muestran en checkout y en el libro de reclamaciones / tienda.</p>
          <label class="switch-label"><input type="checkbox" id="payYape" ${pay.yape ? 'checked' : ''}> Yape</label>
          <div class="form-group"><label>Número Yape</label><input type="text" id="payYapeNum" value="${esc(pay.yapeNumber)}"></div>
          <label class="switch-label"><input type="checkbox" id="payPlin" ${pay.plin ? 'checked' : ''}> Plin</label>
          <div class="form-group"><label>Número Plin</label><input type="text" id="payPlinNum" value="${esc(pay.plinNumber)}"></div>
          <label class="switch-label"><input type="checkbox" id="payTrans" ${pay.transferencia ? 'checked' : ''}> Transferencia bancaria</label>
          <div class="form-group"><label>Banco</label><input type="text" id="payBank" value="${esc(pay.bankName)}"></div>
          <div class="form-group"><label>Cuenta / CCI</label><input type="text" id="payAccount" value="${esc(pay.bankAccount)}"></div>
          <label class="switch-label"><input type="checkbox" id="payCard" ${pay.tarjeta ? 'checked' : ''}> Tarjeta (pasarela)</label>
          <label class="switch-label"><input type="checkbox" id="payCash" ${pay.efectivo ? 'checked' : ''}> Efectivo / contra entrega</label>
          <hr class="hr-soft">
          <h3>Reclamaciones</h3>
          <div class="form-group"><label>Email libro de reclamaciones</label>
            <input type="email" id="coClaimsEmail" value="${esc(c.claimsEmail)}"></div>
          <div class="form-group"><label>Teléfono reclamaciones</label>
            <input type="text" id="coClaimsPhone" value="${esc(c.claimsPhone)}"></div>
          <div class="form-group"><label>Notas internas (solo admin)</label>
            <textarea id="coNotes" rows="3">${esc(c.notes)}</textarea></div>
          <button type="button" class="btn-primary" id="saveCompanyBtn" style="margin-top:12px;width:100%">💾 Guardar configuración</button>
        </div>
      </div>
    `;

    document.getElementById('companyLogoInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const prev = document.getElementById('companyLogoPreview');
        if (prev) prev.innerHTML = `<img src="${reader.result}" alt="Logo">`;
        prev._pendingLogo = reader.result;
      };
      reader.readAsDataURL(file);
    });
    document.getElementById('companyLogoClear')?.addEventListener('click', () => {
      const prev = document.getElementById('companyLogoPreview');
      if (prev) { prev.innerHTML = '<span>Sin logo</span>'; prev._pendingLogo = ''; }
      document.getElementById('companyLogoInput').value = '';
    });
    document.getElementById('saveCompanyBtn')?.addEventListener('click', () => {
      const prev = document.getElementById('companyLogoPreview');
      const next = {
        ...getCompany(),
        name: val('coName'),
        legalName: val('coLegal'),
        ruc: val('coRuc'),
        email: val('coEmail'),
        whatsapp: val('coWa'),
        phone: val('coPhone'),
        address: val('coAddress'),
        claimsEmail: val('coClaimsEmail'),
        claimsPhone: val('coClaimsPhone'),
        notes: val('coNotes'),
        logoDataUrl: prev && prev._pendingLogo !== undefined ? prev._pendingLogo : (getCompany().logoDataUrl || ''),
        payments: {
          yape: !!document.getElementById('payYape')?.checked,
          plin: !!document.getElementById('payPlin')?.checked,
          transferencia: !!document.getElementById('payTrans')?.checked,
          tarjeta: !!document.getElementById('payCard')?.checked,
          efectivo: !!document.getElementById('payCash')?.checked,
          yapeNumber: val('payYapeNum'),
          plinNumber: val('payPlinNum'),
          bankName: val('payBank'),
          bankAccount: val('payAccount')
        }
      };
      if (prev && prev.querySelector('img') && prev._pendingLogo === undefined) {
        next.logoDataUrl = prev.querySelector('img').src;
      }
      if (prev && !prev.querySelector('img') && prev._pendingLogo === '') next.logoDataUrl = '';
      saveCompany(next);
      if (typeof showToast === 'function') showToast('✅ Configuración de empresa guardada');
    });
  }

  function val(id) {
    return (document.getElementById(id)?.value || '').trim();
  }
  function esc(s) {
    return String(s || '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  /* ========== COTIZACIÓN AVANZADA (persona / empresa) ========== */
  function enhanceQuoteModal() {
    // Monkey-patch openQuoteModal to richer form if available
    const original = global.openQuoteModal;
    if (typeof original !== 'function') return;

    global.openQuoteModal = function (productId) {
      original.call(this, productId);
      setTimeout(() => injectQuoteExtras(productId), 50);
    };
  }

  function injectQuoteExtras(productId) {
    const form = document.getElementById('quoteRequestForm');
    if (!form || form.querySelector('#quoteClientType')) return;

    const extras = document.createElement('div');
    extras.className = 'quote-extras';
    extras.innerHTML = `
      <div class="form-group">
        <label>Tipo de cliente</label>
        <select id="quoteClientType">
          <option value="persona">Persona natural</option>
          <option value="empresa">Empresa</option>
        </select>
      </div>
      <div class="form-group u-hidden" id="quoteCompanyGroup">
        <label>Razón social / Empresa</label>
        <input type="text" id="quoteCompany" placeholder="Nombre de la empresa">
      </div>
      <div class="form-group">
        <label id="quoteDocLabel">DNI</label>
        <input type="text" id="quoteDocument" placeholder="Documento">
      </div>
      <div class="form-grid u-grid-2">
        <div class="form-group">
          <label>Descuento solicitado %</label>
          <input type="number" id="quoteDiscountPct" min="0" max="50" step="1" value="0">
        </div>
        <div class="form-group">
          <label>Incluir IGV</label>
          <select id="quoteIgv">
            <option value="1">Sí (18%)</option>
            <option value="0">No</option>
          </select>
        </div>
      </div>
      <div class="form-group">
        <label>Notas internas (solo admin verá al responder)</label>
        <textarea id="quoteInternalNotes" rows="2" placeholder="Opcional: presupuesto, plazo, condiciones..."></textarea>
      </div>
    `;
    const msg = form.querySelector('#quoteMessage')?.closest('.form-group');
    if (msg) form.insertBefore(extras, msg);
    else form.insertBefore(extras, form.querySelector('button[type="submit"]'));

    const typeSel = document.getElementById('quoteClientType');
    typeSel?.addEventListener('change', () => {
      const emp = typeSel.value === 'empresa';
      const g = document.getElementById('quoteCompanyGroup');
      if (g) { g.classList.toggle('u-hidden', !emp); }
      const lab = document.getElementById('quoteDocLabel');
      if (lab) lab.textContent = emp ? 'RUC' : 'DNI';
    });

    // Hook submit to include extras
    form.addEventListener('submit', function onExtras(e) {
      // data se captura en createQuoteRequest vía campos del form si el original los lee;
      // guardamos en session para createQuoteRequest patch
      try {
        window.__quoteExtras = {
          clientType: document.getElementById('quoteClientType')?.value || 'persona',
          company: document.getElementById('quoteCompany')?.value || '',
          document: document.getElementById('quoteDocument')?.value || '',
          discountPercent: parseFloat(document.getElementById('quoteDiscountPct')?.value) || 0,
          includeIgv: document.getElementById('quoteIgv')?.value === '1',
          internalNotes: document.getElementById('quoteInternalNotes')?.value || ''
        };
      } catch (_) {}
    }, true);
  }

  // Enrich createQuoteRequest
  const _create = global.createQuoteRequest;
  if (typeof _create === 'function') {
    global.createQuoteRequest = function (data) {
      const ex = window.__quoteExtras || {};
      const merged = { ...data, ...ex, currency: 'PEN' };
      window.__quoteExtras = null;
      return _create.call(this, merged);
    };
  }

  /* ========== CLIENTES: registro + acceso productos ========== */
  function ensureClientCanBrowseProducts() {
    // Clientes autenticados ven el catálogo completo; sin restricción extra
    // Asegurar que el dashboard cliente tenga enlace a catálogo
    document.querySelectorAll('.client-dashboard, #clientDashboard').forEach(dash => {
      if (dash.querySelector('[data-client-catalog]')) return;
      const link = document.createElement('a');
      link.href = 'app.html';
      link.className = 'btn-primary';
      link.setAttribute('data-client-catalog', '1');
      link.textContent = 'Ver catálogo de productos';
      link.style.margin = '12px 0';
      dash.prepend(link);
    });
  }

  /* ========== OVERRIDE exportProducts para Excel claro ========== */
  global.exportProducts = function () {
    exportProductsExcel();
    // JSON backup
    try {
      const blobJ = new Blob([JSON.stringify(products || [], null, 2)], { type: 'application/json' });
      const aJ = document.createElement('a');
      aJ.href = URL.createObjectURL(blobJ);
      aJ.download = `productos_${new Date().toISOString().slice(0, 10)}.json`;
      setTimeout(() => { aJ.click(); URL.revokeObjectURL(aJ.href); }, 400);
    } catch (_) {}
  };
  global.exportOrdersExcel = exportOrdersExcel;
  global.exportClientsExcel = exportClientsExcel;
  global.exportQuotesExcel = exportQuotesExcel;
  global.getCompany = getCompany;
  global.saveCompany = saveCompany;
  global.applyCompanyBranding = applyCompanyBranding;
  global.updateProductLivePreview = updateProductLivePreview;
  global.ensureProductPreviewUI = ensureProductPreviewUI;
  global.renderCompanySettings = renderCompanySettings;

  /* ========== INIT ========== */
  
  function injectTrustAndFooter() {
    if (document.body.classList.contains('admin-body')) return;
    const main = document.querySelector('main, .store-container, .page-container, #app');
    // Trust strip once near products grid
    if (!document.querySelector('.trust-strip')) {
      const grid = document.getElementById('productsGrid') || document.querySelector('.products-grid');
      if (grid && grid.parentNode) {
        const strip = document.createElement('div');
        strip.className = 'trust-strip';
        strip.innerHTML = `
          <div class="trust-item"><span class="icon">🚚</span> Envío Lima y provincia</div>
          <div class="trust-item"><span class="icon">💳</span> Yape, Plin y tarjeta</div>
          <div class="trust-item"><span class="icon">🔒</span> Pago seguro</div>
          <div class="trust-item"><span class="icon">⭐</span> Atención personalizada</div>
        `;
        grid.parentNode.insertBefore(strip, grid);
      }
    }
    if (document.querySelector('.store-footer-pro')) return;
    const c = (typeof getCompany === 'function') ? getCompany() : null;
    const name = (c && c.name) || 'Absolut 360';
    const email = (c && c.email) || 'comercial@absolut-360.com';
    const phone = (c && c.phone) || '+51 901 345 791';
    const addr = (c && c.address) || 'Lima, Perú';
    const pay = (c && c.payments) || {};
    const chips = [];
    if (pay.yape !== false) chips.push('<span class="pay-chip yape">Yape</span>');
    if (pay.plin !== false) chips.push('<span class="pay-chip plin">Plin</span>');
    if (pay.transferencia) chips.push('<span class="pay-chip bank">Transferencia</span>');
    if (pay.tarjeta !== false) chips.push('<span class="pay-chip card">Tarjeta</span>');
    const footer = document.createElement('footer');
    footer.className = 'store-footer-pro';
    footer.innerHTML = `
      <div class="sf-inner">
        <div>
          <h4>${name}</h4>
          <p>Merchandising, NFC y publicidad corporativa.</p>
          <p>${addr}</p>
        </div>
        <div>
          <h4>Contacto</h4>
          <p><a href="mailto:${email}">${email}</a></p>
          <p><a href="https://wa.me/${String((c && c.whatsapp) || '51901345791').replace(/\\D/g,'')}" target="_blank" rel="noopener">${phone}</a></p>
          <p><a href="reclamaciones.html">Libro de reclamaciones</a></p>
        </div>
        <div>
          <h4>Medios de pago</h4>
          <div class="sf-pay-row">${chips.join('') || '<span class="pay-chip yape">Yape</span><span class="pay-chip plin">Plin</span>'}</div>
          <p class="sf-note-soles">Precios en soles (S/)</p>
        </div>
      </div>
    `;
    document.body.appendChild(footer);
  }

  function initEnhancements() {
    applyCompanyBranding();
    enhanceQuoteModal();
    ensureClientCanBrowseProducts();
    try { injectTrustAndFooter(); } catch (_) {}


    // Preview al abrir modal producto
    const obs = new MutationObserver(() => {
      const modal = document.getElementById('productModal');
      if (modal && modal.classList.contains('show')) ensureProductPreviewUI();
    });
    obs.observe(document.body, { attributes: true, subtree: true, attributeFilter: ['class'] });

    // Botones export extra
    document.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const act = btn.getAttribute('data-action');
      if (act === 'exportOrdersExcel') exportOrdersExcel();
      if (act === 'exportClientsExcel') exportClientsExcel();
      if (act === 'exportQuotesExcel') exportQuotesExcel();
      if (act === 'exportProducts') exportProductsExcel();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initEnhancements);
  } else {
    initEnhancements();
  }
})(typeof window !== 'undefined' ? window : globalThis);
