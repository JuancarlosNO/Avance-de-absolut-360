#!/usr/bin/env bash
# Pruebas mínimas de seguridad: precios de pedido y aceptación de cotización.
# Uso:
#   export A360_ADMIN_TOKEN="tu-token"   # el mismo con el que arrancaste el server
#   ./tests/curl-smoke.sh
#   # o: BASE=http://127.0.0.1:8787 ./tests/curl-smoke.sh

set -euo pipefail

BASE="${BASE:-http://127.0.0.1:8787}"
TOKEN="${A360_ADMIN_TOKEN:-}"

red()  { printf '\033[31m%s\033[0m\n' "$*"; }
green(){ printf '\033[32m%s\033[0m\n' "$*"; }
info() { printf '\033[36m→ %s\033[0m\n' "$*"; }

if ! curl -sf "$BASE/api/products" >/dev/null 2>&1; then
  red "No responde $BASE/api/products. Arranca el server: PORT=8787 node server.js"
  exit 1
fi

info "1) Productos disponibles"
PRODUCTS=$(curl -sf "$BASE/api/products")
# Primer producto con id y price (jq opcional; fallback con node)
read -r PID PPRICE <<EOF
$(node -e '
  const d=JSON.parse(process.argv[1]);
  const p=Array.isArray(d)?d[0]:(d.products||d)[0];
  if(!p) process.exit(2);
  console.log(p.id, p.price);
' "$PRODUCTS")
EOF
echo "   producto id=$PID price=$PPRICE"

info "2) Pedido con total manipulado (debe fallar 400)"
BAD=$(curl -s -o /tmp/a360-bad.json -w "%{http_code}" -X POST "$BASE/api/orders" \
  -H "Content-Type: application/json" \
  -d "{\"client_name\":\"Test\",\"client_email\":\"t@test.com\",\"items\":[{\"id\":$PID,\"qty\":1,\"unitPrice\":1}],\"total\":1}")
if [ "$BAD" = "400" ]; then
  green "   OK HTTP $BAD — $(cat /tmp/a360-bad.json)"
else
  red "   FALLO: esperaba 400, obtuve $BAD — $(cat /tmp/a360-bad.json)"
fi

info "3) Pedido con total correcto (debe ser 201)"
GOOD=$(curl -s -o /tmp/a360-good.json -w "%{http_code}" -X POST "$BASE/api/orders" \
  -H "Content-Type: application/json" \
  -d "{\"client_name\":\"Test\",\"client_email\":\"t@test.com\",\"items\":[{\"id\":$PID,\"qty\":2}],\"total\":$(node -e "console.log(($PPRICE*2).toFixed(2))")}")
if [ "$GOOD" = "201" ]; then
  green "   OK HTTP $GOOD — $(cat /tmp/a360-good.json)"
else
  red "   FALLO: esperaba 201, obtuve $GOOD — $(cat /tmp/a360-good.json)"
fi

info "4) Crear cotización y aceptar con token"
COT=$(curl -sf -X POST "$BASE/api/quotes" \
  -H "Content-Type: application/json" \
  -d '{"product_id":'"$PID"',"product_name":"Test","client_name":"Cliente","client_email":"c@test.com","client_phone":"999","qty":1,"message":"smoke"}')
echo "   $COT"
QTOKEN=$(node -e 'const d=JSON.parse(process.argv[1]); console.log(d.token||"")' "$COT")
QID=$(node -e 'const d=JSON.parse(process.argv[1]); console.log(d.id||"")' "$COT")

if [ -z "$QTOKEN" ]; then
  red "   No se obtuvo token de cotización"
else
  ACC=$(curl -s -o /tmp/a360-acc.json -w "%{http_code}" -X POST "$BASE/api/quotes/accept" \
    -H "Content-Type: application/json" \
    -d "{\"token\":\"$QTOKEN\"}")
  if [ "$ACC" = "200" ]; then
    green "   OK aceptar con token válido — $(cat /tmp/a360-acc.json)"
  else
    red "   FALLO aceptar token válido: $ACC — $(cat /tmp/a360-acc.json)"
  fi

  BADT=$(curl -s -o /tmp/a360-badt.json -w "%{http_code}" -X POST "$BASE/api/quotes/accept" \
    -H "Content-Type: application/json" \
    -d '{"token":"TOKEN-FALSO-12345678"}')
  if [ "$BADT" = "404" ] || [ "$BADT" = "400" ]; then
    green "   OK rechazo de token falso — HTTP $BADT"
  else
    red "   FALLO: token falso debió fallar, obtuve $BADT — $(cat /tmp/a360-badt.json)"
  fi
fi

info "5) Settings (empresa) — GET público"
curl -sf "$BASE/api/settings" | head -c 200
echo

if [ -n "$TOKEN" ]; then
  info "6) Settings PUT (requiere A360_ADMIN_TOKEN)"
  PUT=$(curl -s -o /tmp/a360-set.json -w "%{http_code}" -X PUT "$BASE/api/settings" \
    -H "Content-Type: application/json" \
    -H "X-Admin-Token: $TOKEN" \
    -d '{"company":{"name":"Absolut 360","ruc":"20XXXXXXXXX","logo":"images/logo-absolut360.png"}}')
  if [ "$PUT" = "200" ]; then
    green "   OK HTTP $PUT — $(cat /tmp/a360-set.json)"
  else
    red "   FALLO PUT settings: $PUT — $(cat /tmp/a360-set.json)"
  fi
else
  info "6) Omitido PUT settings (exporta A360_ADMIN_TOKEN para probarlo)"
fi

echo
green "Smoke terminado."
