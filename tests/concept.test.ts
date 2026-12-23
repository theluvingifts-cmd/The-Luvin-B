import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findConceptIndex, getOrderPreviewImage } from '../utils/concept';

const template = { imageUrl: 'goc.jpg', concepts: [{ id: 'a', imageUrl: 'a.jpg' }, { id: 'b', imageUrl: 'b.jpg' }, { id: 'c' }] } as any;
const cfg = (selectedConceptId?: string) => ({ selectedConceptId, previewImageUrl: 'anh-cu.jpg' }) as any;

test('chọn concept 2 thì ghi ảnh concept 2', () => assert.equal(getOrderPreviewImage(template, cfg('b')), 'b.jpg'));
test('chưa chọn, concept đã xoá, hoặc concept không có ảnh: dùng ảnh mẫu', () => {
    for (const id of [undefined, 'da-xoa', 'c']) assert.equal(getOrderPreviewImage(template, cfg(id)), 'goc.jpg');
});
test('mẫu không có concept', () => assert.equal(getOrderPreviewImage({ imageUrl: 'goc.jpg' } as any, cfg('b')), 'goc.jpg'));
test('concept cũ thiếu id không khớp nhầm', () => assert.equal(findConceptIndex({ concepts: [{}] } as any, cfg()), -1));
