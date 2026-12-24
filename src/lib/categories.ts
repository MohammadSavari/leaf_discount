// Product links contain the store's own categories, such as
// /en/men-clothing/pants/straight/name--1-2. No other data is needed to browse by them.

const HOME = new Set([
  'bathroom', 'bedding', 'decor', 'furniture', 'furniture-new', 'furniture-rugs', 'home-decor', 'kitchen-dining', 'lighting', 'rugs',
]);

// ['men', 'clothing', 'pants', 'straight'], or [] if the link has no category.
export function categoryOf(href: string): string[] {
  let parts: string[];
  try {
    parts = new URL(href, 'https://store.invalid').pathname.split('/').filter(Boolean);
  } catch {
    return [];
  }
  const [top, ...rest] = parts.slice(1, -1); // without the language and the product itself
  if (!top) return [];
  const person = /^(men|women)-(.+)$/.exec(top);
  if (person) return [person[1]!, person[2]!, ...rest];
  return HOME.has(top) ? ['home', top, ...rest] : [top, ...rest];
}

// Names whose punctuation is lost in an address. Any other name is worked out from it.
const NAMES = new Map([
  'Accessories & wastebaskets', 'Bags & wallets', 'Beauty & wellness', 'Belts & suspenders', 'Bermudas & shorts', 'Blazers & vests',
  'Blouses & shirts', 'Books & magazines', 'Boxers & briefs', 'Coats & jackets', 'Co-ord sets', 'Cushions, throws & bedding',
  'Duvet covers & comforters', 'Food & drink', 'Furniture & rugs', 'Grooming & wellness', 'Hats, caps & tuques',
  'High-pile & polar fleece', 'Jackets & bombers', 'Jackets & overshirts', 'Joggers & comfort waists', 'Kitchen & dining',
  'Loose & baggy', 'Messenger bags & briefcases', 'Ornaments & decorative objects', 'Pillows & pillow covers',
  'Sheets & pillowcases', 'Shorts & bermudas', 'Shower curtains & hooks', 'Skinny & slim', 'Sleepwear & leisurewear',
  'Storage, hooks & shelves', 'Suit jackets & blazers', 'Suits & jackets', 'Suits, suit jackets & blazers', 'Sweatshirts & hoodies',
  'T-shirts', 'T-shirts & sweatshirts', 'T-shirts & tanks', 'Ties, bow ties & neckerchiefs', 'Turtlenecks & mock necks', 'V-necks & polos',
].map(name => [name.toLowerCase().replace(/[^a-z0-9]+/g, '-'), name]));
NAMES.set('footwear', 'Shoes & sneakers').set('sports-clothes', 'Activewear').set('sportswear', 'Activewear')
  .set('underwear', 'Underwear & leisurewear').set('furniture-new', 'Furniture').set('designer', 'Designers');

export function categoryName(slug: string): string {
  const words = slug.replaceAll('-', ' ');
  return NAMES.get(slug) ?? words.charAt(0).toUpperCase() + words.slice(1);
}

const isIn = (path: string[], chosen: string[]) => chosen.every((part, i) => path[i] === part);

export interface Category {
  path: string;
  name: string;
  count: number;
}

// The items in the chosen category, the way to it, and the categories inside it.
export function browse<T extends { href: string }>(items: T[], category: string) {
  const chosen = category.split('/').filter(Boolean);
  const counts = new Map<string, number>();
  const found = items.filter(item => {
    const path = categoryOf(item.href);
    if (!isIn(path, chosen)) return false;
    const next = path[chosen.length];
    if (next) counts.set(next, (counts.get(next) ?? 0) + 1);
    return true;
  });
  const inside: Category[] = [...counts]
    .map(([slug, count]) => ({ path: [...chosen, slug].join('/'), name: categoryName(slug), count }))
    .sort((a, b) => a.name.localeCompare(b.name));
  const way = chosen.map((slug, i) => ({ path: chosen.slice(0, i + 1).join('/'), name: categoryName(slug) }));
  return { found, inside, way };
}

// Every brand and its number of items, by name.
export function countBrands(items: { brand: string }[]): [string, number][] {
  const counts = new Map<string, number>();
  for (const { brand } of items) if (brand) counts.set(brand, (counts.get(brand) ?? 0) + 1);
  return [...counts].sort((a, b) => a[0].localeCompare(b[0]));
}
