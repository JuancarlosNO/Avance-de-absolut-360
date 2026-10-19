/**
 * Absolut 360 — js/crypto-demo.js (Día 6)
 * Hash de contraseñas (demo) + tokens de cotización seguros.
 * Cargar DESPUÉS de security.js y ANTES de config.js / state.js.
 *
 * ⚠️ DEMO: el hashing ocurre en el navegador (SHA-256 + salt) solo para
 * NO guardar contraseñas en texto plano en localStorage. Esto reduce el riesgo
 * de que se vean las claves, pero NO sustituye a un backend real con
 * bcrypt / scrypt / argon2 (que es lo recomendado en producción).
 */
(function (global) {
  'use strict';

  // =============================================================
  // SHA-256 síncrono (dominio público, basado en FIPS 180-4).
  // Acepta strings UTF-8 y devuelve el hash en hexadecimal.
  // =============================================================
  function sha256(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    // Normalizar a UTF-8
    ascii = unescape(encodeURIComponent(String(ascii == null ? '' : ascii)));

    var mathPow = Math.pow;
    var maxWord = mathPow(2, 32);
    var result = '';
    var words = [];
    var asciiBitLength = ascii.length * 8;

    // Valores iniciales (memorizados en la propia función)
    var hash = sha256.h = sha256.h || [];
    var k = sha256.k = sha256.k || [];
    var primeCounter = k.length;

    var isComposite = {};
    for (var candidate = 2; primeCounter < 64; candidate++) {
      if (!isComposite[candidate]) {
        for (var i = 0; i < 313; i += candidate) { isComposite[i] = candidate; }
        hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
        k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
      }
    }

    ascii += '\x80';
    while (ascii.length % 64 - 56) ascii += '\x00';
    for (var i = 0; i < ascii.length; i++) {
      var j = ascii.charCodeAt(i);
      words[i >> 2] |= j << ((3 - i) % 4) * 8;
    }
    words[words.length] = ((asciiBitLength / maxWord) | 0);
    words[words.length] = (asciiBitLength);

    for (var j = 0; j < words.length;) {
      var w = words.slice(j, j += 16);
      var oldHash = hash;
      hash = hash.slice(0, 8);

      for (var i = 0; i < 64; i++) {
        var w15 = w[i - 15], w2 = w[i - 2];
        var a = hash[0], e = hash[4];
        var temp1 = hash[7] +
          (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
          ((e & hash[5]) ^ ((~e) & hash[6])) +
          k[i] +
          (w[i] = (i < 16) ? w[i] : (
            w[i - 16] +
            (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
            w[i - 7] +
            (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))
          ) | 0);
        var temp2 = (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
          ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
        hash = [(temp1 + temp2) | 0].concat(hash);
        hash[4] = (hash[4] + temp1) | 0;
      }

      for (var i = 0; i < 8; i++) {
        hash[i] = (hash[i] + oldHash[i]) | 0;
      }
    }

    for (var i = 0; i < 8; i++) {
      for (var j = 3; j + 1; j--) {
        var b = (hash[i] >> (j * 8)) & 255;
        result += ((b < 16) ? 0 : '') + b.toString(16);
      }
    }
    return result;
  }

  // =============================================================
  // Aleatoriedad segura
  // =============================================================
  function randomBytesHex(n) {
    n = n || 16;
    var arr = new Uint8Array(n);
    if (global.crypto && global.crypto.getRandomValues) {
      global.crypto.getRandomValues(arr);
    } else {
      // Fallback (no criptográfico) solo si el navegador no soporta WebCrypto
      for (var i = 0; i < n; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    var out = '';
    for (var k = 0; k < arr.length; k++) {
      out += arr[k].toString(16).padStart(2, '0');
    }
    return out;
  }

  /**
   * Token de cotización seguro e inadivinable.
   * Ej: genSecureToken('COT') -> "COT-9F3A...C1" (128 bits de entropía)
   */
  function genSecureToken(prefix, bytes) {
    prefix = prefix || 'T';
    bytes = bytes || 16; // 128 bits
    return prefix + '-' + randomBytesHex(bytes).toUpperCase();
  }

  // =============================================================
  // Hash de contraseñas (demo): formato  sha256$<salt>$<hash>
  // =============================================================
  var HASH_PREFIX = 'sha256$';

  function hashPassword(password, salt) {
    salt = salt || randomBytesHex(8); // salt de 64 bits por usuario
    var h = sha256(salt + ':' + String(password == null ? '' : password));
    return HASH_PREFIX + salt + '$' + h;
  }

  function isHashed(stored) {
    return typeof stored === 'string' && stored.indexOf(HASH_PREFIX) === 0;
  }

  /** Compara una contraseña en claro contra el valor guardado (hash o texto plano). */
  function verifyPassword(password, stored) {
    if (stored == null) return false;
    if (isHashed(stored)) {
      var rest = stored.slice(HASH_PREFIX.length);
      var idx = rest.indexOf('$');
      if (idx < 0) return false;
      var salt = rest.slice(0, idx);
      return hashPassword(password, salt) === stored;
    }
    // Compatibilidad: usuarios antiguos aún en texto plano
    return String(password) === String(stored);
  }

  /** Migra contraseñas en texto plano de una lista de usuarios a hash. Devuelve cuántas cambió. */
  function hashPlainUsers(list) {
    if (!Array.isArray(list)) return 0;
    var changed = 0;
    for (var i = 0; i < list.length; i++) {
      var u = list[i];
      if (u && typeof u.password === 'string' && !isHashed(u.password)) {
        u.password = hashPassword(u.password);
        changed++;
      }
    }
    return changed;
  }

  var api = {
    sha256: sha256,
    randomBytesHex: randomBytesHex,
    genSecureToken: genSecureToken,
    hashPassword: hashPassword,
    verifyPassword: verifyPassword,
    isHashed: isHashed,
    hashPlainUsers: hashPlainUsers,
    HASH_PREFIX: HASH_PREFIX
  };

  global.CryptoDemo = api;
  // Atajos globales
  global.sha256 = sha256;
  global.genSecureToken = genSecureToken;
  global.hashPassword = hashPassword;
  global.verifyPassword = verifyPassword;
  global.isHashed = isHashed;
  global.hashPlainUsers = hashPlainUsers;
})(typeof window !== 'undefined' ? window : this);
