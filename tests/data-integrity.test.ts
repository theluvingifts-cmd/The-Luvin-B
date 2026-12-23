import assert from 'node:assert/strict';
import { test } from 'node:test';
import { safeClone, safeJsonStringify, cleanForFirestore, escapeHtml } from '../utils/helpers';

const shared = { id: 'shirt-1', name: 'Áo trắng', selectedColor: { hex: '#ffffff', name: 'Trắng' } };
const makeDesign = () => ({ characters: [{ shirt: shared }, { shirt: shared }], colors: [shared.selectedColor, shared.selectedColor] });
for (const [name, run] of [['safeClone', safeClone], ['safeJsonStringify', value => JSON.parse(safeJsonStringify(value))], ['cleanForFirestore', cleanForFirestore]] as const) {
    test(name + ' preserves shared part and color in every character', () => {
        const design = makeDesign();
        const result = run(design);
        assert.deepEqual(result, design);
        assert.notEqual(result.characters[0].shirt, result.characters[1].shirt);
    });
    test(name + ' tolerates actual ancestor cycle', () => {
        const cycle: any = { name: 'root' };
        cycle.self = cycle;
        const result = run(cycle);
        assert.equal(result.name, 'root');
        assert.ok(result.self === '[Circular]' || result.self === undefined);
    });
}
test('print values are escaped, preserving Vietnamese text', () => {
    assert.equal(escapeHtml('<img src=x onerror=alert(1)> & "áo"'), '&lt;img src=x onerror=alert(1)&gt; &amp; &quot;áo&quot;');
    assert.equal(escapeHtml(undefined), '');
    assert.equal(escapeHtml(3), '3');
});

import { renderOrderPrintHtml } from '../utils/orderPrint';
import type { Order } from '../types';
test('actual generated delivery slip escapes all customer fields and prints correct quantity', () => {
    const attack = '<img src=x onerror="alert(42)">';
    const order = {
        id: attack, customer: { name: attack, phone: attack, address: attack },
        payment: { method: 'deposit' }, delivery: { notes: attack },
        createdAt: 1700000000000, trackingCode: attack, totalPrice: 300000, amountPaid: 210000,
        items: [{ frameId: attack, quantity: 3, characters: [{ hair: { name: attack }, shirt: { name: attack } }] }]
    } as unknown as Order;
    const html = renderOrderPrintHtml(order);
    assert.ok(!html.includes(attack));
    assert.ok(html.includes(escapeHtml(attack)));
    assert.match(html, /<td style="text-align: center">3<\/td>/);
    assert.match(html, /PHIẾU GIAO HÀNG/);
});
