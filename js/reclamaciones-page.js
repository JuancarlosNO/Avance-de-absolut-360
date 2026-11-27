(function () {
  var STORE_PHONE = '51901345791';
  var STORE_EMAIL = 'comercial@absolut-360.com';

  function getStorePhone() {
    try {
      if (typeof STORE_CONTACT !== 'undefined' && STORE_CONTACT && STORE_CONTACT.whatsapp) {
        return String(STORE_CONTACT.whatsapp).replace(/\D/g, '') || STORE_PHONE;
      }
    } catch (e) {}
    return STORE_PHONE;
  }
  function getStoreEmail() {
    try {
      if (typeof STORE_CONTACT !== 'undefined' && STORE_CONTACT && STORE_CONTACT.email) {
        return STORE_CONTACT.email;
      }
    } catch (e) {}
    return STORE_EMAIL;
  }

  function toast(msg, type) {
    if (typeof showToast === 'function') showToast(msg, type || 'success');
    else alert(msg);
  }

  function softPhone(v) {
    if (typeof Validators !== 'undefined' && Validators.phonePE) {
      var r = Validators.phonePE(v);
      if (r.ok) return r;
    }
    var dig = String(v || '').replace(/\D/g, '');
    if (dig.length >= 9) {
      var norm = dig.length === 9 ? '51' + dig : dig;
      return { ok: true, value: norm };
    }
    return { ok: false, msg: 'Ingresa un teléfono válido (9 dígitos)' };
  }

  function openWA(text) {
    var phone = getStorePhone();
    var url = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text);
    var a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { try { a.remove(); } catch (e) {} }, 400);
  }

  function loadClaims() {
    try {
      var list = JSON.parse(localStorage.getItem('claims') || '[]');
      return Array.isArray(list) ? list : [];
    } catch (e) { return []; }
  }
  function saveClaims(list) {
    localStorage.setItem('claims', JSON.stringify(list));
  }

  function esc(s) {
    if (typeof escapeHtml === 'function') return escapeHtml(s);
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function showSuccess(entry) {
    var box = document.getElementById('claimSuccess');
    if (!box) return;
    box.style.display = 'block';
    box.innerHTML =
      '<div class="claim-success-inner panel glass u-466f6219">' +
      '<strong class="u-5e253c52">✓ Reclamación registrada</strong>' +
      '<p class="u-8f79bd6b">Código: <b>' + esc(entry.id) + '</b></p>' +
      '<p class="u-fd74113d">Te contactaremos a ' + esc(entry.email) + ' o WhatsApp. También puedes escribir a ' + esc(getStoreEmail()) + '.</p>' +
      '<div class="u-d5ca0e16">' +
      '<button type="button" class="btn-primary btn-sm" id="claimSuccessWA">Enviar por WhatsApp</button>' +
      '<button type="button" class="btn-secondary btn-sm" id="claimSuccessOk">Seguir en la página</button>' +
      '</div></div>';
    box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    var waBtn = document.getElementById('claimSuccessWA');
    if (waBtn) {
      waBtn.onclick = function () {
        var body = [
          'Reclamación ' + entry.id,
          'Tipo: ' + entry.type,
          'Nombre: ' + entry.name,
          'Email: ' + entry.email,
          'Tel: ' + entry.phone,
          'Pedido: ' + (entry.order || '—'),
          '',
          'Detalle:',
          entry.detail || '',
          '',
          'Pedido del consumidor:',
          entry.request || '—'
        ].join('\\n');
        openWA(body);
      };
    }
    var okBtn = document.getElementById('claimSuccessOk');
    if (okBtn) okBtn.onclick = function () { box.style.display = 'none'; };
  }

  function renderMyClaims() {
    var el = document.getElementById('myClaims');
    if (!el) return;
    var claims = loadClaims().slice(0, 10);
    if (!claims.length) {
      el.innerHTML = '<p class="u-a61b0469">Aún no hay reclamaciones guardadas en este navegador.</p>';
      return;
    }
    el.innerHTML = claims.map(function (c) {
      var typeLabel = c.type === 'queja' ? 'Queja' : 'Reclamo';
      var status = c.seenByAdmin ? 'Vista por admin' : 'Nueva';
      return (
        '<div class="my-claim-item panel glass u-06e31b93">' +
        '<div class="u-cfb54941">' +
        '<strong>' + esc(c.id) + '</strong>' +
        '<span class="status-pill ' + (c.type === 'queja' ? 'offer' : 'low') + '">' + typeLabel + '</span>' +
        '<span class="u-bc5b2e34">' + status + '</span>' +
        '</div>' +
        '<div class="u-2d58a12e">' + esc((c.detail || '').slice(0, 160)) + ((c.detail || '').length > 160 ? '…' : '') + '</div>' +
        '<div class="u-b5252815">' + (c.date ? new Date(c.date).toLocaleString('es') : '') + '</div>' +
        '</div>'
      );
    }).join('');
  }

  function onSubmit(e) {
    e.preventDefault();
    e.stopPropagation();

    var nameEl = document.getElementById('claimName');
    var emailEl = document.getElementById('claimEmail');
    var phoneEl = document.getElementById('claimPhone');
    var detailEl = document.getElementById('claimDetail');

    var nameVal = (nameEl && nameEl.value || '').trim();
    var emailVal = (emailEl && emailEl.value || '').trim();
    var phoneRaw = (phoneEl && phoneEl.value || '').trim();
    var detailVal = (detailEl && detailEl.value || '').trim();

    if (typeof clearFormErrors === 'function') clearFormErrors(e.target);

    var bad = false;
    var phoneRes = softPhone(phoneRaw);

    if (nameVal.length < 2) {
      if (typeof showFieldError === 'function') showFieldError(nameEl, 'Nombre demasiado corto');
      bad = true;
    }
    if (!emailVal || emailVal.indexOf('@') < 1) {
      if (typeof showFieldError === 'function') showFieldError(emailEl, 'Email inválido');
      bad = true;
    }
    if (!phoneRes.ok) {
      if (typeof showFieldError === 'function') showFieldError(phoneEl, phoneRes.msg || 'Teléfono inválido');
      bad = true;
    }
    if (detailVal.length < 15) {
      if (typeof showFieldError === 'function') showFieldError(detailEl, 'Describe el detalle (mín. 15 caracteres)');
      bad = true;
    }
    if (bad) {
      toast('Revisa los campos del formulario', 'warning');
      return;
    }

    var entry = {
      id: 'REC-' + Date.now().toString(36).toUpperCase(),
      type: (document.getElementById('claimType') || {}).value || 'reclamo',
      name: nameVal,
      doc: ((document.getElementById('claimDoc') || {}).value || '').trim(),
      email: emailVal,
      phone: phoneRes.value,
      order: ((document.getElementById('claimOrder') || {}).value || '').trim(),
      detail: detailVal,
      request: ((document.getElementById('claimRequest') || {}).value || '').trim(),
      date: new Date().toISOString(),
      seenByAdmin: false,
      status: 'recibida'
    };

    var claims = loadClaims();
    claims.unshift(entry);
    try {
      saveClaims(claims);
    } catch (err) {
      toast('No se pudo guardar la reclamación', 'error');
      return;
    }

    // SQLite si el servidor está activo
    try {
      if (window.A360DbSync && typeof A360DbSync.pushClaim === 'function') {
        A360DbSync.pushClaim(entry).then(function (r) {
          if (r && r.ok) console.info('[DB] Reclamación en SQLite', entry.id);
        });
      }
    } catch (_) {}

    toast('Reclamación registrada: ' + entry.id, 'success');
    showSuccess(entry);
    renderMyClaims();
    e.target.reset();

    var body = [
      'Reclamación ' + entry.id,
      'Tipo: ' + entry.type,
      'Nombre: ' + entry.name,
      'Doc: ' + (entry.doc || '—'),
      'Email: ' + entry.email,
      'Tel: ' + entry.phone,
      'Pedido: ' + (entry.order || '—'),
      '',
      'Detalle:',
      entry.detail,
      '',
      'Pedido del consumidor:',
      entry.request || '—'
    ].join('\\n');
    setTimeout(function () { openWA(body); }, 500);
  }

  function bind() {
    var form = document.getElementById('claimsForm');
    if (form && !form.dataset.bound) {
      form.dataset.bound = '1';
      form.addEventListener('submit', onSubmit);
    }
    renderMyClaims();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bind);
  } else {
    bind();
  }
})();
