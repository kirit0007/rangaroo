import fs from 'node:fs';
import path from 'node:path';
import { createClient } from '@supabase/supabase-js';

// Minimal .env.local loader
const envPath = path.resolve(process.cwd(), '.env.local');
const envText = fs.readFileSync(envPath, 'utf8');
for (const line of envText.split(/\r?\n/)) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m && !process.env[m[1]]) {
    process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !serviceKey) {
  console.error('Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local');
  process.exit(1);
}

// Import compiled catalog via dynamic TS evaluation using Next's installed TypeScript
const ts = (await import('typescript')).default;
const productsSrc = fs.readFileSync(path.resolve(process.cwd(), 'data/products.ts'), 'utf8');
const transpiled = ts.transpileModule(productsSrc, {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const mod = { exports: {} };
new Function('exports', 'require', 'module', transpiled)(mod.exports, () => ({}), mod);
const catalog = mod.exports.products || [];

if (!Array.isArray(catalog) || catalog.length === 0) {
  console.error('No products loaded from data/products.ts');
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const rows = catalog.map((p) => ({
  id: p.id,
  name: p.name,
  slug: p.slug,
  short_description: p.shortDescription || '',
  description: p.description || '',
  price: Number(p.price),
  compare_at_price: p.compareAtPrice ? Number(p.compareAtPrice) : null,
  category_id: p.categoryId || null,
  collection_id: p.collectionId || null,
  images: Array.isArray(p.images) ? p.images : [],
  kit_contents: Array.isArray(p.kitContents) ? p.kitContents : [],
  figure_count: Number(p.figureCount || 1),
  paint_type: p.paintType || 'Tempera (Washable)',
  stock: Math.max(0, Number(p.stockQuantity ?? 0)),
  is_active: p.isActive !== false,
  is_featured: p.isFeatured === true,
}));

const { error } = await supabase.from('products').upsert(rows, { onConflict: 'id' });
if (error) {
  console.error('Seed failed:', error);
  process.exit(1);
}

// Verify live count
const { count, error: countErr } = await supabase
  .from('products')
  .select('id', { count: 'exact', head: true });
if (countErr) {
  console.error('Count check failed:', countErr);
  process.exit(1);
}

console.log(`Seeded ${rows.length} products successfully. Live public.products count: ${count}`);
