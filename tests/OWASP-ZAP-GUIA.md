# Escanear Absolut 360 con OWASP ZAP

## 1. Levantar la app (target)

```bash
cd server
export A360_ADMIN_TOKEN="$(openssl rand -hex 32)"
PORT=8787 node server.js
```

Target: `http://127.0.0.1:8787`

## 2. Instalar ZAP

- Desktop: https://www.zaproxy.org/download/
- Docker (recomendado para CI):

```bash
docker pull ghcr.io/zaproxy/zaproxy:stable
```

## 3. Baseline scan (rápido, pasivo + pocos activos)

```bash
docker run --rm --network=host \
  -v "$(pwd):/zap/wrk:rw" \
  ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t http://127.0.0.1:8787 \
  -r zap-baseline-report.html \
  -x zap-baseline-report.xml
```

Si `host` network no funciona (Mac/Windows):

```bash
docker run --rm -v "$(pwd):/zap/wrk:rw" \
  ghcr.io/zaproxy/zaproxy:stable \
  zap-baseline.py -t http://host.docker.internal:8787 \
  -r zap-baseline-report.html
```

## 4. Full scan (más agresivo)

```bash
docker run --rm --network=host \
  -v "$(pwd):/zap/wrk:rw" \
  ghcr.io/zaproxy/zaproxy:stable \
  zap-full-scan.py -t http://127.0.0.1:8787 \
  -r zap-full-report.html
```

⚠️ Full scan puede generar muchos POST de prueba (cotizaciones, login). Usa un entorno de prueba.

## 5. ZAP Desktop (GUI)

1. Abrir ZAP → **Automated Scan**
2. URL: `http://127.0.0.1:8787`
3. Marcar **Use traditional spider** + **Ajax spider** (para el SPA/HTML)
4. Attack → revisar **Alerts**

### Context / autenticación (opcional)

- Include: `http://127.0.0.1:8787.*`
- Exclude: logout, `wa.me`, CDNs
- Header de sesión admin (solo en lab):

```
X-Admin-Token: <tu token de entorno>
```

## 6. Qué alertas esperar y cómo interpretarlas

| Alerta ZAP típica | En Absolut 360 |
|-------------------|----------------|
| Missing CSP | Debe estar en headers HTML (ya añadido) |
| X-Frame-Options | Debe estar SAMEORIGIN |
| Cookie without Secure/HttpOnly | Sesión en sessionStorage, no cookies de sesión propias |
| Path traversal | Debe fallar 403/404 en `/data/*.db` |
| SQL Injection | Consultas parametrizadas + sql.js |
| XSS reflected | Sanitización server + escapeHtml cliente |
| Sensitive file exposure | `.db`, `server.js` bloqueados |
| CORS misconfig | Solo localhost por defecto |

## 7. Baseline local sin ZAP (incluido)

```bash
A360_ADMIN_TOKEN='tu-token' BASE=http://127.0.0.1:8787 bash tests/owasp-baseline-scan.sh
```

## 8. OWASP Top 10 — checklist manual

- [ ] A01 Access control: APIs admin → 401 sin token
- [ ] A02 Crypto: passwords hasheadas, no en respuestas
- [ ] A03 Injection: payloads `' OR 1=1` no autentican
- [ ] A04 Design: rate limit en login y POST públicos
- [ ] A05 Misconfig: headers, sin listar directorios, sin `.db`
- [ ] A06 Components: actualizar sql.js / Supabase client
- [ ] A07 Auth: rate limit, mensajes uniformes
- [ ] A08 Integrity: no confiar en datos del cliente para precios finales en prod
- [ ] A09 Logging: revisar logs del server ante 401/429
- [ ] A10 SSRF: no hay fetch de URLs del usuario

## 9. Limitaciones honestas

Esta es una **demo frontend + API local**. ZAP no sustituye:

- Pentest con cuenta admin real
- Revisión de RLS en Supabase
- Pruebas de lógica de negocio (precios, cupones, tokens de cotización)
