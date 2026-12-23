import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editingIndexAfterRemove, isEditingPath } from '../utils/cartEditing';

test('còn ở màn hình sửa', () => {
    assert.equal(isEditingPath('/builder/4'), true);
    assert.equal(isEditingPath('/collection/lego/wedding/t1', 't1'), true);
});

test('đã rời màn hình sửa', () => {
    assert.equal(isEditingPath('/'), false);
    assert.equal(isEditingPath('/cart', 't1'), false);
    assert.equal(isEditingPath('/collection/lego', 't1'), false);
    assert.equal(isEditingPath('/collection/lego/wedding/t2', 't1'), false);
    assert.equal(isEditingPath('/collection/lego/wedding/t2'), false);
});

test('xoá món khi đang sửa', () => {
    assert.equal(editingIndexAfterRemove(1, 1), null);
    assert.equal(editingIndexAfterRemove(2, 0), 1);
    assert.equal(editingIndexAfterRemove(0, 2), 0);
    assert.equal(editingIndexAfterRemove(null, 0), null);
});
