import assert from 'node:assert/strict';
import { test } from 'node:test';
import { browse, categoryName, categoryOf } from '../src/lib/categories.ts';

const item = (path: string, id = '1-2') => ({ href: `https://www.example.com/en/${path}name--${id}?x=1` });

test('reads the category from a product link', () => {
  assert.deepEqual(categoryOf(item('men-clothing/pants/straight/').href), ['men', 'clothing', 'pants', 'straight']);
  assert.deepEqual(categoryOf(item('bedding/blankets/').href), ['home', 'bedding', 'blankets']);
  assert.deepEqual(categoryOf(item('swimwear/').href), ['swimwear']);
  for (const href of [item('').href, '', '/', 'http://']) assert.deepEqual(categoryOf(href), [], href);
});

test('names categories', () => {
  assert.deepEqual(['coats-jackets', 't-shirts-tanks', 'hats-caps-tuques', 'winter-boots', 'men', 'footwear'].map(categoryName),
    ['Coats & jackets', 'T-shirts & tanks', 'Hats, caps & tuques', 'Winter boots', 'Men', 'Shoes & sneakers']);
});

test('browses one category at a time', () => {
  const items = [item('men-clothing/pants/straight/'), item('men-clothing/pants/'), item('men-clothing/jeans/'), item('women-clothing/pants/'), item('')];
  const top = browse(items, '');
  assert.equal(top.found.length, 5);
  assert.deepEqual(top.inside.map(c => [c.name, c.count]), [['Men', 3], ['Women', 1]]);
  const clothing = browse(items, 'men/clothing');
  assert.deepEqual(clothing.inside, [{ path: 'men/clothing/jeans', name: 'Jeans', count: 1 }, { path: 'men/clothing/pants', name: 'Pants', count: 2 }]);
  assert.deepEqual(clothing.way.map(c => c.path), ['men', 'men/clothing']);
  assert.equal(browse(items, 'men/clothing/pants').found.length, 2);
  assert.deepEqual(browse(items, 'constructor').found, []);
});
