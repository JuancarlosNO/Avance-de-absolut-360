/* appliedCoupon en state.js */
/**
 * Absolut 360 — js/quotes-email.js (Día 3–4)
 * Cotizaciones, EmailJS, mailto, WhatsApp flotante, CSV
 * Requiere: config.js, state.js
 */
/* ===== Bandeja de correos del sistema (demo como en el video) ===== */
function getSystemEmails() {
  try { return JSON.parse(localStorage.getItem('systemEmails') || '[]'); } catch (_) { return []; }
}
function saveSystemEmails(list) {
  localStorage.setItem('systemEmails', JSON.stringify(list.slice(0, 80)));
}
/** Registra un correo en la bandeja interna + intenta EmailJS + abre mailto */
function dispatchSystemEmail({ subject, body, to, type, meta }) {
  const entry = {
    id: 'MAIL-' + Date.now().toString(36).toUpperCase(),
    subject: subject || '(sin asunto)',
    body: body || '',
    to: to || STORE_CONTACT.email,
    from: 'sistema@absolut-360.com',
    type: type || 'aviso',
    meta: meta || {},
    date: new Date().toISOString(),
    read: false
  };
  const list = getSystemEmails();
  list.unshift(entry);
  saveSystemEmails(list);

  // EmailJS si está configurado (envío real sin abrir el cliente)
  try {
    if (typeof sendGenericEmailJS === 'function') {
      sendGenericEmailJS({
        subject: entry.subject,
        message: entry.body,
        client_name: (meta && meta.clientName) || '',
        order_id: (meta && (meta.orderId || meta.quoteId)) || ''
      });
    }
  } catch (_) {}

  const mailto = 'mailto:' + encodeURIComponent(entry.to) +
    '?subject=' + encodeURIComponent(entry.subject) +
    '&body=' + encodeURIComponent(entry.body);

  return { entry, mailto };
}

function openMailto(url) {
  try {
    const a = document.createElement('a');
    a.href = url;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => a.remove(), 500);
  } catch (_) {
    try { window.location.href = url; } catch (e) {}
  }
}

function showEmailSentModal({ subject, body, to, mailto, title }) {
  let overlay = document.getElementById('systemEmailModal');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'systemEmailModal';
    overlay.className = 'modal-overlay';
    document.body.appendChild(overlay);
  }
  const preview = String(body || '').replace(/</g, '&lt;').replace(/\n/g, '<br>');
  overlay.innerHTML = `
    <div class="modal email-system-modal" style="max-width:520px;padding:0;overflow:hidden">
      <div class="email-sys-header">
        <div>
          <div class="email-sys-badge">📧 Correo del sistema</div>
          <h3 style="margin:6px 0 0;font-size:17px">${title || 'Correo generado'}</h3>
        </div>
        <button class="modal-close" type="button" aria-label="Cerrar">&times;</button>
      </div>
      <div class="email-sys-meta">
        <div><span>De</span> sistema@absolut-360.com</div>
        <div><span>Para</span> ${to || STORE_CONTACT.email}</div>
        <div><span>Asunto</span> <strong>${subject || ''}</strong></div>
      </div>
      <div class="email-sys-body">${preview}</div>
      <div class="email-sys-actions">
        <a class="btn-primary" href="${mailto}" style="text-align:center;text-decoration:none">✉️ Abrir en Gmail / Outlook</a>
        <button type="button" class="btn-secondary" id="emailSysCopy">Copiar contenido</button>
        <button type="button" class="btn-ghost" data-close-email>Cerrar</button>
      </div>
      <p class="email-sys-note">Como en el video: el sistema genera el correo al aceptar. Aquí se guarda en la bandeja del admin y puedes abrirlo con tu app de correo. Con EmailJS se envía solo.</p>
    </div>`;
  overlay.classList.add('show');
  overlay.querySelector('.modal-close').onclick = () => overlay.classList.remove('show');
  overlay.querySelector('[data-close-email]')?.addEventListener('click', () => overlay.classList.remove('show'));
  overlay.querySelector('#emailSysCopy')?.addEventListener('click', () => {
    const text = 'Asunto: ' + subject + '\n\n' + body;
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(() => showToast('Copiado', 'success'));
    else prompt('Copia:', text);
  });
  // Auto-abrir mailto (comportamiento del video: el correo “sale” al aceptar)
  setTimeout(() => openMailto(mailto), 600);
}

window.getSystemEmails = getSystemEmails;
window.dispatchSystemEmail = dispatchSystemEmail;
window.showEmailSentModal = showEmailSentModal;


// Opiniones por producto: { [productId]: [{ id, name, rating, comment, date, userId? }] }
/* productReviews: declarado en state.js */
/* saveReviews: ya en state.js */
/* getProductReviews: ya en state.js */
/* getReviewStats: ya en state.js */
function syncProductReviewMeta(productId) {
  const p = typeof getProduct === 'function' ? getProduct(productId) : products.find(x => x.id === productId);
  if (!p) return;
  const st = getReviewStats(productId);
  if (st.count > 0) {
    p.rating = st.avg;
    p.reviews = st.count;
    if (typeof saveProducts === 'function') saveProducts();
  }
}

function notifyNewReview(productId, review) {
  const product = (typeof products !== 'undefined' ? products : []).find(p => p.id === Number(productId));
  const subject = 'Nueva opinión - ' + (product?.name || productId);
  const message = 'Producto: ' + (product?.name || productId) + '\nCliente: ' + (review.name || '') + '\nRating: ' + review.rating + '/5\nComentario: ' + (review.comment || '-');
  try {
    if (typeof sendGenericEmailJS === 'function') {
      sendGenericEmailJS({ subject, message, client_name: review.name || 'Cliente', order_id: 'REV-' + productId });
    } else if (EMAILJS_CONFIG.enabled && typeof emailjs !== 'undefined') {
      const cfg = getEmailJSConfig();
      emailjs.send(cfg.serviceId, cfg.templateId, {
        to_email: (typeof STORE_CONTACT !== 'undefined' ? STORE_CONTACT.email : ''),
        subject, message, order_id: 'REV-' + productId, client_name: review.name || 'Cliente'
      }).catch(() => {});
    }
  } catch (_) {}
}


function addProductReview(productId, { name, rating, comment }) {
  const key = String(productId);
  if (!productReviews[key]) productReviews[key] = [];
  let safeName = 'Cliente';
  let safeRating = 5;
  let safeComment = '';
  if (typeof Validators !== 'undefined') {
    const vn = Validators.name(name || 'Cliente', { min: 2, max: 60 });
    if (!vn.ok) return { ok: false, msg: vn.msg };
    const vr = Validators.rating(rating);
    if (!vr.ok) return { ok: false, msg: vr.msg };
    const vc = Validators.text(comment || '', { max: 500, label: 'Comentario' });
    if (!vc.ok) return { ok: false, msg: vc.msg };
    safeName = vn.value;
    safeRating = vr.value;
    safeComment = vc.value;
  } else {
    safeName = String(name || 'Cliente').trim().slice(0, 60);
    safeRating = Math.min(5, Math.max(1, Number(rating) || 5));
    safeComment = String(comment || '').trim().slice(0, 500);
  }
  const entry = {
    id: 'REV-' + Date.now().toString(36),
    name: safeName,
    rating: safeRating,
    comment: safeComment,
    date: new Date().toISOString(),
    userId: (typeof currentUser !== 'undefined' && currentUser) ? currentUser.id : null
  };
  productReviews[key].unshift(entry);
  saveReviews();
  syncProductReviewMeta(productId);
  try { notifyNewReview(productId, entry); } catch (_) {}
  try { renderHomeTestimonials(); } catch (_) {}
  return entry;
}


// Estados de cobro (como en el sistema real de Absolut 360)

// Cotizaciones (versión simple localStorage)
/* quotes: declarado en state.js */
/* quotes ya declarado en state.js */
/* saveQuotes: ya en state.js */
// EmailJS (opcional). Completa tus IDs en https://www.emailjs.com — plan free ~200 mails/mes
/* EmailJS: pon enabled:true y tus IDs de https://www.emailjs.com (plan free ~200 mails/mes).
   Variables típicas del template: to_email, subject, message, order_id, client_name */
/* EmailJS activo. 
   1) Crea cuenta en https://www.emailjs.com (plan free ~200 mails/mes)
   2) Crea un Email Service (Gmail/Outlook)
   3) Crea un Template con variables: to_email, subject, message, order_id, client_name,
      customer_name, customer_email, customer_phone, total, items, payment_method
   4) Pega aquí publicKey, serviceId y templateId
   También puedes guardarlas en localStorage:
     localStorage.setItem('EMAILJS_KEYS', JSON.stringify({publicKey:'...', serviceId:'...', templateId:'...'}))
*/



function getStoreWhatsAppPhone() {
  let raw = '';
  try {
    if (typeof STORE_CONTACT !== 'undefined' && STORE_CONTACT && STORE_CONTACT.whatsapp) {
      raw = String(STORE_CONTACT.whatsapp);
    }
  } catch (_) {}
  let digits = String(raw || '').replace(/\D/g, '');
  if (!digits) digits = '51901345791';
  // Si solo tienen 9 dígitos (móvil PE), anteponer 51
  if (digits.length === 9) digits = '51' + digits;
  // Si tienen 10 y empiezan con 0, quitar 0 y anteponer 51
  if (digits.length === 10 && digits.startsWith('0')) digits = '51' + digits.slice(1);
  return digits;
}

/** Abre WhatsApp de forma fiable (popup o misma pestaña o enlace temporal) */
function openWhatsAppChat(message) {
  const phone = (typeof getStoreWhatsAppPhone === 'function' ? getStoreWhatsAppPhone() : '51901345791') || '51901345791';
  const text = message || 'Hola Absolut 360, quiero consultar sobre productos.';
  const url = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(text);
  // Enlace real: más fiable que window.open (no lo bloquean tantos navegadores)
  const a = document.createElement('a');
  a.href = url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
  document.body.appendChild(a);
  a.click();
  setTimeout(function () { try { a.remove(); } catch (_) {} }, 1000);
  return true;
}
window.openWhatsAppChat = openWhatsAppChat;
window.getStoreWhatsAppPhone = getStoreWhatsAppPhone;

function ensureFloatingWhatsApp() {
  if (document.body && document.body.classList.contains('admin-body')) {
    var old = document.getElementById('floatingWhatsApp');
    if (old) old.style.display = 'none';
    return;
  }
  var phone = (typeof getStoreWhatsAppPhone === 'function' ? getStoreWhatsAppPhone() : '51901345791') || '51901345791';
  var href = 'https://wa.me/' + phone + '?text=' + encodeURIComponent('Hola Absolut 360, quiero consultar sobre productos.');
  var a = document.getElementById('floatingWhatsApp');
  if (!a) {
    a = document.createElement('a');
    a.id = 'floatingWhatsApp';
    a.className = 'floating-whatsapp';
    a.innerHTML = '<span class="wa-icon" aria-hidden="true">💬</span><span class="wa-text">WhatsApp</span>';
    document.body.appendChild(a);
  }
  a.href = href;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.title = 'WhatsApp · +51 901 345 791';
  a.setAttribute('aria-label', 'Consultar por WhatsApp');
  a.style.display = 'inline-flex';
  a.style.visibility = 'visible';
  a.style.opacity = '1';
  a.style.pointerEvents = 'auto';
  a.style.zIndex = '99999';
  // Click siempre abre WhatsApp aunque algo intercepte
  a.onclick = function (ev) {
    // dejar que el navegador siga el href; si hay preventDefault de otro script, forzamos
  };
}
window.ensureFloatingWhatsApp = ensureFloatingWhatsApp;


function consultProductWA(productId) {
  var p = null;
  try {
    if (typeof getProduct === 'function') p = getProduct(Number(productId) || productId);
  } catch (_) {}
  var msg = 'Hola Absolut 360, quiero consultar sobre productos.';
  if (p && p.name) {
    msg = 'Hola Absolut 360, quiero consultar por: ' + p.name +
      (p.sku ? ' (' + p.sku + ')' : '') +
      ' — S/ ' + Number(p.price || 0).toFixed(2);
  }
  if (typeof openWhatsAppChat === 'function') {
    openWhatsAppChat(msg);
  } else {
    var phone = '51901345791';
    window.location.href = 'https://wa.me/' + phone + '?text=' + encodeURIComponent(msg);
  }
}
window.consultProductWA = consultProductWA;

function sendOrderEmailJS(order) {
  const cfg = getEmailJSConfig();
  if (!cfg.ready || typeof emailjs === 'undefined') return Promise.resolve(false);
  const user = (typeof users !== 'undefined' ? users.find(u => u.id === order.userId) : null) || {};
  const itemsText = (order.items || []).map(it => it.name + ' x' + it.qty).join(', ');
  const subject = (order.extraSubject) || ('Nuevo pedido ' + order.id + ' — Absolut 360');
  const message = (order.extraMessage) || (
    'Pedido: ' + order.id +
    '\nCliente: ' + (order.userName || user.name || '') +
    '\nEmail: ' + (order.userEmail || user.email || '') +
    '\nTel: ' + (order.userPhone || user.phone || '') +
    '\nTotal: ' + (typeof formatPrice === 'function' ? formatPrice(order.total) : order.total) +
    '\nItems: ' + itemsText +
    '\nPago: ' + (order.paymentMethod || '')
  );
  const fromEmail = (STORE_CONTACT && STORE_CONTACT.email) || 'comercial@absolut-360.com';
  return emailjs.send(cfg.serviceId, cfg.templateId, {
    order_id: order.id,
    customer_name: order.userName || user.name || order.customerName || '',
    customer_email: order.userEmail || user.email || order.customerEmail || '',
    customer_phone: order.userPhone || user.phone || order.customerPhone || '',
    client_name: order.userName || user.name || order.customerName || '',
    total: (typeof formatPrice === 'function' ? formatPrice(order.total) : String(order.total)),
    items: itemsText,
    payment_method: order.paymentMethod || '',
    to_email: fromEmail,
    from_name: 'Absolut 360',
    from_email: fromEmail,
    reply_to: order.userEmail || user.email || order.customerEmail || fromEmail,
    subject,
    message
  }).then(() => true).catch(err => { console.warn('EmailJS', err); return false; });
}

function sendGenericEmailJS({ subject, message, client_name, order_id }) {
  const cfg = getEmailJSConfig();
  if (!cfg.ready || typeof emailjs === 'undefined') return Promise.resolve(false);
  const fromEmail = (STORE_CONTACT && STORE_CONTACT.email) || 'comercial@absolut-360.com';
  return emailjs.send(cfg.serviceId, cfg.templateId, {
    to_email: fromEmail,
    from_name: 'Absolut 360',
    from_email: fromEmail,
    reply_to: fromEmail,
    subject: subject || 'Aviso Absolut 360',
    message: message || '',
    client_name: client_name || '',
    order_id: order_id || '',
    customer_name: client_name || '',
    customer_email: '',
    customer_phone: '',
    total: '',
    items: '',
    payment_method: ''
  }).then(() => true).catch(err => { console.warn('EmailJS', err); return false; });
}

function createQuoteRequest(data) {
  const q = {
    id: 'COT-' + Date.now().toString(36).toUpperCase(),
    name: (data.name || '').trim(),
    email: (data.email || '').trim(),
    phone: (data.phone || '').trim(),
    productId: data.productId || null,
    productName: data.productName || '',
    qty: Number(data.qty) || 1,
    message: (data.message || '').trim(),
    status: 'nueva',
    seenByAdmin: false,
    date: new Date().toISOString(),
    token: (typeof genSecureToken === 'function'
      ? genSecureToken('COT')
      : 'T' + Math.random().toString(36).slice(2, 10).toUpperCase() + Date.now().toString(36).toUpperCase()),
    amount: null,
    unitPrice: null,
    notes: '',
    acceptedAt: null,
    orderId: null
  };
  quotes.unshift(q);
  saveQuotes();
  try {
    if (window.A360DbSync && typeof A360DbSync.pushQuote === 'function') {
      A360DbSync.pushQuote(q);
    }
  } catch (_) {}
  return q;
}

/** Link público para que el cliente acepte la cotización (como en el video) */
function getQuoteAcceptUrl(q) {
  const base = (location.origin && location.origin !== 'null')
    ? location.href.split('?')[0].replace(/admin\.html.*/i, 'app.html')
    : 'app.html';
  const clean = base.includes('app.html') ? base : base.replace(/[^/]*$/, 'app.html');
  return clean + '?acceptQuote=' + encodeURIComponent(q.token || q.id);
}

/** Formalizar cotización desde panel: monto + enviar link al cliente */
function formalizeQuote(id, amount, unitPrice, notes) {
  const q = quotes.find(x => x.id === id);
  if (!q) return null;
  q.amount = Number(amount) || 0;
  q.unitPrice = unitPrice != null ? Number(unitPrice) : (q.qty ? q.amount / q.qty : q.amount);
  q.notes = notes || q.notes || '';
  q.status = 'enviada';
  q.seenByAdmin = true;
  if (!q.token) q.token = (typeof genSecureToken === 'function' ? genSecureToken('COT') : 'T' + Math.random().toString(36).slice(2, 10).toUpperCase());
  saveQuotes();
  return q;
}

function buildQuoteAcceptedEmail(q, order) {
  const subject = 'Cotización ACEPTADA ' + q.id;
  const lines = [
    'Cotización ACEPTADA — Absolut 360',
    '',
    'Nº cotización: ' + q.id,
    'Cliente: ' + q.name,
    'Email: ' + q.email,
    'Teléfono: ' + q.phone,
    'Producto: ' + (q.productName || '-'),
    'Cantidad: ' + (q.qty || 1),
    'Monto total: S/ ' + Number(q.amount || 0).toFixed(2),
    order ? ('Pedido generado: ' + order.id) : '',
    q.notes ? ('Notas: ' + q.notes) : '',
    '',
    'Ver pedido en el panel admin o en el dashboard del cliente.',
    '',
    '— Sistema Absolut 360'
  ].filter(Boolean);
  return {
    subject,
    body: lines.join('\n'),
    mailto: 'mailto:' + (STORE_CONTACT.email || '') +
      '?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(lines.join('\n'))
  };
}

function buildQuoteSentEmail(q) {
  const link = getQuoteAcceptUrl(q);
  const subject = 'Cotización ' + q.id + ' — Absolut 360';
  const lines = [
    'Hola ' + q.name + ',',
    '',
    'Te enviamos tu cotización formal de Absolut 360:',
    '',
    'Nº: ' + q.id,
    'Producto: ' + (q.productName || '-'),
    'Cantidad: ' + (q.qty || 1),
    'Total: S/ ' + Number(q.amount || 0).toFixed(2),
    q.notes ? ('Detalle: ' + q.notes) : '',
    '',
    'Para ACEPTAR la cotización abre este enlace:',
    link,
    '',
    'También puedes responder a este correo o escribirnos por WhatsApp.',
    '',
    '— ' + (STORE_CONTACT.name || 'Absolut 360'),
    STORE_CONTACT.email || ''
  ].filter(Boolean);
  return {
    subject,
    body: lines.join('\n'),
    mailtoClient: 'mailto:' + encodeURIComponent(q.email) +
      '?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(lines.join('\n')),
    mailtoAdmin: 'mailto:' + encodeURIComponent(STORE_CONTACT.email || '') +
      '?subject=' + encodeURIComponent('Enviada ' + subject) +
      '&body=' + encodeURIComponent('Se generó link de aceptación para ' + q.name + '\n' + link),
    waClient: 'https://wa.me/' + String(q.phone || '').replace(/\D/g, '') +
      '?text=' + encodeURIComponent('Hola ' + q.name + ', tu cotización ' + q.id +
        ' por S/ ' + Number(q.amount || 0).toFixed(2) + ' está lista. Acéptala aquí: ' + link),
    link
  };
}

async function acceptQuoteByToken(token) {
  if (!token) return { ok: false, msg: 'Token inválido' };

  const q = quotes.find(x => x.token === token || x.id === token);
  if (!q) return { ok: false, msg: 'Cotización no encontrada' };
  if (q.status === 'aceptada' && q.orderId) {
    return { ok: true, already: true, quote: q, order: (orders || []).find(o => o.id === q.orderId) };
  }
  if (q.status === 'cerrada' || q.status === 'rechazada') {
    return { ok: false, msg: 'Esta cotización ya no está disponible' };
  }
  if (q.amount == null || Number(q.amount) <= 0) {
    return { ok: false, msg: 'La cotización aún no tiene monto formal. Espera la respuesta del equipo.' };
  }

  // Esperar confirmación del servidor cuando la API está disponible
  if (typeof DbApi !== 'undefined' && DbApi.acceptQuote && window.__A360_DB__) {
    try {
      const serverRes = await DbApi.acceptQuote(token);
      if (!serverRes || serverRes.error || (serverRes.ok === false)) {
        return { ok: false, msg: (serverRes && (serverRes.error || serverRes.msg)) || 'El servidor rechazó la aceptación' };
      }
    } catch (err) {
      console.warn('acceptQuote server', err);
      return { ok: false, msg: 'No se pudo confirmar con el servidor. Intenta de nuevo.' };
    }
  }

  const product = q.productId ? getProduct(q.productId) : null;
  const unit = q.unitPrice != null ? Number(q.unitPrice) : (product ? product.price : Number(q.amount) / (q.qty || 1));
  const qty = Number(q.qty) || 1;
  const order = {
    id: 'ORD-' + Date.now().toString(36).toUpperCase(),
    userId: currentUser ? currentUser.id : null,
    customerName: q.name,
    customerEmail: q.email,
    customerPhone: q.phone,
    items: [{
      id: product ? product.id : ('quote-' + q.id),
      name: q.productName || (product && product.name) || 'Ítem cotizado',
      price: unit,
      qty: qty,
      image: product ? product.image : ''
    }],
    subtotal: Number(q.amount),
    total: Number(q.amount),
    discount: 0,
    status: 'pendiente',
    paymentStatus: 'prepagado',
    paymentMethod: 'cotizacion',
    seenByAdmin: false,
    date: new Date().toISOString(),
    fromQuoteId: q.id,
    notes: q.notes || ''
  };
  if (typeof orders === 'undefined') window.orders = JSON.parse(localStorage.getItem('orders') || '[]');
  orders.unshift(order);
  localStorage.setItem('orders', JSON.stringify(orders));

  q.status = 'aceptada';
  q.acceptedAt = new Date().toISOString();
  q.orderId = order.id;
  q.seenByAdmin = false;
  saveQuotes();

  const mail = buildQuoteAcceptedEmail(q, order);
  try {
    if (typeof sendOrderEmailJS === 'function') {
      sendOrderEmailJS({
        id: order.id,
        customerName: q.name,
        total: order.total,
        extraSubject: mail.subject,
        extraMessage: mail.body
      });
    }
  } catch (_) {}

  return { ok: true, quote: q, order, mail };
}

async function openAcceptQuoteModal(token) {
  let overlay = document.getElementById('acceptQuoteModal');
  if (!overlay) {
    overlay = document.createElement('div');
    overlay.id = 'acceptQuoteModal';
    overlay.className = 'modal-overlay';
    document.body.appendChild(overlay);
  }
  // Mostrar estado de espera mientras el servidor responde
  overlay.innerHTML = `
    <div class="modal" style="max-width:420px;padding:24px">
      <h3>📋 Cotización</h3>
      <p>Confirmando aceptación con el servidor…</p>
    </div>`;
  overlay.classList.add('show');

  let res;
  try {
    res = await acceptQuoteByToken(token);
  } catch (e) {
    res = { ok: false, msg: 'Error al aceptar la cotización. Intenta de nuevo.' };
  }
  if (!res.ok) {
    overlay.innerHTML = `
      <div class="modal" style="max-width:420px;padding:24px">
        <button class="modal-close" type="button" aria-label="Cerrar">&times;</button>
        <h3>📋 Cotización</h3>
        <p style="color:var(--color-danger)">${res.msg}</p>
        <button type="button" class="btn-secondary" onclick="document.getElementById('acceptQuoteModal').classList.remove('show')">Cerrar</button>
      </div>`;
    overlay.querySelector('.modal-close').onclick = () => overlay.classList.remove('show');
    overlay.classList.add('show');
    return res;
  }
  const q = res.quote;
  const o = res.order;
  const mail = res.mail || buildQuoteAcceptedEmail(q, o);

  // Como en el video: correo automático "Cotización ACEPTADA …"
  if (!res.already && typeof dispatchSystemEmail === 'function') {
    const dispatched = dispatchSystemEmail({
      subject: mail.subject,
      body: mail.body,
      to: STORE_CONTACT.email,
      type: 'cotizacion_aceptada',
      meta: { quoteId: q.id, orderId: o && o.id, clientName: q.name }
    });
    // Vista del correo (Gmail-style demo) + abre mailto
    setTimeout(() => {
      showEmailSentModal({
        title: 'Cotización ACEPTADA — correo enviado',
        subject: mail.subject,
        body: mail.body,
        to: STORE_CONTACT.email,
        mailto: dispatched.mailto || mail.mailto
      });
    }, 350);
  }

  overlay.innerHTML = `
    <div class="modal" style="max-width:480px;padding:24px">
      <button class="modal-close" type="button" aria-label="Cerrar">&times;</button>
      <h3 style="margin:0 0 8px">${res.already ? '✅ Cotización ya aceptada' : '✅ Cotización ACEPTADA'}</h3>
      <p style="font-size:14px;margin:0 0 12px">Nº <strong>${q.id}</strong> · Pedido <strong>${o ? o.id : q.orderId}</strong></p>
      <div style="background:var(--color-bg-secondary);border-radius:12px;padding:14px;margin-bottom:14px;font-size:13px;line-height:1.5">
        <div><strong>Cliente:</strong> ${q.name}</div>
        <div><strong>Producto:</strong> ${q.productName || '-'}</div>
        <div><strong>Cantidad:</strong> ${q.qty || 1}</div>
        <div><strong>Total:</strong> S/ ${Number(q.amount || 0).toFixed(2)}</div>
      </div>
      <div class="email-inline-preview">
        <div class="email-inline-label">📧 Correo generado (como en el video)</div>
        <div class="email-inline-subject">Asunto: <strong>${mail.subject}</strong></div>
        <div class="email-inline-to">Para: ${STORE_CONTACT.email}</div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:12px">
        <a class="btn-primary" href="${mail.mailto}" style="text-decoration:none;text-align:center">✉️ Abrir correo</a>
        <a class="btn-secondary" target="_blank" rel="noopener"
          href="https://wa.me/${String(STORE_CONTACT.whatsapp||'').replace(/\D/g,'')}?text=${encodeURIComponent('Cotización ACEPTADA '+q.id+' · Pedido '+(o&&o.id)+' · '+q.name+' · S/ '+Number(q.amount||0).toFixed(2))}"
          style="text-decoration:none;text-align:center">💬 WhatsApp</a>
        <button type="button" class="btn-ghost" onclick="document.getElementById('acceptQuoteModal').classList.remove('show')">Cerrar</button>
      </div>
    </div>`;
  overlay.querySelector('.modal-close').onclick = () => overlay.classList.remove('show');
  overlay.onclick = (e) => { if (e.target === overlay) overlay.classList.remove('show'); };
  overlay.classList.add('show');
  if (!res.already) showToast('Cotización aceptada · correo: ' + mail.subject, 'success');
  // Clean URL
  try {
    const u = new URL(location.href);
    if (u.searchParams.has('acceptQuote')) {
      u.searchParams.delete('acceptQuote');
      history.replaceState({}, '', u.pathname + u.search + u.hash);
    }
  } catch (_) {}
  return res;
}

function checkAcceptQuoteFromUrl() {
  try {
    const params = new URLSearchParams(location.search);
    const token = params.get('acceptQuote');
    if (token) {
      setTimeout(() => openAcceptQuoteModal(token), 400);
    }
  } catch (_) {}
}

window.formalizeQuote = formalizeQuote;
window.acceptQuoteByToken = acceptQuoteByToken;
window.openAcceptQuoteModal = openAcceptQuoteModal;
window.getQuoteAcceptUrl = getQuoteAcceptUrl;
window.buildQuoteSentEmail = buildQuoteSentEmail;





function openQuoteModal(productId) {
  try {
    const p = (productId != null && productId !== '' && typeof getProduct === 'function')
      ? getProduct(Number(productId) || productId)
      : null;

    let overlay = document.getElementById('quoteRequestModal');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'quoteRequestModal';
      overlay.className = 'modal-overlay';
      overlay.setAttribute('role', 'dialog');
      overlay.setAttribute('aria-modal', 'true');
      document.body.appendChild(overlay);
    }

    overlay.innerHTML = `
      <div class="modal quote-modal-box" style="max-width:520px;width:100%;padding:24px;position:relative;z-index:1">
        <button type="button" class="modal-close" data-quote-close aria-label="Cerrar">&times;</button>
        <h3 style="margin:0 0 6px">📋 Solicitar cotización</h3>
        <p style="font-size:13px;color:var(--color-text-secondary);margin:0 0 14px">Para persona o empresa · Respuesta por WhatsApp o correo · Precios en <strong>S/</strong></p>
        <form id="quoteRequestForm" class="quote-form" novalidate>
          <input type="hidden" id="quoteProductId" value="">
          <div class="form-group">
            <label for="quoteProductName">Producto</label>
            <input type="text" id="quoteProductName" readonly>
          </div>
          <div class="form-group">
            <label for="quoteQty">Cantidad</label>
            <input type="number" id="quoteQty" min="1" value="1">
          </div>
          <div class="form-group">
            <label for="quoteName">Nombre *</label>
            <input type="text" id="quoteName" required maxlength="80" autocomplete="name" placeholder="Tu nombre">
          </div>
          <div class="form-group">
            <label for="quoteEmail">Email *</label>
            <input type="email" id="quoteEmail" required autocomplete="email" placeholder="tu@email.com">
          </div>
          <div class="form-group">
            <label for="quotePhone">Teléfono / WhatsApp *</label>
            <input type="tel" id="quotePhone" required inputmode="tel" autocomplete="tel" placeholder="901 345 791">
          </div>
          <div class="form-group">
            <label for="quoteMessage">Mensaje</label>
            <textarea id="quoteMessage" rows="3" maxlength="800" placeholder="Detalles, personalización, plazo..."></textarea>
          </div>
          <button type="submit" class="btn-primary" style="width:100%">Enviar solicitud</button>
        </form>
      </div>`;

    const closeQuote = () => {
      overlay.classList.remove('show');
      overlay.style.display = '';
      if (!document.querySelector('.modal-overlay.show')) {
        document.body.style.overflow = '';
      }
    };

    overlay.querySelector('[data-quote-close]')?.addEventListener('click', closeQuote);
    overlay.onclick = (e) => { if (e.target === overlay) closeQuote(); };

    const form = document.getElementById('quoteRequestForm');
    form.onsubmit = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const _qn = document.getElementById('quoteName');
      const _qe = document.getElementById('quoteEmail');
      const _qp = document.getElementById('quotePhone');
      const _qq = document.getElementById('quoteQty');
      const _qm = document.getElementById('quoteMessage');
      const pidEl = document.getElementById('quoteProductId');
      const pnameEl = document.getElementById('quoteProductName');

      let _qData = {
        name: (_qn && _qn.value) || '',
        email: (_qe && _qe.value) || '',
        phone: (_qp && _qp.value) || '',
        productId: (pidEl && pidEl.value) ? pidEl.value : null,
        productName: (pnameEl && pnameEl.value) || 'Consulta general',
        qty: (_qq && _qq.value) || 1,
        message: (_qm && _qm.value) || ''
      };

      if (typeof Validators !== 'undefined') {
        if (typeof clearFormErrors === 'function') clearFormErrors(form);
        const a = Validators.name(_qData.name);
        const b = Validators.email(_qData.email);
        let c = Validators.phonePE(_qData.phone);
        if (!c.ok) {
          const dig = String(_qData.phone || '').replace(/\D/g, '');
          if (dig.length >= 9) {
            c = { ok: true, value: dig.startsWith('51') ? dig : ('51' + dig.slice(-9)) };
          }
        }
        const d = Validators.qty(_qData.qty, { min: 1, max: 5000 });
        const f = Validators.text(_qData.message, { max: 800, label: 'Mensaje' });
        let bad = false;
        if (!a.ok) { if (typeof showFieldError === 'function') showFieldError(_qn, a.msg); bad = true; }
        if (!b.ok) { if (typeof showFieldError === 'function') showFieldError(_qe, b.msg); bad = true; }
        if (!c.ok) { if (typeof showFieldError === 'function') showFieldError(_qp, c.msg || 'Teléfono inválido'); bad = true; }
        if (!d.ok) { if (typeof showFieldError === 'function') showFieldError(_qq, d.msg); bad = true; }
        if (!f.ok) { if (typeof showFieldError === 'function') showFieldError(_qm, f.msg); bad = true; }
        if (bad) {
          if (typeof showToast === 'function') showToast('Revisa los campos del formulario', 'warning');
          return;
        }
        _qData = {
          name: a.value,
          email: b.value,
          phone: c.value,
          productId: _qData.productId,
          productName: _qData.productName,
          qty: d.value,
          message: f.value
        };
      } else {
        if (!_qData.name.trim() || !_qData.email.trim() || !_qData.phone.trim()) {
          if (typeof showToast === 'function') showToast('Completa nombre, email y teléfono', 'warning');
          return;
        }
      }

      const q = createQuoteRequest(_qData);
      closeQuote();
      if (typeof showToast === 'function') showToast('Cotización ' + q.id + ' enviada', 'success');

      const storePhone = String(
        (typeof STORE_CONTACT !== 'undefined' && STORE_CONTACT.whatsapp) ? STORE_CONTACT.whatsapp : '51901345791'
      ).replace(/\D/g, '') || '51901345791';

      const msgLines = [
        'Nueva cotización ' + q.id,
        'Cliente: ' + q.name,
        'Tel: ' + q.phone,
        'Email: ' + q.email,
        'Producto: ' + q.productName + ' x' + q.qty,
        q.message || ''
      ].filter(Boolean).join('\n');

      const waUrl = 'https://wa.me/' + storePhone + '?text=' + encodeURIComponent(msgLines);
      const win = window.open(waUrl, '_blank', 'noopener,noreferrer');
      if (!win) {
        // Popup bloqueado: crear enlace temporal
        const a = document.createElement('a');
        a.href = waUrl;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
    };

    // Rellenar datos del producto
    document.getElementById('quoteProductId').value = p ? String(p.id) : '';
    document.getElementById('quoteProductName').value = p ? p.name : 'Consulta general';
    document.getElementById('quoteQty').value = '1';

    if (typeof currentUser !== 'undefined' && currentUser) {
      document.getElementById('quoteName').value = currentUser.name || '';
      document.getElementById('quoteEmail').value = currentUser.email || '';
      let ph = String(currentUser.phone || '').replace(/\D/g, '');
      if (ph.length === 11 && ph.startsWith('51')) ph = ph.slice(2);
      if (ph.length === 9) document.getElementById('quotePhone').value = ph;
      else if (currentUser.phone && String(currentUser.phone).replace(/\D/g, '').length >= 9) {
        document.getElementById('quotePhone').value = currentUser.phone;
      }
    }

    // Cerrar otros modales para que se vea el de cotización
    try {
      document.querySelectorAll('.modal-overlay.show').forEach(m => {
        if (m.id !== 'quoteRequestModal') m.classList.remove('show');
      });
    } catch (_) {}

    overlay.classList.add('show');
    overlay.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    // Foco en el primer campo vacío
    setTimeout(() => {
      const name = document.getElementById('quoteName');
      const phone = document.getElementById('quotePhone');
      if (name && !name.value) name.focus();
      else if (phone && !phone.value) phone.focus();
    }, 100);
  } catch (err) {
    console.error('openQuoteModal', err);
    if (typeof showToast === 'function') showToast('No se pudo abrir el formulario de cotización', 'error');
    else alert('No se pudo abrir cotización: ' + (err && err.message));
  }
}
window.openQuoteModal = openQuoteModal;

function exportOrdersCSV() {
  const rows = [['ID', 'Fecha', 'Cliente', 'Email', 'Teléfono', 'Total', 'Estado envío', 'Estado cobro', 'Pago', 'Items']];
  (orders || []).forEach(o => {
    const user = (users || []).find(u => u.id === o.userId) || {};
    rows.push([
      o.id,
      o.date,
      o.userName || user.name || '',
      o.userEmail || user.email || '',
      o.userPhone || user.phone || '',
      o.total,
      o.status || '',
      o.paymentStatus || '',
      o.paymentMethod || '',
      (o.items || []).map(it => it.name + ' x' + it.qty).join('; ')
    ]);
  });
  const csv = rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'pedidos-absolut360.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function exportQuotesCSV() {
  const rows = [['ID', 'Fecha', 'Nombre', 'Email', 'Teléfono', 'Producto', 'Cantidad', 'Estado', 'Mensaje']];
  (quotes || []).forEach(q => {
    rows.push([q.id, q.date, q.name, q.email, q.phone, q.productName, q.qty, q.status, q.message || '']);
  });
  const csv = rows.map(r => r.map(c => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'cotizaciones-absolut360.csv';
  a.click();
  URL.revokeObjectURL(url);
}


let currentProduct = null;
let clientDashTab = 'overview';

