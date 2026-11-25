const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSalesReport } = require('../js/sales-analytics.js');

test('counts only paid orders as sales and reports pending separately', () => {
  const orders = [
    { id: 'paid', date: '2026-11-10T15:00:00.000Z', status: 'pagado', paymentStatus: 'pagado', total: 30, items: '[{"id":1,"price":10,"qty":3}]' },
    { id: 'pending', date: '2026-11-10T16:00:00.000Z', status: 'pendiente', paymentStatus: 'pendiente', total: 20, items: [{ id: 2, name: 'Taza', price: 10, qty: 2 }] },
    { id: 'cancelled', date: '2026-11-10T17:00:00.000Z', status: 'cancelado', paymentStatus: 'cancelado', total: 50, items: [{ id: 2, name: 'Taza', price: 10, qty: 5 }] }
  ];
  const report = buildSalesReport(orders, [{ id: 1, name: 'Tarjeta NFC' }, { id: 2, name: 'Taza' }], {
    from: '2026-11-10', to: '2026-11-10'
  });

  assert.equal(report.revenue, 30);
  assert.equal(report.paidOrders, 1);
  assert.equal(report.pendingOrders, 1);
  assert.equal(report.bestSellers[0].name, 'Tarjeta NFC');
  assert.equal(report.bestSellers[0].units, 3);
  assert.equal(report.slowestSellers.find(item => item.id === 2).units, 0);
});

test('filters orders outside the selected local-date bounds', () => {
  const orders = [
    { id: 'inside', date: '2026-11-10T04:30:00.000Z', status: 'pagado', total: 12, items: [] },
    { id: 'outside', date: '2026-11-11T04:30:00.000Z', status: 'pagado', total: 99, items: [] }
  ];
  const report = buildSalesReport(orders, [], { from: '2026-11-09', to: '2026-11-09' });

  assert.equal(report.revenue, 12);
  assert.equal(report.dailySales[0].revenue, 12);
});

test('filters sales by channel and returns channel totals', () => {
  const orders = [
    { id: 'web', date: '2026-11-10T15:00:00.000Z', status: 'pagado', total: 30, channel: 'web', items: [] },
    { id: 'wa', date: '2026-11-10T16:00:00.000Z', status: 'pagado', total: 50, channel: 'whatsapp', items: [] },
    { id: 'store', date: '2026-11-10T17:00:00.000Z', status: 'pendiente', total: 12, channel: 'physical', items: [] }
  ];
  const report = buildSalesReport(orders, [], {
    from: '2026-11-10', to: '2026-11-10', channel: 'whatsapp'
  });

  assert.equal(report.revenue, 50);
  assert.equal(report.paidOrders, 1);
  assert.deepEqual(report.channelBreakdown, [{ channel: 'whatsapp', orders: 1, revenue: 50 }]);
});

