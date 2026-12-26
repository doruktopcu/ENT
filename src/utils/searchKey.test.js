import test from 'node:test';
import assert from 'node:assert/strict';
import { searchKey } from './searchKey.js';

test('searchKey matches Turkish and English capitals', () => {
  assert.ok(searchKey('İlkel kökler').includes(searchKey('ilkel')));
  assert.ok(searchKey('Ayrık logaritma').includes(searchKey('AYRIK')));
  assert.ok(searchKey('Riemann').includes(searchKey('RIEMANN')));
  assert.ok(searchKey('Çin Kalan Teoremi').includes(searchKey('ÇİN')));
});
