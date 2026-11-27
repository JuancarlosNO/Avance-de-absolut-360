# Guía de pruebas de seguridad — Absolut 360

Herramientas que mencionó Sebastián Ríos Mori + cómo usarlas con este proyecto.

> **Importante:** solo escanea dominios/URLs que te pertenezcan o tengas permiso escrito.

---

## Resumen rápido

| Herramienta | Qué mide | ¿Sirve en localhost? | Requisito |
|-------------|----------|----------------------|-----------|
| **1. Sucuri SiteCheck** | Malware visible, blacklists, CMS | ❌ No | URL **pública** `https://...` |
| **2. SSL Labs** | HTTPS, certificado, protocolos TLS | ❌ No | Dominio con **HTTPS real** |
| **3. OWASP ZAP** | Vulnerabilidades de la app (XSS, headers, APIs…) | ✅ Sí | App corriendo + ZAP o Docker |

Para tu estado actual (demo local / sin dominio público):

1. **ZAP** es el que más valor te da **ahora**.
2. Sucuri y SSL Labs cuando publiques en un hosting con HTTPS (Vercel, Netlify, VPS, etc.).

---

## 1. Sucuri SiteCheck (revisión rápida externa)

- Web: https://sitecheck.sucuri.net/
- Pega la URL pública, ej. `https://tudominio.com`
- Revisa: malware en el HTML, blacklists (Google, etc.), software detectado

**Limitación:** solo ve lo que un visitante ve en el navegador. No entra al servidor ni a SQLite/Supabase.

Cuando tengas dominio:
1. Despliega la carpeta (o el front + API detrás de HTTPS).
2. Abre SiteCheck → Scan.
3. Si sale “No Malware Found” ≠ “impenetrable”; es solo limpieza externa.

---

## 2. SSL Labs (HTTPS y certificado)

- Web: https://www.ssllabs.com/ssltest/
- Introduce solo el **hostname** (sin path): `tudominio.com`

Buscas:
- Grado **A** o **A+**
- TLS 1.2+ (sin SSLv3 / TLS 1.0)
- Certificado válido (Let’s Encrypt está bien)
- HSTS activado (recomendado)

**En local no aplica.** El server Node escucha HTTP en `127.0.0.1`. En producción:

```text
Internet → Nginx/Caddy (HTTPS) → Node 127.0.0.1:8787
```

o hosting estático + Supabase (HTTPS ya lo da el proveedor).

---

## 3. OWASP ZAP (el más útil para este proyecto)

ZAP hace DAST: spider + escaneo pasivo/activo de la app real.

### Opción A — ZAP Desktop (recomendado para empezar)

1. Descarga: https://www.zaproxy.org/download/
2. Arranca tu app:
   ```bash
   cd server
   export A360_ADMIN_TOKEN="$(openssl rand -hex 32)"
   PORT=8787 node server.js
   ```
3. En el navegador: `http://127.0.0.1:8787/app.html`
4. En ZAP:
   - **Automated Scan** → URL `http://127.0.0.1:8787`
   - O **Manual Explore** con el navegador de ZAP y navega: catálogo, cotización, login, admin
5. Revisa Alerts (High / Medium).

### Opción B — Baseline con Docker

```bash
# Terminal 1: app
cd server && A360_ADMIN_TOKEN=test PORT=8787 node server.js

# Terminal 2: escaneo (Linux)
docker run --rm --network=host -v "$(pwd)":/zap/wrk/:rw \
  zaproxy/zap-stable zap-baseline.py \
  -t http://127.0.0.1:8787 \
  -r zap-report.html -m 2
```

El reporte queda en `zap-report.html`.

### Qué deberías verificar a mano en ZAP (checklist Absolut 360)

| Prueba | Esperado con la versión endurecida |
|--------|-------------------------------------|
| `GET /data/absolut360.db` | **403** |
| `GET /api/quotes` sin token | **401** |
| `GET /api/users` sin token | **401** |
| Headers HTML | `Content-Security-Policy`, `X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff` |
| Formulario cotización | No ejecuta HTML en nombre/mensaje (XSS reflejado/almacenado) |
| Login brute force | Tras varios intentos → **429** |
| Path `../` | **403** |

### OWASP “Secure My App”

No es un producto único con ese nombre exacto en OWASP; lo habitual es:

- **OWASP Top 10** como guía de riesgos  
- **ZAP** como herramienta de escaneo  
- **Cheat Sheet Series** (CSP, Auth, XSS, etc.)

Para este proyecto, el flujo práctico es: **ZAP + checklist Top 10** + (cuando haya dominio) Sucuri + SSL Labs.

---

## Checklist OWASP Top 10 (adaptado a Absolut 360)

1. **Broken Access Control** — listados admin solo con token/sesión; cotizaciones ajenas no listables sin admin/RPC.
2. **Cryptographic failures** — passwords hasheadas; en prod HTTPS obligatorio.
3. **Injection** — parámetros en SQL del server con placeholders; sanitize en inputs.
4. **Insecure design** — honeypot + rate limit en cotizaciones.
5. **Security misconfiguration** — headers + CSP; no servir `.db`.
6. **Vulnerable components** — mantener `@supabase/supabase-js` y dependencias al día.
7. **Auth failures** — rate limit login; no filtrar si el email existe.
8. **Software/data integrity** — no confiar en datos del cliente para precios finales en prod.
9. **Logging/monitoring** — en prod: logs de auth fallidos y rate limits (Supabase/dashboard).
10. **SSRF** — no hay fetch de URLs arbitrarias del usuario en el server actual.

---

## Orden recomendado para ti

```text
Hoy (local)
  1. Levantar server endurecido
  2. Probar checklist manual (curl / navegador)
  3. Instalar OWASP ZAP → Automated Scan a 127.0.0.1:8787

Cuando publiques con HTTPS
  4. SSL Labs → objetivo A/A+
  5. Sucuri SiteCheck → sin malware / no blacklist

Con Supabase activo
  6. Revisar RLS en Table Editor (anon no debe SELECT * quotes)
  7. ZAP otra vez contra la URL pública
```

## Comandos de smoke test local

```bash
# Health
curl -s http://127.0.0.1:8787/api/health

# DB no debe descargarse
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8787/data/absolut360.db
# → 403

# Quotes sin auth
curl -s http://127.0.0.1:8787/api/quotes
# → {"error":"No autorizado"}

# Headers
curl -sI http://127.0.0.1:8787/app.html | grep -iE 'content-security|x-frame|x-content|referrer'
```

---

## Nota sobre “OWASP Secure My App / ZAP”

Usa **ZAP** como herramienta principal de prueba dinámica. Complementa con el **OWASP Top 10** y, en producción, **SSL Labs** + **Sucuri**. Si quieres un informe formal después del primer escaneo ZAP, pega aquí los hallazgos High/Medium y los priorizamos.
