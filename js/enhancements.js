/**
 * Absolut 360 — enhancements.js
 * - Vista previa en vivo al editar/crear producto
 * - Configuración de empresa (logo, métodos de pago, datos)
 * - Cotización ampliada (persona/empresa, descuento, notas)
 * - Export Excel extra
 * - Registro de clientes mejorado
 */
(function () {
  'use strict';

  /* ========== COMPANY SETTINGS ========== */
  const DEFAULT_COMPANY = {
    name: 'Absolut 360',
    ruc: '',
    email: 'comercial@absolut-360.com',
    phone: '+51 901 345 791',
    whatsapp: '51901345791',
    address: 'Lima, Perú',
    logo: 'images/logo-absolut360.png',
    payments: {
      yape: { enabled: true, number: '901 345 791', holder: 'Absolut 360' },
      plin: { enabled: true, number: '901 345 791', holder: 'Absolut 360' },
      transferencia: { enabled: true, bank: 'BCP', account: '', cci: '', holder: 'Absolut 360' },
      tarjeta: { enabled: true },
      efectivo: { enabled: true }
    },
    igv: 18,
    currency: 'PEN'
  };

  function loadCompany() {
    try {
      const raw = localStorage.getItem('absCompanySettings');
      if (raw) return { ...DEFAULT_COMPANY, ...JSON.parse(raw), payments: { ...DEFAULT_COMPANY.payments, ...(JSON.parse(raw).payments || {}) } };
    } catch (_) {}
    return structuredClone(DEFAULT_COMPANY);
  }

  /** Carga desde SQLite (API) si está disponible; cae a localStorage. */
  async function loadCompanyAsync() {
    try {
      if (typeof DbApi !== 'undefined' && DbApi.getSettings) {
        const s = await DbApi.getSettings();
        if (s && s.company) {
          const data = { ...DEFAULT_COMPANY, ...s.company, payments: { ...DEFAULT_COMPANY.payments, ...(s.company.payments || {}) } };
          localStorage.setItem('absCompanySettings', JSON.stringify(data));
          return data;
        }
      }
    } catch (_) {}
    return loadCompany();
  }

  function saveCompany(data) {
    localStorage.setItem('absCompanySettings', JSON.stringify(data));
    applyCompanyBranding(data);
    // Persistencia en servidor (SQLite) para que no se pierda al cambiar de equipo
    try {
      if (typeof DbApi !== 'undefined' && DbApi.putSettings) {
        DbApi.putSettings({ company: data }).catch(() => {});
      }
    } catch (_) {}
    if (typeof showToast === 'function') showToast('✅ Datos de empresa guardados');
  }

  function applyCompanyBranding(data) {
    const c = data || loadCompany();
    document.querySelectorAll('img.admin-logo-img, img.site-logo, .brand-logo-wrap img, header img[alt*="Absolut"], .logo img').forEach(img => {
      if (c.logo) img.src = c.logo;
    });
    document.querySelectorAll('.brand-text strong, .logo-text, .site-brand-name').forEach(el => {
      if (c.name) el.textContent = c.name;
    });
    // floating WA
    const wa = document.getElementById('floatingWhatsApp');
    if (wa && c.whatsapp) {
      const num = String(c.whatsapp).replace(/\D/g, '');
      wa.href = `https://wa.me/${num}?text=${encodeURIComponent('Hola ' + c.name + ', quiero consultar sobre productos.')}`;
    }
  }

  window.loadCompanySettings = loadCompany;
  window.saveCompanySettings = saveCompany;
  window.applyCompanyBranding = applyCompanyBranding;

  /* ========== LIVE PRODUCT PREVIEW ========== */
  function ensurePreviewPanel() {
    const modal = document.getElementById('productModal');
    if (!modal) return null;
    let panel = document.getElementById('productLivePreview');
    if (panel) return panel;
    const form = document.getElementById('productForm') || modal.querySelector('form') || modal.querySelector('.modal');
    panel = document.createElement('div');
    panel.id = 'productLivePreview';
    panel.className = 'product-live-preview';
    panel.innerHTML = `
      <div class="plp-head">
        <strong>👁️ Vista previa en vivo</strong>
        <span class="plp-hint">Así se verá en la tienda</span>
      </div>
      <div class="plp-card">
        <div class="plp-img-wrap">
          <img id="plpImage" src="images/logo-absolut360.png" alt="preview">
          <span class="plp-badge" id="plpBadge" hidden></span>
        </div>
        <div class="plp-body">
          <span class="plp-cat" id="plpCat">Categoría</span>
          <h4 id="plpName">Nombre del producto</h4>
          <div class="plp-price">
            <span id="plpPrice">S/ 0.00</span>
            <span id="plpOld" class="plp-old"></span>
          </div>
          <p id="plpDesc" class="plp-desc">Descripción…</p>
          <div class="plp-meta">
            <span id="plpStock">Stock: 0</span>
            <span id="plpSku">SKU: —</span>
          </div>
        </div>
      </div>
    `;
    // insert after form or at end of modal content
    const box = modal.querySelector('.modal') || modal;
    box.appendChild(panel);
    return panel;
  }

  function updateLivePreview() {
    ensurePreviewPanel();
    const val = (id) => document.getElementById(id)?.value ?? '';
    const name = val('pName') || 'Nombre del producto';
    const cat = val('pCategory') || 'Categoría';
    const price = parseFloat(val('pPrice')) || 0;
    const old = val('pOldPrice') ? parseFloat(val('pOldPrice')) : null;
    const stock = val('pStock') || '0';
    const sku = val('pSku') || '—';
    const desc = val('pDescription') || 'Descripción del producto…';
    const imgEl = document.getElementById('imagePreview') || document.querySelector('#imageGalleryGrid img');
    const src = imgEl?.src || document.getElementById('plpImage')?.src || 'images/logo-absolut360.png';

    const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    set('plpName', name);
    set('plpCat', cat);
    set('plpPrice', 'S/ ' + price.toFixed(2));
    set('plpStock', 'Stock: ' + stock);
    set('plpSku', 'SKU: ' + sku);
    set('plpDesc', desc.slice(0, 120) + (desc.length > 120 ? '…' : ''));
    const oldEl = document.getElementById('plpOld');
    if (oldEl) {
      if (old && old > price) {
        oldEl.textContent = 'S/ ' + old.toFixed(2);
        oldEl.style.display = '';
      } else {
        oldEl.textContent = '';
        oldEl.style.display = 'none';
      }
    }
    const badge = document.getElementById('plpBadge');
    if (badge) {
      const offer = document.getElementById('pOffer')?.checked;
      const isNew = document.getElementById('pIsNew')?.checked;
      if (offer) { badge.hidden = false; badge.textContent = 'OFERTA'; }
      else if (isNew) { badge.hidden = false; badge.textContent = 'NUEVO'; }
      else badge.hidden = true;
    }
    const img = document.getElementById('plpImage');
    if (img && src) img.src = src;
  }

  function bindLivePreview() {
    const ids = ['pName', 'pCategory', 'pPrice', 'pOldPrice', 'pStock', 'pSku', 'pDescription', 'pOffer', 'pIsNew'];
    ids.forEach(id => {
      const el = document.getElementById(id);
      if (!el || el.dataset.plpBound) return;
      el.dataset.plpBound = '1';
      el.addEventListener('input', updateLivePreview);
      el.addEventListener('change', updateLivePreview);
    });
    // observe image preview changes
    const obsTarget = document.getElementById('imagePreview') || document.getElementById('imageGalleryGrid');
    if (obsTarget && !obsTarget.dataset.plpObs) {
      obsTarget.dataset.plpObs = '1';
      const mo = new MutationObserver(updateLivePreview);
      mo.observe(obsTarget, { attributes: true, childList: true, subtree: true });
    }
  }

  /* ========== COMPANY SETTINGS UI (admin profile) ========== */
  function renderCompanySettingsUI() {
    const section = document.getElementById('section-profile');
    if (!section || document.getElementById('companySettingsCard')) return;
    const c = loadCompany();
    const card = document.createElement('div');
    card.id = 'companySettingsCard';
    card.className = 'profile-form-card glass company-settings-card';
    card.innerHTML = `
      <h3>🏢 Datos de empresa</h3>
      <p class="admin-page-sub">Logo, contacto y métodos de pago visibles en tienda y cotizaciones</p>
      <div class="form-grid">
        <div class="form-group">
          <label>Nombre comercial</label>
          <input type="text" id="coName" value="${esc(c.name)}">
        </div>
        <div class="form-group">
          <label>RUC</label>
          <input type="text" id="coRuc" value="${esc(c.ruc)}" placeholder="20XXXXXXXXX">
        </div>
        <div class="form-group">
          <label>Email comercial</label>
          <input type="email" id="coEmail" value="${esc(c.email)}">
        </div>
        <div class="form-group">
          <label>Teléfono / WhatsApp</label>
          <input type="text" id="coPhone" value="${esc(c.phone)}">
        </div>
        <div class="form-group full-width">
          <label>Dirección</label>
          <input type="text" id="coAddress" value="${esc(c.address)}">
        </div>
        <div class="form-group full-width">
          <label>Logo de la empresa</label>
          <div class="co-logo-row">
            <img id="coLogoPreview" src="${esc(c.logo)}" alt="Logo" class="co-logo-preview">
            <div>
              <input type="file" id="coLogoFile" accept="image/*">
              <small>PNG/JPG recomendado · se guarda en este navegador</small>
            </div>
          </div>
        </div>
      </div>
      <h4 class="co-pay-title">💳 Métodos de pago</h4>
      <div class="co-payments">
        <label class="co-pay-item"><input type="checkbox" id="payYape" ${c.payments.yape?.enabled ? 'checked' : ''}> Yape <input type="text" id="payYapeNum" value="${esc(c.payments.yape?.number || '')}" placeholder="Número"></label>
        <label class="co-pay-item"><input type="checkbox" id="payPlin" ${c.payments.plin?.enabled ? 'checked' : ''}> Plin <input type="text" id="payPlinNum" value="${esc(c.payments.plin?.number || '')}" placeholder="Número"></label>
        <label class="co-pay-item"><input type="checkbox" id="payTrans" ${c.payments.transferencia?.enabled ? 'checked' : ''}> Transferencia
          <input type="text" id="payBank" value="${esc(c.payments.transferencia?.bank || '')}" placeholder="Banco">
          <input type="text" id="payAccount" value="${esc(c.payments.transferencia?.account || '')}" placeholder="Cuenta">
          <input type="text" id="payCci" value="${esc(c.payments.transferencia?.cci || '')}" placeholder="CCI">
        </label>
        <label class="co-pay-item"><input type="checkbox" id="payCard" ${c.payments.tarjeta?.enabled ? 'checked' : ''}> Tarjeta</label>
        <label class="co-pay-item"><input type="checkbox" id="payCash" ${c.payments.efectivo?.enabled ? 'checked' : ''}> Efectivo</label>
      </div>
      <button type="button" class="btn-primary" id="btnSaveCompany">💾 Guardar datos de empresa</button>
    `;
    section.appendChild(card);

    document.getElementById('coLogoFile')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      if (file.size > 2 * 1024 * 1024) {
        if (typeof showToast === 'function') showToast('Logo máx 2MB', 'error');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const prev = document.getElementById('coLogoPreview');
        if (prev) prev.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

    document.getElementById('btnSaveCompany')?.addEventListener('click', () => {
      const logoSrc = document.getElementById('coLogoPreview')?.src || DEFAULT_COMPANY.logo;
      const data = {
        name: document.getElementById('coName')?.value.trim() || DEFAULT_COMPANY.name,
        ruc: document.getElementById('coRuc')?.value.trim() || '',
        email: document.getElementById('coEmail')?.value.trim() || '',
        phone: document.getElementById('coPhone')?.value.trim() || '',
        whatsapp: String(document.getElementById('coPhone')?.value || '').replace(/\D/g, '') || DEFAULT_COMPANY.whatsapp,
        address: document.getElementById('coAddress')?.value.trim() || '',
        logo: logoSrc,
        payments: {
          yape: { enabled: !!document.getElementById('payYape')?.checked, number: document.getElementById('payYapeNum')?.value || '', holder: '' },
          plin: { enabled: !!document.getElementById('payPlin')?.checked, number: document.getElementById('payPlinNum')?.value || '', holder: '' },
          transferencia: {
            enabled: !!document.getElementById('payTrans')?.checked,
            bank: document.getElementById('payBank')?.value || '',
            account: document.getElementById('payAccount')?.value || '',
            cci: document.getElementById('payCci')?.value || '',
            holder: ''
          },
          tarjeta: { enabled: !!document.getElementById('payCard')?.checked },
          efectivo: { enabled: !!document.getElementById('payCash')?.checked }
        },
        igv: 18,
        currency: 'PEN'
      };
      saveCompany(data);
    });
  }

  function esc(s) {
    return String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  }

  /* ========== ENHANCED QUOTE MODAL ========== */
  function enhanceQuoteModal() {
    // Hook into existing formalize if present
    const orig = window.adminOpenFormalizeQuote;
    window.adminOpenFormalizeQuote = function (id) {
      if (typeof orig === 'function') orig(id);
      setTimeout(() => injectQuoteExtraFields(id), 50);
    };
  }

  function injectQuoteExtraFields(quoteId) {
    // Try common formalize modal containers
    const modal = document.getElementById('formalizeQuoteModal') ||
      document.getElementById('quoteFormalizeModal') ||
      document.querySelector('.modal-overlay.show .modal');
    if (!modal || modal.dataset.quoteEnhanced) return;
    modal.dataset.quoteEnhanced = '1';

    const extra = document.createElement('div');
    extra.className = 'quote-extra-fields';
    extra.innerHTML = `
      <div class="form-grid quote-extra-grid">
        <div class="form-group">
          <label>Tipo de cliente</label>
          <select id="qClientType">
            <option value="persona">Persona natural</option>
            <option value="empresa">Empresa</option>
          </select>
        </div>
        <div class="form-group">
          <label>RUC / DNI</label>
          <input type="text" id="qDoc" placeholder="RUC o DNI">
        </div>
        <div class="form-group">
          <label>Razón social (si empresa)</label>
          <input type="text" id="qCompany" placeholder="Nombre de la empresa">
        </div>
        <div class="form-group">
          <label>Descuento %</label>
          <input type="number" id="qDiscountPct" min="0" max="100" step="0.1" value="0">
        </div>
        <div class="form-group">
          <label>Descuento fijo (S/)</label>
          <input type="number" id="qDiscountFixed" min="0" step="0.01" value="0">
        </div>
        <div class="form-group">
          <label>Validez (días)</label>
          <input type="number" id="qValidity" min="1" value="15">
        </div>
        <div class="form-group full-width">
          <label>Notas internas (solo admin)</label>
          <textarea id="qInternalNotes" rows="2" placeholder="Observaciones internas, infracciones, acuerdos…"></textarea>
        </div>
        <div class="form-group full-width">
          <label>Notas para el cliente</label>
          <textarea id="qClientNotes" rows="2" placeholder="Condiciones, plazos de entrega, observaciones visibles…"></textarea>
        </div>
        <div class="form-group full-width">
          <label>Temas / infracciones / condiciones</label>
          <textarea id="qTerms" rows="2" placeholder="Ej: Precios sujetos a stock. No incluye delivery a provincia salvo acuerdo."></textarea>
        </div>
      </div>
    `;
    const form = modal.querySelector('form') || modal;
    form.appendChild(extra);

    // When saving, merge extra fields into quote
    const saveBtn = modal.querySelector('[data-action*="ormalize"], [data-action*="aveQuote"], button.btn-primary');
    if (saveBtn && !saveBtn.dataset.extraBound) {
      saveBtn.dataset.extraBound = '1';
      saveBtn.addEventListener('click', () => {
        try {
          const list = JSON.parse(localStorage.getItem('quotes') || '[]');
          const idx = list.findIndex(q => String(q.id) === String(quoteId));
          if (idx >= 0) {
            list[idx] = {
              ...list[idx],
              clientType: document.getElementById('qClientType')?.value || 'persona',
              doc: document.getElementById('qDoc')?.value || '',
              company: document.getElementById('qCompany')?.value || '',
              discountPct: parseFloat(document.getElementById('qDiscountPct')?.value) || 0,
              discountFixed: parseFloat(document.getElementById('qDiscountFixed')?.value) || 0,
              validityDays: parseInt(document.getElementById('qValidity')?.value) || 15,
              internalNotes: document.getElementById('qInternalNotes')?.value || '',
              clientNotes: document.getElementById('qClientNotes')?.value || '',
              terms: document.getElementById('qTerms')?.value || ''
            };
            // apply discount to amount if present
            const base = Number(list[idx].amount || list[idx].total || 0);
            const disc = base * (list[idx].discountPct / 100) + list[idx].discountFixed;
            list[idx].discount = disc;
            list[idx].amountFinal = Math.max(0, base - disc);
            localStorage.setItem('quotes', JSON.stringify(list));
            if (typeof quotes !== 'undefined') {
              try { quotes = list; } catch (_) {}
            }
          }
        } catch (e) { console.warn(e); }
      }, true);
    }
  }

  /* ========== CREATE QUOTE FROM ADMIN ========== */
  window.adminCreateQuote = function () {
    const id = 'Q-' + Date.now();
    const q = {
      id,
      name: '',
      email: '',
      phone: '',
      productName: '',
      qty: 1,
      amount: 0,
      status: 'pendiente',
      date: new Date().toISOString(),
      clientType: 'persona',
      seen: false
    };
    const list = JSON.parse(localStorage.getItem('quotes') || '[]');
    list.unshift(q);
    localStorage.setItem('quotes', JSON.stringify(list));
    if (typeof quotes !== 'undefined') {
      try { quotes = list; } catch (_) {}
    }
    if (typeof showToast === 'function') showToast('Cotización creada · completa los datos');
    if (typeof switchAdminSection === 'function') switchAdminSection('quotes');
    if (typeof renderAdminQuotes === 'function') renderAdminQuotes();
    setTimeout(() => {
      if (typeof adminOpenFormalizeQuote === 'function') adminOpenFormalizeQuote(id);
    }, 200);
  };

  /* ========== EXPORT EXCEL HELPERS ========== */
  window.exportToExcelCSV = function (filename, headers, rows) {
    const esc = (v) => {
      const s = v == null ? '' : String(v);
      return /[";\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [headers.join(';')];
    rows.forEach(r => lines.push(headers.map(h => esc(r[h])).join(';')));
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  // Improve existing CSV exports if they exist
  const _exportOrders = window.exportOrdersCSV;
  window.exportOrdersCSV = function () {
    try {
      const list = (typeof orders !== 'undefined' && Array.isArray(orders))
        ? orders
        : JSON.parse(localStorage.getItem('orders') || '[]');
      window.exportToExcelCSV(
        `pedidos_${new Date().toISOString().slice(0, 10)}.csv`,
        ['id', 'client', 'email', 'total', 'status', 'paymentStatus', 'paymentMethod', 'date'],
        list.map(o => ({
          id: o.id,
          client: o.client || o.clientName || o.name || '',
          email: o.email || '',
          total: o.total,
          status: o.status,
          paymentStatus: o.paymentStatus,
          paymentMethod: o.paymentMethod,
          date: o.date
        }))
      );
      if (typeof showToast === 'function') showToast('📥 Pedidos exportados a Excel');
    } catch (e) {
      if (typeof _exportOrders === 'function') _exportOrders();
    }
  };

  const _exportQuotes = window.exportQuotesCSV;
  window.exportQuotesCSV = function () {
    try {
      const list = (typeof quotes !== 'undefined' && Array.isArray(quotes))
        ? quotes
        : JSON.parse(localStorage.getItem('quotes') || '[]');
      window.exportToExcelCSV(
        `cotizaciones_${new Date().toISOString().slice(0, 10)}.csv`,
        ['id', 'name', 'email', 'phone', 'productName', 'qty', 'amount', 'status', 'clientType', 'discount', 'date'],
        list.map(q => ({
          id: q.id,
          name: q.name,
          email: q.email,
          phone: q.phone,
          productName: q.productName,
          qty: q.qty,
          amount: q.amount || q.total,
          status: q.status,
          clientType: q.clientType || '',
          discount: q.discount || 0,
          date: q.date
        }))
      );
      if (typeof showToast === 'function') showToast('📥 Cotizaciones exportadas a Excel');
    } catch (e) {
      if (typeof _exportQuotes === 'function') _exportQuotes();
    }
  };

  /* ========== CLIENT ACCESS: ensure demo can browse products ========== */
  function ensureClientProductAccess() {
    // Clients already see catalog when logged in; ensure registration creates role client
    const form = document.getElementById('registerForm') || document.getElementById('authRegisterForm');
    if (form && !form.dataset.clientBound) {
      form.dataset.clientBound = '1';
      form.addEventListener('submit', () => {
        // role is handled in auth.js — just ensure message
      });
    }
  }

  /* ========== INIT ========== */
  function init() {
    applyCompanyBranding();
    enhanceQuoteModal();
    ensureClientProductAccess();

    // Admin-only UI
    if (document.body.classList.contains('admin-body')) {
      renderCompanySettingsUI();
      // Add "Nueva cotización" button if missing
      const quotesSection = document.getElementById('section-quotes');
      if (quotesSection && !document.getElementById('btnNewQuote')) {
        const toolbar = quotesSection.querySelector('.admin-toolbar, .admin-table-actions, .admin-section-head') || quotesSection;
        const btn = document.createElement('button');
        btn.id = 'btnNewQuote';
        btn.type = 'button';
        btn.className = 'btn-primary btn-sm';
        btn.textContent = '➕ Nueva cotización';
        btn.addEventListener('click', () => window.adminCreateQuote());
        toolbar.appendChild(btn);
      }
    }

    // Live preview when product modal opens
    const productModal = document.getElementById('productModal');
    if (productModal) {
      const observer = new MutationObserver(() => {
        if (productModal.classList.contains('show')) {
          ensurePreviewPanel();
          bindLivePreview();
          updateLivePreview();
        }
      });
      observer.observe(productModal, { attributes: true, attributeFilter: ['class'] });
    }

    // also bind on add product click
    document.addEventListener('click', (e) => {
      const t = e.target.closest('[data-action="showProductModal"], #addProductBtn, [data-action="editProduct"]');
      if (t) setTimeout(() => { ensurePreviewPanel(); bindLivePreview(); updateLivePreview(); }, 100);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
