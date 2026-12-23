import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isTypingTarget } from '../utils/keyboard';

const el = (tagName: string, extra = {}) => ({ tagName, ...extra }) as any;

test('ô chữ: bỏ qua phím tắt của khung', () => {
    for (const t of [el('INPUT', { type: 'text' }), el('INPUT', { type: 'search' }), el('TEXTAREA'), el('SELECT'), el('DIV', { isContentEditable: true })]) {
        assert.equal(isTypingTarget(t), true);
    }
});

test('khung, nút, thanh trượt: phím tắt vẫn chạy', () => {
    for (const t of [null, el('BODY'), el('BUTTON'), el('INPUT', { type: 'range' }), el('INPUT', { type: 'color' })]) {
        assert.equal(isTypingTarget(t), false);
    }
});
