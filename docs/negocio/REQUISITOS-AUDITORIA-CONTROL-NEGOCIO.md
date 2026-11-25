# Absolut 360 — Auditoría y requisitos para controlar el negocio

## 1. Resumen ejecutivo

La carpeta contiene una tienda y panel administrativo útiles para una **demo**, con catálogo, carrito, cotizaciones, pedidos de prueba e inventario básico. No constituye todavía una plataforma centralizada de operación: el backend SQLite convive con `localStorage`, faltan servicios y canales de venta como datos de primera clase, y los indicadores no analizan ventas por día ni productos más/menos vendidos.

**Conclusión:** no usar el sistema actual para operar ventas reales ni publicar el API como está. Primero se debe unificar la fuente de datos y cerrar los accesos del servidor; después completar las funciones operativas y los reportes.

## 2. Qué hay hoy (revisión de archivos y base de datos)

La base revisada es `data/absolut360.db`: 5 tablas (`products`, `users`, `orders`, `quotes`, `claims`), 12 productos, 2 usuarios demo y 1 fila de prueba en cada una de `orders`, `quotes` y `claims`.

| Necesidad del negocio | Cobertura observada | Evidencia y límite |
|---|---|---|
| Administrar productos | Parcial | Hay catálogo y panel con operaciones de productos e inventario (`admin.html`, `app.js`). La sincronización SQLite carga productos al abrir, pero los cambios del panel se guardan en `localStorage`; `pushProduct` existe, pero no se invoca desde el panel (`js/db-sync.js`). |
| Administrar servicios | No | No existe entidad, tabla ni flujo para servicios. El modelo y catálogo son de productos. |
| Recibir y formalizar cotizaciones | Parcial | Se captura una solicitud y se puede formalizar/compartir enlace (`js/quotes-email.js`, `admin.js`). SQLite guarda la solicitud inicial; la formalización y el estado posterior trabajan con datos locales. El esquema solo representa un producto por cotización. |
| Registrar ventas/pedidos | Parcial, modo demo | El checkout crea pedidos y los envía a SQLite (`js/cart-checkout.js`, `/api/orders`). El pago es simulado. El panel ahora consulta `/api/orders` cuando SQLite está disponible, pero escritura y estados de pedidos siguen sin ser un flujo centralizado seguro. |
| Saber cuánto se vende por día | Parcial (añadido en esta entrega) | El panel muestra ventas cobradas por día con filtro de fechas, pedidos pendientes e ingresos cobrados (`js/sales-analytics.js`). El resumen antiguo ahora excluye ventas no confirmadas; no se separa aún por canal y usa la zona horaria de Lima. |
| Saber qué se vende más/menos | Parcial (añadido en esta entrega) | El dashboard ordena por unidades los 5 más vendidos y muestra los 5 con menor rotación (incluidos los de cero ventas) en el periodo. Depende de que los pedidos tengan líneas con producto y cantidad; aún no incluye servicios. |
| Centralizar canales | No | No hay campo ni catálogo de canal/origen en pedidos o cotizaciones. No hay integraciones de otros canales; la atribución de una venta sería imposible. |
| Llevar gastos/finanzas | Demo local | Finanzas y comprobantes guardan en `localStorage` (`admin.js`); no se sincronizan con SQLite ni entre usuarios/dispositivos. |
| Acceso seguro al negocio | No apto para producción | Las rutas de lectura/escritura de productos, usuarios, pedidos y cotizaciones no exigen sesión/rol del lado del servidor (`server/server.js`). CORS permite cualquier origen y la contraseña demo se almacena en texto plano en SQLite. |

### Problema de arquitectura que bloquea la centralización

Aunque existe API SQLite, la interfaz no la usa como fuente única. `js/db-sync.js` trae productos y reclamaciones, pero no carga pedidos ni cotizaciones desde la base para el panel; además, ventas/cotizaciones se envían en una sola dirección. Por tanto, dos operadores o dispositivos pueden ver información diferente. Los cambios locales de inventario/productos no se consolidan de forma fiable en SQLite.

## 3. Requisitos funcionales propuestos

### P0 — Datos únicos y control de acceso

1. **Fuente única de datos:** toda venta, cotización, cambio de catálogo y movimiento operativo debe guardarse en el servidor; las pantallas deben consultar esa misma fuente. No depender de `localStorage` para datos de negocio compartidos.
2. **Usuarios y permisos:** iniciar sesión en el servidor; separar como mínimo administrador y vendedor; proteger cada operación y registrar quién la realizó. Las claves se almacenarán con hash seguro, nunca en texto plano.
3. **Canales de venta:** cada cotización y pedido debe requerir un canal configurable (por ejemplo: web, WhatsApp, tienda física, redes sociales, marketplace u otro) y, cuando aplique, la referencia externa del canal.
4. **Catálogo unificado:** permitir administrar productos y servicios con estado activo/inactivo, nombre, código/SKU, precio o modalidad de cotización, imágenes/descripcion y reglas de disponibilidad.
5. **Integridad y respaldo:** validar datos en el servidor, evitar duplicar operaciones al reintentar, conservar historial de cambios y generar copias de seguridad restaurables.

### P1 — Cotizaciones, ventas e inventario

6. **Cotizaciones completas:** permitir varios productos y/o servicios, cantidades, descuentos, vigencia, notas, cliente y canal. Estados mínimos: nueva, en preparación, enviada, aceptada, rechazada, vencida y convertida en pedido.
7. **Conversión sin duplicados:** aceptar una cotización debe crear un pedido relacionado una sola vez y conservar el historial de la cotización.
8. **Pedidos:** guardar líneas de pedido con referencia al producto/servicio, cantidad, precio acordado, descuento, total, canal, fechas, vendedor, estado del pedido y estado del pago. Diferenciar pedido de pago confirmado.
9. **Inventario:** descontar existencias solo con una regla definida (por ejemplo, al confirmar pedido o pago), controlar concurrencia y registrar entradas, salidas, ajustes y motivo. Alertar stock bajo.
10. **Servicios:** permitir servicios sin stock, con duración/fecha de prestación, responsable y estado de ejecución; los servicios cotizados deben aparecer en la venta y los reportes.

### P1 — Tablero y reportes

11. **Ventas diarias:** mostrar monto vendido, número de pedidos y unidades por día, con filtros de fecha, estado de pago y canal. Mostrar por separado cobrado, pendiente y cancelado.
12. **Productos/servicios más vendidos:** ordenar por unidades y por importe dentro del periodo seleccionado.
13. **Productos/servicios menos vendidos:** mostrar los de menor rotación y los que no tuvieron ventas en el periodo, sin confundirlos con artículos nuevos o sin disponibilidad.
14. **Desglose de canales:** comparar ventas, cotizaciones y conversión por canal para saber qué fuente produce resultados.
15. **Exportación:** permitir exportar reportes filtrados a CSV/Excel para conciliación y revisión.
16. **Moneda y zona horaria:** registrar moneda explícitamente (PEN como opción inicial a confirmar) y agrupar días en la zona horaria del negocio; no mezclar símbolos `$` y `S/` ni convertir montos sin tipo de cambio registrado.

### P2 — Automatización

17. Conectar canales externos mediante integración/API cuando se confirme cuáles usa realmente Absolut 360; hasta entonces, permitir registrar ventas manuales atribuidas a un canal.
18. Enviar cotizaciones y confirmaciones por correo/WhatsApp con registro de entrega/resultado y enlace trazable.
19. Incorporar pagos reales solo mediante una pasarela habilitada y conciliación de su estado; el checkout demo no debe marcar cobros reales.

## 4. Criterios de aceptación del MVP

- Una cotización creada por un canal aparece en el panel desde otro dispositivo autorizado, con sus líneas, cliente, estado y fecha.
- Un vendedor registra una venta de productos/servicios indicando canal; el pedido y sus montos quedan en la base común.
- Reintentar una solicitud no genera dos pedidos ni dos movimientos de inventario.
- El dashboard permite elegir un periodo e informa ventas por día, canal y estado de pago.
- Los rankings por unidades e importe reflejan las líneas de venta del periodo, no el número de productos del catálogo.
- La aceptación de una cotización crea como máximo un pedido relacionado.
- Las modificaciones de productos, servicios y existencias aparecen para todos los usuarios autorizados y tienen historial.
- Un usuario no autenticado no puede leer ni modificar clientes, productos administrativos, cotizaciones ni ventas.
- Los importes muestran la moneda correcta y los totales se pueden reconciliar con los pedidos incluidos en el reporte.
- Existe una copia de seguridad y una prueba documentada de restauración.

## 5. Prioridad recomendada de ejecución

1. **Cerrar el riesgo de seguridad y definir el modelo de datos** (roles, canales, servicios, pedidos con líneas y cotizaciones con líneas).
2. **Hacer que SQLite/API sea la única fuente** para el panel, catálogo, cotizaciones, ventas e inventario; quitar escrituras operativas solo locales.
3. **Completar los flujos** de cotización → venta, registro manual por canal, servicios y estados de pago/entrega.
4. **Construir reportes** diarios, ranking de rotación y comparación de canales; validar cifras con datos de prueba conocidos.
5. **Integrar canales/pagos reales** después de confirmar las plataformas utilizadas y las reglas contables/operativas.

## 6. Decisiones pendientes del negocio

Antes de implementar producción, confirmar: canales actuales y cuáles se integrarán; lista de servicios y cómo se cotizan; responsables/roles; moneda e impuestos; cuándo se reserva/descuenta inventario; qué significa “venta” para el reporte (pedido creado, pagado o entregado); periodos de reporte; y proveedor de pagos/correo. Las sugerencias de canales y moneda de este documento son propuestas, no datos confirmados.

## 7. Alcance de esta revisión

La revisión se basó en el código y la base de datos presentes en la carpeta, especialmente `README.md`, `PLAN-MEJORADO.md`, `server/server.js`, `server/db-init.js`, `js/db-api.js`, `js/db-sync.js`, `js/state.js`, `js/cart-checkout.js`, `js/quotes-email.js`, `admin.html`, `admin.js` y `app.js`. Después de la revisión se añadió al panel el reporte por rango de fechas, las ventas cobradas por día y los rankings de unidades vendidas; si SQLite está disponible, lee pedidos de `/api/orders`, y si no, usa los datos locales. La lógica quedó cubierta con pruebas automatizadas, pero no se ha hecho una prueba de extremo a extremo en navegador ni se han probado pagos/canales reales. La aplicación aún no es segura para producción: siguen pendientes la autenticación de API, la centralización completa y el modelado de canales/servicios.
