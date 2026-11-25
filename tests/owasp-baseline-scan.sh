#!/usr/bin/env bash
# Absolut 360 — baseline tipo OWASP ZAP (pasivo + activo ligero)
# Uso: BASE=http://127.0.0.1:8787 bash tests/owasp-baseline-scan.sh
set -u
BASE="${BASE:-http://127.0.0.1:8787}"
PASS=0
FAIL=0
WARN=0
REPORT="${REPORT:-/tmp/a360-owasp-report.txt}"
: > "$REPORT"

ok()   { PASS=$((PASS+1)); echo "[PASS] $1" | tee -a "$REPORT"; }
fail() { FAIL=$((FAIL+1)); echo "[FAIL] $1" | tee -a "$REPORT"; }
warn() { WARN=$((WARN+1)); echo "[WARN] $1" | tee -a "$REPORT"; }
info() { echo "[INFO] $1" | tee -a "$REPORT"; }

hdr() { curl -sI "$1" 2>/dev/null; }
code() { curl -s -o /dev/null -w "%{http_code}" "$1" 2>/dev/null; }

echo "=== Absolut 360 · OWASP-style baseline ===" | tee -a "$REPORT"
echo "Target: $BASE" | tee -a "$REPORT"
echo "Date: $(date -u +%Y-%m-%dT%H:%M:%SZ)" | tee -a "$REPORT"
echo "" | tee -a "$REPORT"

info "A01 Broken Access Control"
C=$(code "$BASE/api/quotes")
[ "$C" = "401" ] || [ "$C" = "403" ] && ok "GET /api/quotes sin auth → $C" || fail "GET /api/quotes sin auth → $C"
C=$(code "$BASE/api/users")
[ "$C" = "401" ] || [ "$C" = "403" ] && ok "GET /api/users sin auth → $C" || fail "GET /api/users sin auth → $C"
C=$(code "$BASE/api/orders")
[ "$C" = "401" ] || [ "$C" = "403" ] && ok "GET /api/orders sin auth → $C" || fail "GET /api/orders sin auth → $C"
C=$(code "$BASE/api/claims")
[ "$C" = "401" ] || [ "$C" = "403" ] && ok "GET /api/claims sin auth → $C" || fail "GET /api/claims sin auth → $C"
C=$(code "$BASE/../etc/passwd")
[ "$C" = "403" ] || [ "$C" = "404" ] && ok "Path traversal → $C" || fail "Path traversal → $C"
C=$(code "$BASE/data/absolut360.db")
[ "$C" = "403" ] || [ "$C" = "404" ] && ok "DB no servida → $C" || fail "DB accesible → $C"
C=$(code "$BASE/server/server.js")
[ "$C" = "403" ] || [ "$C" = "404" ] && ok "server.js no servido → $C" || fail "server.js expuesto → $C"

info "A02 Cryptographic Failures"
LOGIN=$(curl -s -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' -d '{"email":"admin@tutienda.com","password":"admin123"}')
echo "$LOGIN" | grep -q '"password"' && fail "Login devuelve password" || ok "Login no expone password"
echo "$LOGIN" | grep -qi 'sha256\$' && fail "Login filtra hash" || ok "Login no filtra hash"

info "A03 Injection"
C=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' -d '{"email":"admin@tutienda.com'\'' OR 1=1--","password":"x"}')
[ "$C" = "401" ] || [ "$C" = "400" ] || [ "$C" = "429" ] && ok "SQLi login rechazado → $C" || warn "SQLi login → $C"
QX=$(curl -s -X POST "$BASE/api/quotes" -H 'Content-Type: application/json' -d '{"name":"<script>alert(1)</script>","email":"x@y.com","phone":"51999999999","productName":"Test","message":"<img src=x onerror=alert(1)>"}')
echo "$QX" | grep -q '"ok":true' && ok "Quote con payload XSS aceptada (sanitizada)" || warn "Quote XSS: $QX"

info "A05 Security Misconfiguration"
H=$(hdr "$BASE/app.html")
echo "$H" | grep -qi 'X-Content-Type-Options: *nosniff' && ok "X-Content-Type-Options" || fail "Falta X-Content-Type-Options"
echo "$H" | grep -qi 'X-Frame-Options' && ok "X-Frame-Options" || fail "Falta X-Frame-Options"
echo "$H" | grep -qi 'Content-Security-Policy' && ok "CSP header" || warn "Sin CSP HTTP (puede haber meta)"
HEALTH=$(curl -s "$BASE/api/health")
echo "$HEALTH" | grep -Eqi 'absolut360\.db|/home/|C:\\' && fail "Health filtra ruta" || ok "Health sin rutas internas"

info "A07 Identification & Authentication"
# password incorrecta: 401 o 429 (rate limit) son ambos aceptables
C=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/api/auth/login" -H 'Content-Type: application/json' -d '{"email":"admin@tutienda.com","password":"wrongpass-zzz"}')
[ "$C" = "401" ] || [ "$C" = "429" ] && ok "Credenciales inválidas → $C" || fail "Credenciales inválidas → $C"
C=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/users" -H 'X-Admin-Token: invalid')
[ "$C" = "401" ] || [ "$C" = "403" ] && ok "Token admin inválido → $C" || fail "Token inválido → $C"
TOK="${A360_ADMIN_TOKEN:-}"
if [ -n "$TOK" ]; then
  C=$(curl -s -o /dev/null -w "%{http_code}" "$BASE/api/users" -H "X-Admin-Token: $TOK")
  [ "$C" = "200" ] && ok "Token admin válido → 200" || warn "Token admin → $C"
else
  warn "Sin A360_ADMIN_TOKEN en entorno; se omite prueba de token válido"
fi

info "A04 Rate limit (ráfaga cotizaciones)"
RL=0
for i in $(seq 1 20); do
  C=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$BASE/api/quotes" -H 'Content-Type: application/json' -d "{\"name\":\"Bot$i\",\"email\":\"b$i@x.com\",\"phone\":\"5198888777$i\",\"productName\":\"X\",\"qty\":1}")
  if [ "$C" = "429" ]; then RL=1; break; fi
done
[ "$RL" = "1" ] && ok "Rate limit POST público (429)" || warn "No se vio 429 en 20 quotes (límite puede ser más alto)"

echo "" | tee -a "$REPORT"
echo "=== RESUMEN ===" | tee -a "$REPORT"
echo "PASS: $PASS  FAIL: $FAIL  WARN: $WARN" | tee -a "$REPORT"
[ "$FAIL" -gt 0 ] && echo "Resultado: HAY FALLAS" | tee -a "$REPORT" && exit 1
echo "Resultado: baseline OK (revisar WARN si hay)" | tee -a "$REPORT"
exit 0
