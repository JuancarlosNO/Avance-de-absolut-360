/**
 * Absolut 360 — Día 1–2: escape HTML, validaciones, helpers de contacto
 * Incluir ANTES de app.js
 */
(function (global) {
  'use strict';

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeAttr(str) {
    return escapeHtml(str).replace(/`/g, '&#96;');
  }

  function stripTags(str) {
    return String(str == null ? '' : str).replace(/<[^>]*>/g, '');
  }

  function normalizeSpace(str) {
    return String(str || '').replace(/\s+/g, ' ').trim();
  }

  const Validators = {
    email(v) {
      const s = normalizeSpace(v).toLowerCase();
      if (!s) return { ok: false, msg: 'El email es obligatorio' };
      if (s.length > 120) return { ok: false, msg: 'Email demasiado largo' };
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)) return { ok: false, msg: 'Email no válido' };
      return { ok: true, value: s };
    },
    password(v, opts) {
      const min = (opts && opts.min) || 6;
      const max = (opts && opts.max) || 64;
      const s = String(v || '');
      if (!s) return { ok: false, msg: 'La contraseña es obligatoria' };
      if (s.length < min) return { ok: false, msg: 'Mínimo ' + min + ' caracteres' };
      if (s.length > max) return { ok: false, msg: 'Máximo ' + max + ' caracteres' };
      return { ok: true, value: s };
    },
    name(v, opts) {
      const min = (opts && opts.min) || 2;
      const max = (opts && opts.max) || 80;
      const s = normalizeSpace(stripTags(v));
      if (!s) return { ok: false, msg: 'El nombre es obligatorio' };
      if (s.length < min) return { ok: false, msg: 'Nombre demasiado corto' };
      if (s.length > max) return { ok: false, msg: 'Nombre demasiado largo' };
      if (/[<>]/.test(s)) return { ok: false, msg: 'Caracteres no permitidos' };
      return { ok: true, value: s };
    },
    phonePE(v) {
      const raw = String(v || '').trim();
      if (!raw) return { ok: false, msg: 'El teléfono es obligatorio' };
      let digits = raw.replace(/\D/g, '');
      if (digits.length === 9 && digits.startsWith('9')) digits = '51' + digits;
      else if (digits.length === 10 && digits.startsWith('0')) digits = '51' + digits.slice(1);
      if (digits.length < 11 || digits.length > 13) {
        return { ok: false, msg: 'Teléfono inválido. Ej: 987654321 o +51 987 654 321' };
      }
      return { ok: true, value: digits, display: '+' + digits };
    },
    text(v, opts) {
      opts = opts || {};
      const min = opts.min || 0;
      const max = opts.max != null ? opts.max : 500;
      const required = !!opts.required;
      const label = opts.label || 'Campo';
      const s = normalizeSpace(stripTags(v));
      if (required && !s) return { ok: false, msg: label + ' es obligatorio' };
      if (s.length < min) return { ok: false, msg: label + ': mínimo ' + min + ' caracteres' };
      if (s.length > max) return { ok: false, msg: label + ': máximo ' + max + ' caracteres' };
      return { ok: true, value: s };
    },
    qty(v, opts) {
      opts = opts || {};
      const min = opts.min != null ? opts.min : 1;
      const max = opts.max != null ? opts.max : 9999;
      const n = parseInt(v, 10);
      if (!Number.isFinite(n) || n < min) return { ok: false, msg: 'Cantidad mínima: ' + min };
      if (n > max) return { ok: false, msg: 'Cantidad máxima: ' + max };
      return { ok: true, value: n };
    },
    rating(v) {
      const n = parseInt(v, 10);
      if (!Number.isFinite(n) || n < 1 || n > 5) return { ok: false, msg: 'Calificación de 1 a 5' };
      return { ok: true, value: n };
    }
  };

  function showFieldError(el, msg) {
    if (!el) return;
    el.classList.add('input-error');
    el.setAttribute('aria-invalid', 'true');
    var parent = el.parentElement;
    if (!parent) return;
    var err = parent.querySelector('.field-error');
    if (!err) {
      err = document.createElement('div');
      err.className = 'field-error';
      parent.appendChild(err);
    }
    err.textContent = msg || '';
  }

  function clearFieldError(el) {
    if (!el) return;
    el.classList.remove('input-error');
    el.removeAttribute('aria-invalid');
    var parent = el.parentElement;
    if (parent) {
      var err = parent.querySelector('.field-error');
      if (err) err.textContent = '';
    }
  }

  function clearFormErrors(form) {
    if (!form) return;
    form.querySelectorAll('.input-error').forEach(clearFieldError);
    form.querySelectorAll('.field-error').forEach(function (e) { e.textContent = ''; });
  }

  /** Inicializa EmailJS si hay claves reales (app.js EMAILJS_CONFIG o localStorage EMAILJS_KEYS) */
  function initEmailJSFromConfig() {
    try {
      if (typeof emailjs === 'undefined') return false;
      var cfg = null;
      if (typeof getEmailJSConfig === 'function') cfg = getEmailJSConfig();
      else if (typeof EMAILJS_CONFIG !== 'undefined') cfg = EMAILJS_CONFIG;
      if (!cfg) return false;
      var key = cfg.publicKey;
      if (!key || key === 'TU_PUBLIC_KEY') {
        try {
          var saved = JSON.parse(localStorage.getItem('EMAILJS_KEYS') || 'null');
          if (saved && saved.publicKey) key = saved.publicKey;
        } catch (e) {}
      }
      if (!key || key === 'TU_PUBLIC_KEY') return false;
      emailjs.init({ publicKey: key });
      return true;
    } catch (e) {
      console.warn('EmailJS init', e);
      return false;
    }
  }

  global.escapeHtml = escapeHtml;
  global.escapeAttr = escapeAttr;
  global.stripTags = stripTags;
  global.normalizeSpace = normalizeSpace;
  global.Validators = Validators;
  global.showFieldError = showFieldError;
  global.clearFieldError = clearFieldError;
  global.clearFormErrors = clearFormErrors;
  global.initEmailJSFromConfig = initEmailJSFromConfig;
})(typeof window !== 'undefined' ? window : this);
