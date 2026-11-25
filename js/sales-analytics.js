(function (root) {
  const BUSINESS_TIME_ZONE = 'America/Lima';
  const PAID_STATES = new Set(['pagado', 'paid', 'completado', 'completed']);
  const CANCELLED_STATES = new Set(['cancelado', 'cancelled', 'anulado', 'void']);

  function valueOf(order, primary, fallback) {
    const value = order && order[primary] != null ? order[primary] : order && order[fallback];
    return String(value || '').trim().toLowerCase();
  }

  function isPaidOrder(order) {
    const payment = valueOf(order, 'paymentStatus', 'payment_status');
    const status = valueOf(order, 'status', 'status');
    if (CANCELLED_STATES.has(payment) || CANCELLED_STATES.has(status)) return false;
    return PAID_STATES.has(payment || status);
  }

  function isCancelledOrder(order) {
    return CANCELLED_STATES.has(valueOf(order, 'paymentStatus', 'payment_status')) ||
      CANCELLED_STATES.has(valueOf(order, 'status', 'status'));
  }

  function businessDate(value) {
    if (!value) return '';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: BUSINESS_TIME_ZONE,
      year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(date);
    const fields = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${fields.year}-${fields.month}-${fields.day}`;
  }

  function orderDate(order) {
    return businessDate(order.date || order.created_at || order.createdAt);
  }

  function normalizedItems(order) {
    let items = order.items || [];
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch (_) { items = []; }
    }
    return Array.isArray(items) ? items : [];
  }

  function buildSalesReport(orders, products, range = {}) {
    const from = range.from || '';
    const to = range.to || '';
    const channelFilter = String(range.channel || 'all').toLowerCase();
    const catalog = Array.isArray(products) ? products : [];
    const allOrders = Array.isArray(orders) ? orders : [];
    const inRange = allOrders.filter(order => {
      const date = orderDate(order);
      const channel = String(order.channel || order.sales_channel || 'web').toLowerCase();
      return date && (!from || date >= from) && (!to || date <= to) &&
        !isCancelledOrder(order) && (channelFilter === 'all' || channel === channelFilter);
    });
    const paid = inRange.filter(isPaidOrder);
    const pendingOrders = inRange.length - paid.length;
    const daily = new Map();
    const productSales = new Map();
    const channels = new Map();

    if (/^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to)) {
      const start = new Date(`${from}T12:00:00Z`);
      const end = new Date(`${to}T12:00:00Z`);
      const dayCount = Math.floor((end - start) / 86400000);
      if (dayCount >= 0 && dayCount <= 365) {
        for (let offset = 0; offset <= dayCount; offset += 1) {
          const day = new Date(start);
          day.setUTCDate(day.getUTCDate() + offset);
          const key = day.toISOString().slice(0, 10);
          daily.set(key, { date: key, orders: 0, revenue: 0 });
        }
      }
    }

    for (const order of paid) {
      const date = orderDate(order);
      const dailyRow = daily.get(date) || { date, orders: 0, revenue: 0 };
      dailyRow.orders += 1;
      dailyRow.revenue += Number(order.total) || 0;
      daily.set(date, dailyRow);

      const ch = String(order.channel || order.sales_channel || 'web').toLowerCase() || 'web';
      const chRow = channels.get(ch) || { channel: ch, orders: 0, revenue: 0 };
      chRow.orders += 1;
      chRow.revenue += Number(order.total) || 0;
      channels.set(ch, chRow);

      for (const item of normalizedItems(order)) {
        const id = item.id ?? item.productId ?? item.product_id ?? item.serviceId ?? item.service_id ?? item.name ?? 'unknown';
        const key = String(id);
        const product = catalog.find(entry => String(entry.id) === key);
        const row = productSales.get(key) || {
          id,
          name: item.name || item.productName || (product && product.name) || `Ítem ${key}`,
          units: 0,
          revenue: 0
        };
        const qty = Math.max(0, Number(item.qty ?? item.quantity) || 0);
        row.units += qty;
        row.revenue += qty * (Number(item.price ?? item.unitPrice ?? item.unit_price) || 0);
        productSales.set(key, row);
      }
    }

    for (const product of catalog) {
      const key = String(product.id);
      if (!productSales.has(key)) {
        productSales.set(key, { id: product.id, name: product.name || `Ítem ${key}`, units: 0, revenue: 0 });
      }
    }

    const bestSellers = [...productSales.values()]
      .filter(item => item.units > 0)
      .sort((a, b) => b.units - a.units || b.revenue - a.revenue || a.name.localeCompare(b.name, 'es'))
      .slice(0, 5);
    const slowestSellers = [...productSales.values()]
      .sort((a, b) => a.units - b.units || a.revenue - b.revenue || a.name.localeCompare(b.name, 'es'))
      .slice(0, 5);

    return {
      revenue: paid.reduce((sum, order) => sum + (Number(order.total) || 0), 0),
      paidOrders: paid.length,
      pendingOrders,
      dailySales: [...daily.values()].sort((a, b) => b.date.localeCompare(a.date)),
      bestSellers,
      slowestSellers,
      channelSales: [...channels.values()].sort((a, b) => b.revenue - a.revenue || b.orders - a.orders),
      channelDataAvailable: true
    };
  }

  function escapeText(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[char]);
  }

  function formatSoles(value) {
    return new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value) || 0);
  }

  function renderSalesAnalytics() {
    if (typeof document === 'undefined') return;
    const startInput = document.getElementById('salesDateFrom');
    const endInput = document.getElementById('salesDateTo');
    if (!startInput || !endInput) return;
    const channelSelect = document.getElementById('salesChannelFilter');
    const report = buildSalesReport(
      typeof orders === 'undefined' ? [] : orders,
      typeof products === 'undefined' ? [] : products,
      {
        from: startInput.value,
        to: endInput.value,
        channel: (channelSelect && channelSelect.value) || 'all'
      }
    );
    const setHTML = (id, html) => {
      const element = document.getElementById(id);
      if (element) element.innerHTML = html;
    };
    const todayKey = businessDate(new Date());
    const todayRow = (report.dailySales || []).find(row => row.date === todayKey) || { orders: 0, revenue: 0 };
    setHTML('salesKpis', `
      <article class="sales-kpi"><span>Hoy (cobrado)</span><strong>${formatSoles(todayRow.revenue)}</strong><small>${todayRow.orders} pedido(s)</small></article>
      <article class="sales-kpi"><span>Ventas cobradas (periodo)</span><strong>${report.paidOrders}</strong></article>
      <article class="sales-kpi"><span>Ingresos cobrados</span><strong>${formatSoles(report.revenue)}</strong></article>
      <article class="sales-kpi"><span>Pedidos pendientes</span><strong>${report.pendingOrders}</strong></article>`);

    setHTML('salesDailyRows', report.dailySales.length ? report.dailySales.map(row => `
      <tr><td>${escapeText(row.date)}</td><td>${row.orders}</td><td>${formatSoles(row.revenue)}</td></tr>`).join('') :
      '<tr><td colspan="3" class="sales-empty">No hay ventas cobradas en este periodo.</td></tr>');

    const renderRanking = (items, emptyText) => items.length ? items.map((item, index) => `
      <li><span class="sales-rank">${index + 1}</span><span class="sales-product-name">${escapeText(item.name)}</span><span class="sales-product-units">${item.units} un.</span></li>`).join('') :
      `<li class="sales-empty">${emptyText}</li>`;
    setHTML('salesTopProducts', renderRanking(report.bestSellers, 'Aún no hay productos vendidos en el periodo.'));
    setHTML('salesSlowProducts', renderRanking(report.slowestSellers, 'Sin productos en el catálogo.'));

    const channelLabels = {
      web: 'Web / tienda online',
      whatsapp: 'WhatsApp',
      admin: 'Registro manual (admin)',
      tienda: 'Tienda física',
      feria: 'Feria / evento',
      otro: 'Otro'
    };
    setHTML('salesChannelRows', report.channelSales.length ? report.channelSales.map(row => `
      <tr>
        <td>${escapeText(channelLabels[row.channel] || row.channel)}</td>
        <td>${row.orders}</td>
        <td>${formatSoles(row.revenue)}</td>
      </tr>`).join('') :
      '<tr><td colspan="3" class="sales-empty">Sin ventas cobradas por canal en este periodo.</td></tr>');

    const channelNote = document.getElementById('salesChannelNote');
    if (channelNote) {
      channelNote.textContent = 'Pedidos de la web se marcan como canal «web». Puedes filtrar por canal y ver ventas del día en la tabla diaria.';
    }
  }

  function mapDbOrder(order) {
    let items = order.items || [];
    if (typeof items === 'string') {
      try { items = JSON.parse(items); } catch (_) { items = []; }
    }
    return {
      ...order,
      date: order.date || order.created_at || order.createdAt,
      paymentStatus: order.paymentStatus || order.payment_status,
      userName: order.userName || order.client_name,
      userEmail: order.userEmail || order.client_email,
      items: Array.isArray(items) ? items : []
    };
  }

  async function refreshSalesAnalytics() {
    try {
      if (typeof isAdmin === 'function' && !isAdmin()) {
        renderSalesAnalytics();
        return;
      }
      if (typeof DbApi !== 'undefined' && await DbApi.ready()) {
        const rows = await DbApi.listOrders();
        if (Array.isArray(rows) && typeof orders !== 'undefined') {
          orders = rows.map(mapDbOrder);
          try { renderAdminDashboard(); } catch (_) {}
          try { renderActivityFeed(); } catch (_) {}
        }
      }
    } catch (error) {
      console.warn('[Absolut360] No se pudieron cargar ventas desde SQLite; usando datos locales.', error);
    }
    renderSalesAnalytics();
  }


  function csvEscape(value) {
    const text = String(value == null ? '' : value);
    if (/[",\n\r]/.test(text)) return '"' + text.replace(/"/g, '""') + '"';
    return text;
  }

  function downloadBlob(filename, content, mime) {
    const blob = new Blob([content], { type: mime || 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function currentFilterRange(forceToday) {
    const channelSelect = document.getElementById('salesChannelFilter');
    const channel = (channelSelect && channelSelect.value) || 'all';
    if (forceToday) {
      const today = businessDate(new Date());
      return { from: today, to: today, channel };
    }
    const startInput = document.getElementById('salesDateFrom');
    const endInput = document.getElementById('salesDateTo');
    const today = businessDate(new Date());
    return {
      from: (startInput && startInput.value) || today,
      to: (endInput && endInput.value) || today,
      channel
    };
  }

  function getReport(forceToday) {
    const range = currentFilterRange(forceToday);
    return {
      range,
      report: buildSalesReport(
        typeof orders === 'undefined' ? [] : orders,
        typeof products === 'undefined' ? [] : products,
        range
      )
    };
  }

  function channelLabel(ch) {
    const labels = {
      web: 'Web / tienda online',
      whatsapp: 'WhatsApp',
      admin: 'Registro manual (admin)',
      tienda: 'Tienda física',
      feria: 'Feria / evento',
      otro: 'Otro'
    };
    return labels[ch] || ch || 'web';
  }

  /** CSV multi-sección: resumen, diario, canales, top productos, pedidos del periodo */
  function exportDailyReportCSV(forceToday) {
    const { range, report } = getReport(!!forceToday);
    const lines = [];
    lines.push('Absolut 360 — Reporte de ventas');
    lines.push('Generado,' + csvEscape(new Date().toISOString()));
    lines.push('Desde,' + csvEscape(range.from));
    lines.push('Hasta,' + csvEscape(range.to));
    lines.push('Canal filtro,' + csvEscape(range.channel));
    lines.push('');
    lines.push('RESUMEN');
    lines.push('Ingresos cobrados,' + csvEscape(report.revenue));
    lines.push('Pedidos cobrados,' + csvEscape(report.paidOrders));
    lines.push('Pedidos pendientes,' + csvEscape(report.pendingOrders));
    lines.push('');
    lines.push('VENTAS POR DIA');
    lines.push('Fecha,Pedidos,Ingresos');
    (report.dailySales || []).forEach(row => {
      lines.push([row.date, row.orders, row.revenue].map(csvEscape).join(','));
    });
    lines.push('');
    lines.push('VENTAS POR CANAL');
    lines.push('Canal,Pedidos,Ingresos');
    (report.channelSales || []).forEach(row => {
      lines.push([channelLabel(row.channel), row.orders, row.revenue].map(csvEscape).join(','));
    });
    lines.push('');
    lines.push('MAS VENDIDOS');
    lines.push('Puesto,Producto,Unidades,Ingresos');
    (report.bestSellers || []).forEach((item, i) => {
      lines.push([i + 1, item.name, item.units, item.revenue].map(csvEscape).join(','));
    });
    lines.push('');
    lines.push('MENOS VENDIDOS');
    lines.push('Puesto,Producto,Unidades,Ingresos');
    (report.slowestSellers || []).forEach((item, i) => {
      lines.push([i + 1, item.name, item.units, item.revenue].map(csvEscape).join(','));
    });
    lines.push('');
    lines.push('DETALLE DE PEDIDOS (periodo)');
    lines.push('ID,Fecha,Canal,Cliente,Total,Pago,Estado');
    const allOrders = Array.isArray(typeof orders !== 'undefined' ? orders : []) ? orders : [];
    allOrders.forEach(order => {
      const date = orderDate(order);
      if (!date) return;
      if (range.from && date < range.from) return;
      if (range.to && date > range.to) return;
      if (isCancelledOrder(order)) return;
      const ch = String(order.channel || order.sales_channel || 'web').toLowerCase();
      if (range.channel !== 'all' && ch !== range.channel) return;
      lines.push([
        order.id,
        date,
        channelLabel(ch),
        order.userName || order.client_name || '',
        Number(order.total) || 0,
        order.paymentStatus || order.payment_status || '',
        order.status || ''
      ].map(csvEscape).join(','));
    });

    const suffix = forceToday ? 'hoy' : (range.from + '_' + range.to);
    const name = 'absolut360-reporte-' + suffix + '.csv';
    // BOM for Excel UTF-8
    downloadBlob(name, '\ufeff' + lines.join('\r\n'), 'text/csv;charset=utf-8');
    if (typeof showToast === 'function') showToast('Reporte CSV descargado', 'success');
    return name;
  }

  function exportDailyReportPrintable(forceToday) {
    const { range, report } = getReport(!!forceToday);
    const rowsDaily = (report.dailySales || []).map(r =>
      '<tr><td>' + escapeText(r.date) + '</td><td>' + r.orders + '</td><td>' + formatSoles(r.revenue) + '</td></tr>'
    ).join('') || '<tr><td colspan="3">Sin datos</td></tr>';
    const rowsCh = (report.channelSales || []).map(r =>
      '<tr><td>' + escapeText(channelLabel(r.channel)) + '</td><td>' + r.orders + '</td><td>' + formatSoles(r.revenue) + '</td></tr>'
    ).join('') || '<tr><td colspan="3">Sin datos</td></tr>';
    const top = (report.bestSellers || []).map((item, i) =>
      '<li>' + (i + 1) + '. ' + escapeText(item.name) + ' — ' + item.units + ' un. · ' + formatSoles(item.revenue) + '</li>'
    ).join('') || '<li>Sin ventas</li>';
    const slow = (report.slowestSellers || []).map((item, i) =>
      '<li>' + (i + 1) + '. ' + escapeText(item.name) + ' — ' + item.units + ' un.</li>'
    ).join('') || '<li>Sin datos</li>';

    const html = '<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Reporte Absolut 360</title>' +
      '<style>body{font-family:system-ui,sans-serif;padding:24px;color:#1e1b2e}h1{font-size:20px}h2{font-size:15px;margin-top:24px}' +
      'table{border-collapse:collapse;width:100%;margin:8px 0 16px}th,td{border:1px solid #ddd;padding:8px;text-align:left;font-size:13px}' +
      'th{background:#f4f2f8}.meta{color:#666;font-size:13px}@media print{.no-print{display:none}}</style></head><body>' +
      '<p class="no-print"><button onclick="window.print()">Imprimir / Guardar PDF</button></p>' +
      '<h1>Absolut 360 — Reporte de ventas</h1>' +
      '<p class="meta">Periodo: ' + escapeText(range.from) + ' → ' + escapeText(range.to) +
      ' · Canal: ' + escapeText(range.channel) + ' · Generado: ' + escapeText(new Date().toLocaleString('es-PE')) + '</p>' +
      '<h2>Resumen</h2><ul>' +
      '<li>Ingresos cobrados: <strong>' + formatSoles(report.revenue) + '</strong></li>' +
      '<li>Pedidos cobrados: <strong>' + report.paidOrders + '</strong></li>' +
      '<li>Pedidos pendientes: <strong>' + report.pendingOrders + '</strong></li></ul>' +
      '<h2>Ventas por día</h2><table><thead><tr><th>Fecha</th><th>Pedidos</th><th>Ingresos</th></tr></thead><tbody>' +
      rowsDaily + '</tbody></table>' +
      '<h2>Ventas por canal</h2><table><thead><tr><th>Canal</th><th>Pedidos</th><th>Ingresos</th></tr></thead><tbody>' +
      rowsCh + '</tbody></table>' +
      '<h2>Más vendidos</h2><ol>' + top + '</ol>' +
      '<h2>Menos vendidos</h2><ol>' + slow + '</ol>' +
      '</body></html>';

    const w = window.open('', '_blank');
    if (!w) {
      if (typeof showToast === 'function') showToast('Permite ventanas emergentes para imprimir', 'error');
      return;
    }
    w.document.write(html);
    w.document.close();
  }

  function exportTodayReportCSV() {
    return exportDailyReportCSV(true);
  }

  const api = { buildSalesReport, isPaidOrder, renderSalesAnalytics, refreshSalesAnalytics, exportDailyReportCSV, exportTodayReportCSV, exportDailyReportPrintable };
  root.A360SalesAnalytics = api;
  root.exportDailyReportCSV = function (forceToday) { return exportDailyReportCSV(!!forceToday); };
  root.exportTodayReportCSV = exportTodayReportCSV;
  root.exportDailyReportPrintable = function (forceToday) { return exportDailyReportPrintable(!!forceToday); };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', () => {
      const from = document.getElementById('salesDateFrom');
      const to = document.getElementById('salesDateTo');
      if (!from || !to) return;
      const today = businessDate(new Date());
      const start = new Date(`${today}T12:00:00Z`);
      start.setUTCDate(start.getUTCDate() - 6);
      const startDate = businessDate(start);
      from.value = startDate;
      to.value = today;
      document.getElementById('salesApplyFilter')?.addEventListener('click', renderSalesAnalytics);
      document.getElementById('salesDateFrom')?.addEventListener('change', renderSalesAnalytics);
      document.getElementById('salesDateTo')?.addEventListener('change', renderSalesAnalytics);
      document.getElementById('salesChannelFilter')?.addEventListener('change', renderSalesAnalytics);
      document.getElementById('salesExportCsv')?.addEventListener('click', function () { exportDailyReportCSV(false); });
      document.getElementById('salesExportToday')?.addEventListener('click', function () { exportTodayReportCSV(); });
      document.getElementById('salesExportPrint')?.addEventListener('click', function () { exportDailyReportPrintable(false); });
      setTimeout(refreshSalesAnalytics, 500);
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
