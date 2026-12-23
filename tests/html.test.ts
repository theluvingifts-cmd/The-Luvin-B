import { test } from 'node:test';
import assert from 'node:assert/strict';
import { escapeHtml, escapeHtmlDeep } from '../utils/html';

test('escapeHtml vô hiệu hoá thẻ và dấu nháy', () => {
    assert.equal(escapeHtml(`<img src=x onerror="a('b')">`), '&lt;img src=x onerror=&quot;a(&#39;b&#39;)&quot;&gt;');
    assert.equal(escapeHtml(undefined), '');
    assert.equal(escapeHtml('Nguyễn Thị Ánh & Bình'), 'Nguyễn Thị Ánh &amp; Bình');
});

test('escapeHtmlDeep escape chuỗi ở mọi tầng, giữ số, không sửa bản gốc', () => {
    const order = { customer: { name: '<b>A</b>' }, items: [{ quantity: '<i>1</i>', price: 5 }], note: null, x: undefined };
    const out = escapeHtmlDeep(order);
    assert.deepEqual(out, { customer: { name: '&lt;b&gt;A&lt;/b&gt;' }, items: [{ quantity: '&lt;i&gt;1&lt;/i&gt;', price: 5 }], note: null, x: undefined });
    assert.equal(order.customer.name, '<b>A</b>');
});
