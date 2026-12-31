import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = join(__dirname, '../src');
const imports = (layer) =>
  readdirSync(join(src, layer)).flatMap((f) => [...readFileSync(join(src, layer, f), 'utf8').matchAll(/from '([^']+)'/g)].map((m) => [`${layer}/${f}`, m[1]]));

// Dependencies point one way: app -> state -> services/data -> domain.
test.each([
  ['domain', /^(react|expo|@react-native)|\/(app|state|ui|services|data|config)\//],
  ['data', /\/(app|state|ui|services)\//],
  ['services', /\/(app|state|ui)\//],
  ['config', /^\.\./],
  ['state', /\/(app|ui)\//],
  ['ui', /\/app\//],
])('%s does not import from outer layers', (layer, forbidden) => {
  expect(imports(layer).filter(([, from]) => forbidden.test(from))).toEqual([]);
});

test('store listings fit the store limits', () => {
  const listings = require('../store/listings.json');
  for (const langs of Object.values(listings))
    for (const l of Object.values(langs)) {
      expect(l.name.length).toBeLessThanOrEqual(30);
      expect(l.short.length).toBeLessThanOrEqual(80);
      expect(l.keywords.length).toBeLessThanOrEqual(100);
      expect(l.full.length).toBeLessThanOrEqual(4000);
    }
});
