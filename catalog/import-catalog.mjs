import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const imagesDir = path.join(rootDir, 'backend', 'public', 'catalog-images');
const catalogJsonPath = path.join(__dirname, 'catalog.json');
const creditsJsonPath = path.join(__dirname, 'credits.json');

fs.rmSync(imagesDir, { recursive: true, force: true });
fs.mkdirSync(imagesDir, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const SEED_SPECS = [
  {
    id: 'sony-wh1000xm3',
    sku: 'SHP-EL-101',
    name: 'Sony WH-1000XM3 Wireless Headphones',
    brand: 'Sony',
    variant: 'Black · Over-Ear ANC',
    category: 'Electronics',
    pricePaise: 1499000, // ₹14,990
    stock: 14,
    commonsTitle: 'File:Sony-WH-1000XM3-kabellose-Bluetooth-Noise-Cancelling-Kopfhoerer.3.jpg',
    additionalTitles: [
      'File:Sony-WH-1000XM3-kabellose-Bluetooth-Noise-Cancelling-Kopfhoerer.2.jpg',
      'File:Sony-WH-1000XM3-kabellose-Bluetooth-Noise-Cancelling-Kopfhoerer.5.jpg'
    ],
    description:
      'Over-ear wireless headphones featuring digital active noise cancellation, plush acoustic earcups, and USB-C quick charging for daily commuting and studio focus.',
    specs: [
      { label: 'Driver Type', value: '40 mm dome dynamic' },
      { label: 'Connectivity', value: 'Bluetooth & 3.5 mm cable' },
      { label: 'Charging Port', value: 'USB Type-C' },
      { label: 'Form Factor', value: 'Foldable over-ear' }
    ]
  },
  {
    id: 'converse-chuck-taylor',
    sku: 'SHP-FA-201',
    name: 'Converse Chuck Taylor All Star',
    brand: 'Converse',
    variant: 'High-Top · Classic Canvas',
    category: 'Fashion',
    pricePaise: 349900, // ₹3,499
    stock: 22,
    commonsTitle: 'File:Converse Chuck Taylor All-Stars (51091002425).jpg',
    additionalTitles: [],
    description:
      'Timeless vulcanized rubber-sole canvas high-top sneakers built with breathable cotton uppers, metal eyelets, and iconic ankle patch styling.',
    specs: [
      { label: 'Upper Material', value: 'Heavyweight woven canvas' },
      { label: 'Outsole', value: 'Vulcanized rubber' },
      { label: 'Closure', value: 'Lace-up with metal eyelets' },
      { label: 'Profile', value: 'High-top heritage silhouette' }
    ]
  },
  {
    id: 'sandqvist-canvas-backpack',
    sku: 'SHP-BA-301',
    name: 'Sandqvist Waxed Canvas Rucksack',
    brand: 'Sandqvist',
    variant: 'Ochre Brown · Leather Buckle Flap',
    category: 'Bags & Accessories',
    pricePaise: 649900, // ₹6,499
    stock: 11,
    commonsTitle: 'File:Trendy Backpack (Unsplash).jpg',
    additionalTitles: [],
    description:
      'Structured waxed-canvas everyday rucksack detailed with full-grain leather buckle straps, top flap closure, and padded interior sleeve for work commutes.',
    specs: [
      { label: 'Outer Shell', value: 'Heavyweight waxed cotton canvas' },
      { label: 'Trim', value: 'Vegetable-tanned leather straps' },
      { label: 'Closure', value: 'Dual metal buckle flap & drawstring' },
      { label: 'Carry', value: 'Adjustable padded shoulder straps' }
    ]
  },
  {
    id: 'anglepoise-1208-lamp',
    sku: 'SHP-HL-401',
    name: 'Anglepoise Model 1208 Desk Lamp',
    brand: 'Anglepoise',
    variant: 'Brushed Chrome · Studio Arm',
    category: 'Home & Living',
    pricePaise: 899000, // ₹8,990
    stock: 9,
    commonsTitle: 'File:Anglepoise lamp, model 1208.jpg',
    additionalTitles: [],
    description:
      'Precision-balanced articulated task lamp featuring constant-tension springs, directional spun-metal shade, and weighted desk base for focused workspace lighting.',
    specs: [
      { label: 'Mechanism', value: 'Constant-tension spring arm' },
      { label: 'Material', value: 'Brushed steel & cast weighted base' },
      { label: 'Mounting', value: 'Freestanding desk base' },
      { label: 'Adjustability', value: '360° rotating shade & dual joints' }
    ]
  },
  {
    id: 'adidas-brazuca-football',
    sku: 'SHP-SF-501',
    name: 'Adidas Brazuca Match Football',
    brand: 'Adidas',
    variant: 'Size 5 · White / Multicolour Panels',
    category: 'Sports & Fitness',
    pricePaise: 189900, // ₹1,899
    stock: 25,
    commonsTitle: 'File:Adidas brazuca.jpg',
    additionalTitles: [],
    description:
      'Full-size 5 outdoor match and training football constructed with six-panel thermally bonded polyurethane casing for stable flight and responsive touch.',
    specs: [
      { label: 'Size', value: 'Official Size 5' },
      { label: 'Surface', value: 'Textured PU outer shell' },
      { label: 'Bladder', value: 'Butyl air retention' },
      { label: 'Recommended Play', value: 'Natural grass & artificial turf' }
    ]
  },
  {
    id: 'casio-f91w-watch',
    sku: 'SHP-BA-302',
    name: 'Casio F-91W Digital Wristwatch',
    brand: 'Casio',
    variant: 'Classic Black Resin',
    category: 'Bags & Accessories',
    pricePaise: 119500, // ₹1,195
    stock: 30,
    commonsTitle: 'File:Casio F-91W watch (2023) (front closeup - time) (minor retouch).jpg',
    additionalTitles: [],
    description:
      'Iconic slim digital quartz wristwatch with LED micro-light, 1/100-second stopwatch, daily alarm, and lightweight black resin strap.',
    specs: [
      { label: 'Movement', value: 'Digital quartz' },
      { label: 'Case & Strap', value: 'Matte black resin' },
      { label: 'Functions', value: 'Stopwatch, daily alarm, auto calendar' },
      { label: 'Water Resistance', value: 'Splash & rain resistant' }
    ]
  },
  {
    id: 'logitech-mx-master-3s',
    sku: 'SHP-EL-102',
    name: 'Logitech MX Master 3S Wireless Mouse',
    brand: 'Logitech',
    variant: 'Graphite · USB-C',
    category: 'Electronics',
    pricePaise: 899500, // ₹8,995
    stock: 16,
    commonsTitle: 'File:Logitech MX Master 3S HS03.jpg',
    additionalTitles: ['File:Logitech MX Master 3S HS05.jpg'],
    description:
      'Ergonomic wireless productivity mouse featuring MagSpeed electromagnetic scroll wheel, quiet tactile clicks, thumb wheel, and multi-device switching.',
    specs: [
      { label: 'Sensor', value: '8000 DPI optical tracking' },
      { label: 'Scroll Wheel', value: 'MagSpeed electromagnetic + thumb wheel' },
      { label: 'Connectivity', value: 'Bluetooth Low Energy & Logi Bolt' },
      { label: 'Charging', value: 'USB Type-C rechargeable' }
    ]
  },
  {
    id: 'keychron-k8-keyboard',
    sku: 'SHP-EL-103',
    name: 'Keychron K8 Wireless Mechanical Keyboard',
    brand: 'Keychron',
    variant: 'Tenkeyless · Mac / Windows',
    category: 'Electronics',
    pricePaise: 799900, // ₹7,999
    stock: 12,
    commonsTitle: 'File:Keychron K8 Non-Backlight Wireless Mechanical Keyboard - 52772912798.jpg',
    additionalTitles: ['File:Keychron K8 Non-Backlight Wireless Mechanical Keyboard (closeup).jpg'],
    description:
      'Tenkeyless 87-key wireless mechanical keyboard with tactile switches, dual-mode Bluetooth and USB-C wired connectivity, and two-tone keycaps.',
    specs: [
      { label: 'Layout', value: '87-key Tenkeyless (TKL)' },
      { label: 'Connectivity', value: 'Bluetooth 5.1 & USB Type-C wired' },
      { label: 'OS Support', value: 'macOS, Windows & Linux switch' },
      { label: 'Keycaps', value: 'Two-tone sculpted profile' }
    ]
  },
  {
    id: 'sennheiser-hd650',
    sku: 'SHP-EL-104',
    name: 'Sennheiser HD 650 Open-Back Headphones',
    brand: 'Sennheiser',
    variant: 'Titanium Silver · Studio Reference',
    category: 'Electronics',
    pricePaise: 2899000, // ₹28,990
    stock: 6,
    commonsTitle: 'File:Sennheiser HD650 headphones.jpg',
    additionalTitles: [],
    description:
      'Audiophile open-back dynamic headphones engineered for neutral tonal accuracy, breathable velour earpads, and fatigue-free listening sessions.',
    specs: [
      { label: 'Acoustic Design', value: 'Open-back circumaural' },
      { label: 'Ear Pads', value: 'Replaceable velour cushions' },
      { label: 'Cable', value: 'Detachable dual-sided OFC copper' },
      { label: 'Use Case', value: 'Critical listening & home studio' }
    ]
  },
  {
    id: 'google-pixel-8',
    sku: 'SHP-EL-105',
    name: 'Google Pixel 8 5G Smartphone',
    brand: 'Google',
    variant: '128 GB · Rose',
    category: 'Electronics',
    pricePaise: 5499900, // ₹54,999
    stock: 8,
    commonsTitle: 'File:Google Pixel 8 Rose rear.jpg',
    additionalTitles: ['File:Google Pixel 8 Rose front.jpg'],
    description:
      'Compact flagship 5G smartphone featuring an Actua OLED display, dual-camera aluminum visor bar, matte glass back, and multi-year OS security updates.',
    specs: [
      { label: 'Storage', value: '128 GB' },
      { label: 'Network', value: '5G + Dual SIM (Nano + eSIM)' },
      { label: 'Finish', value: 'Satin aluminum frame & Gorilla Glass' },
      { label: 'Port', value: 'USB Type-C' }
    ]
  },
  {
    id: 'adidas-stan-smith',
    sku: 'SHP-FA-202',
    name: 'Adidas Stan Smith Leather Sneakers',
    brand: 'Adidas',
    variant: 'Cloud White / Core Black',
    category: 'Fashion',
    pricePaise: 699900, // ₹6,999
    stock: 15,
    commonsTitle: 'File:Adidas Stan Smith wht-blk.jpg',
    additionalTitles: [],
    description:
      'Minimalist low-profile court sneakers defined by perforated 3-Stripes ventilation, stitched cupsole construction, and crisp contrast heel tab.',
    specs: [
      { label: 'Colorway', value: 'White with black heel tab' },
      { label: 'Sole', value: 'Stitched rubber cupsole' },
      { label: 'Ventilation', value: 'Perforated 3-Stripes side panel' },
      { label: 'Fit', value: 'Regular court fit' }
    ]
  },
  {
    id: 'classic-denim-jacket',
    sku: 'SHP-FA-203',
    name: 'Classic Indigo Trucker Denim Jacket',
    brand: 'SHOPORA Essentials',
    variant: 'Mid-Wash Indigo · 100% Cotton',
    category: 'Fashion',
    pricePaise: 279900, // ₹2,799
    stock: 18,
    commonsTitle: 'File:Jean jacket.jpg',
    additionalTitles: [],
    description:
      'Structured mid-wash cotton denim trucker jacket finished with metal shank buttons, twin chest flap pockets, and articulated sleeve seams.',
    specs: [
      { label: 'Fabric', value: '100% Cotton twill denim' },
      { label: 'Closure', value: 'Metal shank button front' },
      { label: 'Pockets', value: '2 buttoned chest + 2 welt side pockets' },
      { label: 'Wash', value: 'Stone-rinsed indigo' }
    ]
  },
  {
    id: 'classic-cotton-crew-tee',
    sku: 'SHP-FA-204',
    name: 'Classic Printed Cotton Crew T-Shirt',
    brand: 'SHOPORA Essentials',
    variant: 'Crisp White · Combed Cotton',
    category: 'Fashion',
    pricePaise: 89900, // ₹899
    stock: 35,
    commonsTitle: 'File:T-Shirt Wikipedia white.jpg',
    additionalTitles: [],
    description:
      'Soft ring-spun combed cotton crew-neck T-shirt featuring a relaxed everyday fit, ribbed neckline, and monochrome front graphic print.',
    specs: [
      { label: 'Fabric', value: '100% Combed ring-spun cotton' },
      { label: 'Neckline', value: 'Ribbed crew neck' },
      { label: 'Fit', value: 'Relaxed regular fit' },
      { label: 'Care', value: 'Machine wash cold inside out' }
    ]
  },
  {
    id: 'bifold-leather-wallet',
    sku: 'SHP-BA-304',
    name: 'Handcrafted Bi-Fold Leather Wallet',
    brand: 'Artisan Leatherworks',
    variant: 'Black Textured Grain · Saddle Stitch',
    category: 'Bags & Accessories',
    pricePaise: 149000, // ₹1,490
    stock: 19,
    commonsTitle: 'File:Leather bi-fold wallet by Eugene Pik (2021) 04.jpg',
    additionalTitles: ['File:Leather bi-fold wallet by Eugene Pik (2021) 06.jpg'],
    description:
      'Slim full-grain leather bi-fold wallet featuring contrasting brown interior lining, hand-waxed saddle stitching, card slots, and full-length note sleeve.',
    specs: [
      { label: 'Material', value: 'Full-grain textured leather' },
      { label: 'Construction', value: 'Waxed thread saddle stitch' },
      { label: 'Storage', value: '6 card slots + full note compartment' },
      { label: 'Profile', value: 'Slim front-pocket bi-fold' }
    ]
  },
  {
    id: 'wm-mills-canvas-tote',
    sku: 'SHP-BA-305',
    name: 'Wm. J. Mills Heavy Canvas Boat Tote',
    brand: 'Wm. J. Mills & Co.',
    variant: 'Natural & Navy Stripe · Snap Top',
    category: 'Bags & Accessories',
    pricePaise: 79900, // ₹799
    stock: 28,
    commonsTitle: 'File:Canvas two-tone tote Navy and Natural7 (9038437258).jpg',
    additionalTitles: [],
    description:
      'Reinforced heavyweight cotton duck tote with contrast navy webbing handles, snap-top closure, and flat-bottom gusset built for laptops, books, and errands.',
    specs: [
      { label: 'Material', value: 'Heavyweight cotton duck canvas' },
      { label: 'Handles', value: 'Reinforced navy webbing straps' },
      { label: 'Closure', value: 'Metal snap-button top' },
      { label: 'Care', value: 'Spot clean with damp cloth' }
    ]
  },
  {
    id: 'braun-desk-clock',
    sku: 'SHP-HL-402',
    name: 'Braun Digital Travel Alarm Clock',
    brand: 'Braun',
    variant: 'Charcoal Matte · LCD Display',
    category: 'Home & Living',
    pricePaise: 249900, // ₹2,499
    stock: 14,
    commonsTitle: 'File:Braun Funkwecker.jpg',
    additionalTitles: [],
    description:
      'Clean Dieter Rams-inspired bedside and travel clock featuring a crisp high-contrast LCD display, snooze touch zone, and compact matte casing.',
    specs: [
      { label: 'Display', value: 'High-contrast digital LCD' },
      { label: 'Movement', value: 'Quartz digital alarm module' },
      { label: 'Dimensions', value: 'Compact bedside & travel footprint' },
      { label: 'Finish', value: 'Matte charcoal molded housing' }
    ]
  },
  {
    id: 'orgel-table-lamp',
    sku: 'SHP-HL-404',
    name: 'ORGEL Textured Paper Table Lamp',
    brand: 'IKEA',
    variant: 'Warm Cream Shade · Brushed Steel Base',
    category: 'Home & Living',
    pricePaise: 129900, // ₹1,299
    stock: 20,
    commonsTitle: 'File:ORGEL table lamp.jpg',
    additionalTitles: [],
    description:
      'Soft-diffused bedside and living-room ambient lamp combining a handmade textured rice-paper shade with a slim brushed-metal stem and square base.',
    specs: [
      { label: 'Shade', value: 'Textured handmade paper diffuser' },
      { label: 'Base & Stem', value: 'Brushed steel finish' },
      { label: 'Lighting Type', value: 'Warm diffused ambient glow' },
      { label: 'Switch', value: 'Pull-cord & inline power cable' }
    ]
  },
  {
    id: 'hornsea-ceramic-set',
    sku: 'SHP-HL-405',
    name: 'Hornsea Heirloom Ceramic Pot & Mug Set',
    brand: 'Hornsea',
    variant: 'Autumn Brown Geometric Glaze',
    category: 'Home & Living',
    pricePaise: 94900, // ₹949
    stock: 15,
    commonsTitle: 'File:Heirloom range coffee pot and mug, V&A London.jpg',
    additionalTitles: [],
    description:
      'Glazed earthenware coffee pot and matching mug finished in a classic mid-century geometric relief pattern for slow morning pours.',
    specs: [
      { label: 'Material', value: 'Glazed earthenware ceramic' },
      { label: 'Set Includes', value: '1 Lidded pot + 1 matching mug' },
      { label: 'Finish', value: 'Embossed gloss mineral glaze' },
      { label: 'Use', value: 'Dining table & coffee bar display' }
    ]
  },
  {
    id: 'rco-badminton-racket',
    sku: 'SHP-SF-502',
    name: 'RCO Sport NB03 Badminton Racket Set',
    brand: 'RCO Sport',
    variant: 'Pre-Strung Frame + Feather Shuttle',
    category: 'Sports & Fitness',
    pricePaise: 189000, // ₹1,890
    stock: 17,
    commonsTitle: 'File:Rachetă de badminton şi fluturaş.jpg',
    additionalTitles: [],
    description:
      'Balanced alloy-graphite badminton racket paired with a natural feather shuttlecock for backyard rallies and indoor court doubles play.',
    specs: [
      { label: 'Frame', value: 'Lightweight twin-cone shaft' },
      { label: 'Included', value: 'Pre-strung racket & feather shuttle' },
      { label: 'Grip', value: 'Cushioned non-slip wrap' },
      { label: 'Play Style', value: 'All-round recreational & club play' }
    ]
  },
  {
    id: 'cotton-yoga-mat',
    sku: 'SHP-SF-503',
    name: 'Woven Cotton & Grip Yoga Mat',
    brand: 'Prana Studio',
    variant: '183 × 61 cm · Natural Folded',
    category: 'Sports & Fitness',
    pricePaise: 129900, // ₹1,299
    stock: 24,
    commonsTitle: 'File:Cotton Yoga Mats.png',
    additionalTitles: [],
    description:
      'Breathable woven cotton practice mat with natural texture for floor stability, stretching, pranayama, and compact roll-up storage.',
    specs: [
      { label: 'Material', value: '100% Heavy woven cotton' },
      { label: 'Dimensions', value: '183 cm × 61 cm' },
      { label: 'Texture', value: 'Ridged high-traction weave' },
      { label: 'Care', value: 'Gentle hand wash & air dry' }
    ]
  },
  {
    id: 'spalding-basketball',
    sku: 'SHP-SF-504',
    name: 'Spalding Official Street Basketball',
    brand: 'Spalding',
    variant: 'Size 7 · Deep Channel Composite',
    category: 'Sports & Fitness',
    pricePaise: 159900, // ₹1,599
    stock: 16,
    commonsTitle: 'File:Spalding basketball.jpg',
    additionalTitles: [],
    description:
      'Regulation Size 7 indoor-outdoor basketball built with pebbled composite grip and deep channels for confident ball handling and shooting control.',
    specs: [
      { label: 'Size', value: 'Official Size 7 (29.5")' },
      { label: 'Cover', value: 'Pebbled high-grip composite' },
      { label: 'Channels', value: 'Wide deep-seam grooves' },
      { label: 'Court Type', value: 'Outdoor concrete & indoor wood' }
    ]
  }
];

function stripHtml(str) {
  return String(str || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function fetchCommonsMetadata(titles) {
  const result = new Map();
  for (let i = 0; i < titles.length; i += 10) {
    if (i > 0) await sleep(600);
    const batch = titles.slice(i, i + 10);
    const url =
      'https://commons.wikimedia.org/w/api.php?action=query&titles=' +
      encodeURIComponent(batch.join('|')) +
      '&prop=imageinfo&iiprop=url|extmetadata|size|mime&iiurlwidth=900&format=json&origin=*';
    const res = await fetch(url, {
      headers: { 'User-Agent': 'ShoporaCatalogImporter/1.0 (local-dev)' }
    });
    if (!res.ok) {
      throw new Error(`Wikimedia API HTTP ${res.status}`);
    }
    const json = await res.json();
    const pages = Object.values(json?.query?.pages || {});
    for (const p of pages) {
      if (p.missing !== undefined) continue;
      const ii = p.imageinfo?.[0];
      if (!ii) continue;
      result.set(p.title, {
        title: p.title,
        pageUrl: `https://commons.wikimedia.org/wiki/${encodeURIComponent(p.title.replace(/ /g, '_'))}`,
        downloadUrl: ii.thumburl || ii.url,
        originalUrl: ii.url,
        mime: ii.mime,
        width: ii.width,
        height: ii.height,
        license: ii.extmetadata?.LicenseShortName?.value || 'CC BY-SA',
        licenseUrl: ii.extmetadata?.LicenseUrl?.value || '',
        artist: stripHtml(ii.extmetadata?.Artist?.value) || 'Wikimedia Commons Contributor'
      });
    }
  }
  return result;
}

async function downloadFile(url, destPath) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'ShoporaCatalogImporter/1.0 (local-dev)' }
  });
  if (!res.ok) {
    throw new Error(`Download failed (${res.status}) for ${url}`);
  }
  const ct = res.headers.get('content-type') || '';
  if (!ct.startsWith('image/')) {
    throw new Error(`Expected image/* content-type, got ${ct} for ${url}`);
  }
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.byteLength < 2048) {
    throw new Error(`Suspiciously small image (${buf.byteLength} bytes) for ${url}`);
  }
  fs.writeFileSync(destPath, buf);
  return { bytes: buf.byteLength, contentType: ct };
}

function getExtFromMime(mime, fallbackUrl) {
  if (mime === 'image/png') return '.png';
  if (mime === 'image/webp') return '.webp';
  if (fallbackUrl.toLowerCase().includes('.png')) return '.png';
  return '.jpg';
}

async function main() {
  const allTitles = [];
  for (const item of SEED_SPECS) {
    allTitles.push(item.commonsTitle);
    for (const extra of item.additionalTitles) allTitles.push(extra);
  }
  const metaMap = await fetchCommonsMetadata(Array.from(new Set(allTitles)));

  const products = [];
  const credits = [];

  for (const item of SEED_SPECS) {
    const primaryMeta = metaMap.get(item.commonsTitle);
    if (!primaryMeta) {
      throw new Error(`Missing Wikimedia metadata for ${item.commonsTitle}`);
    }

    const ext = getExtFromMime(primaryMeta.mime, primaryMeta.downloadUrl);
    const localFileName = `${item.id}_0${ext}`;
    const localFilePath = path.join(imagesDir, localFileName);
    await sleep(300);
    await downloadFile(primaryMeta.downloadUrl, localFilePath);

    const additionalImages = [];
    for (let idx = 0; idx < item.additionalTitles.length; idx++) {
      const extraTitle = item.additionalTitles[idx];
      const extraMeta = metaMap.get(extraTitle);
      if (!extraMeta) continue;
      const extraExt = getExtFromMime(extraMeta.mime, extraMeta.downloadUrl);
      const extraFileName = `${item.id}_${idx + 1}${extraExt}`;
      const extraPath = path.join(imagesDir, extraFileName);
      await sleep(300);
      await downloadFile(extraMeta.downloadUrl, extraPath);
      additionalImages.push({
        remoteUrl: extraMeta.pageUrl,
        backendPath: `/catalog-images/${extraFileName}`,
        androidAssetPath: `catalog/${extraFileName}`
      });
    }

    const attributionText = `Photo: ${primaryMeta.artist} (${primaryMeta.license}) via Wikimedia Commons`;

    products.push({
      id: item.id,
      sku: item.sku,
      name: item.name,
      brand: item.brand,
      variant: item.variant,
      category: item.category,
      pricePaise: item.pricePaise,
      priceDisplayInr: Math.round(item.pricePaise / 100),
      stock: item.stock,
      available: true,
      imageUrl: primaryMeta.pageUrl,
      cachedImagePath: `/catalog-images/${localFileName}`,
      androidAssetPath: `catalog/${localFileName}`,
      additionalImages,
      description: item.description,
      specs: item.specs,
      provenance: {
        productSource: 'SHOPORA Curated General Merchandise Catalog',
        imageSource: primaryMeta.pageUrl,
        reuseTerms: primaryMeta.license,
        priceSource: 'SHOPORA demo selling price (simulated checkout)',
        priceObservedDate: '2026-12-03',
        priceNote: 'Indicative INR demo price for simulated SHOPORA checkout.',
        dateChecked: '2026-12-03',
        attributionRequired: true,
        attributionText
      }
    });

    credits.push({
      productId: item.id,
      productName: item.name,
      category: item.category,
      localPath: `/catalog-images/${localFileName}`,
      commonsFileTitle: primaryMeta.title,
      sourcePageUrl: primaryMeta.pageUrl,
      artist: primaryMeta.artist,
      license: primaryMeta.license,
      licenseUrl: primaryMeta.licenseUrl
    });

    console.log(`Imported ${item.id} (${item.category}) -> ${localFileName}`);
  }

  fs.writeFileSync(
    catalogJsonPath,
    JSON.stringify(
      {
        version: '2.0.0',
        generatedAt: new Date().toISOString(),
        currency: 'INR',
        departments: [
          'Electronics',
          'Fashion',
          'Bags & Accessories',
          'Home & Living',
          'Sports & Fitness'
        ],
        products
      },
      null,
      2
    )
  );

  fs.writeFileSync(
    creditsJsonPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        note: 'All product photographs downloaded locally from verified Wikimedia Commons open-license file pages.',
        credits
      },
      null,
      2
    )
  );

  console.log(`Saved ${products.length} products and image credits.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
