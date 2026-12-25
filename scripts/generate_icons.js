/**
 * Generate the extension icons at their real pixel sizes.
 *
 * The previous script emitted one hard-coded 16x16 PNG and wrote it to all
 * three filenames, so icon48.png and icon128.png were 16x16 images with
 * misleading names and Chrome upscaled a blurry mark in the toolbar and store
 * listing. This renders each size properly.
 *
 * The mark is a gold rounded square carrying the congruence sign (≡), drawn
 * geometrically so no font or image dependency is needed.
 *
 * Usage: npm run icons
 */
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const SIZES = [16, 48, 128];

// Amber gradient endpoints, matching the UI accent.
const GOLD_TOP = [251, 191, 36];
const GOLD_BOTTOM = [217, 119, 6];
const INK = [3, 7, 18];
const BACKGROUND = [2, 6, 23];

const lerp = (a, b, t) => Math.round(a + (b - a) * t);

/** Signed distance to a rounded rectangle, used for anti-aliased edges. */
function roundedRectDistance(x, y, halfW, halfH, radius) {
  const dx = Math.abs(x) - (halfW - radius);
  const dy = Math.abs(y) - (halfH - radius);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  return outside + Math.min(Math.max(dx, dy), 0) - radius;
}

/**
 * plate: 'rounded' (extension icons), 'full' (iOS masks the corners itself),
 * or 'none' (Android adaptive foreground). `scale` shrinks the drawing.
 */
function renderPixels(size, { plate = 'rounded', scale = 1 } = {}) {
  const pixels = Buffer.alloc(size * size * 4);
  const center = size / 2;
  const mark = size * scale;
  const half = mark * 0.46;
  const radius = mark * 0.22;

  // Three bars of the congruence sign.
  const barHeight = Math.max(1, mark * 0.075);
  const barHalfWidth = mark * 0.26;
  const barOffsets = [-mark * 0.17, 0, mark * 0.17];

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const px = x + 0.5 - center;
      const py = y + 0.5 - center;

      const plateDistance = roundedRectDistance(px, py, half, half, radius);
      // Smooth the boundary over roughly one pixel.
      const plateAlpha = Math.min(Math.max(0.5 - plateDistance, 0), 1);

      const gradient = lerpColor(GOLD_TOP, GOLD_BOTTOM, (y + 0.5) / size);

      let r = gradient[0];
      let g = gradient[1];
      let b = gradient[2];

      let inkCoverage = 0;
      for (const offset of barOffsets) {
        const dx = Math.abs(px) - barHalfWidth;
        const dy = Math.abs(py - offset) - barHeight / 2;
        const distance = Math.max(dx, dy);
        inkCoverage = Math.max(inkCoverage, Math.min(Math.max(0.5 - distance, 0), 1));
      }

      if (inkCoverage > 0) {
        r = lerp(r, INK[0], inkCoverage);
        g = lerp(g, INK[1], inkCoverage);
        b = lerp(b, INK[2], inkCoverage);
      }

      const index = (y * size + x) * 4;
      pixels[index] = r;
      pixels[index + 1] = g;
      pixels[index + 2] = b;
      const alpha = plate === 'full' ? 1 : plate === 'none' ? inkCoverage : plateAlpha;
      pixels[index + 3] = Math.round(alpha * 255);
    }
  }

  return pixels;
}

function renderIcon(size, options = {}) {
  const pixels = renderPixels(size, options);
  // The App Store rejects icons that carry an alpha channel.
  return options.plate === 'full' ? encodeOpaquePng(size, size, pixels) : encodePng(size, size, pixels);
}

/** Launch screen: the rounded mark centred on the app background. */
function renderSplash(width, height) {
  const pixels = Buffer.alloc(width * height * 4);
  const size = Math.round(Math.min(width, height) * 0.2);
  const icon = renderPixels(size);
  const left = Math.floor((width - size) / 2);
  const top = Math.floor((height - size) / 2);

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = (y * width + x) * 4;
      const ix = x - left;
      const iy = y - top;
      const inside = ix >= 0 && iy >= 0 && ix < size && iy < size;
      const source = inside ? (iy * size + ix) * 4 : 0;
      const alpha = inside ? icon[source + 3] / 255 : 0;
      for (let c = 0; c < 3; c += 1) {
        pixels[index + c] = lerp(BACKGROUND[c], inside ? icon[source + c] : 0, alpha);
      }
      pixels[index + 3] = 255;
    }
  }
  return encodeOpaquePng(width, height, pixels);
}

function lerpColor(from, to, t) {
  return [lerp(from[0], to[0], t), lerp(from[1], to[1], t), lerp(from[2], to[2], t)];
}

function encodeOpaquePng(width, height, rgba) {
  const rgb = Buffer.alloc(width * height * 3);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 3) rgba.copy(rgb, j, i, i + 3);
  return encodePng(width, height, rgb, 3);
}

/** Minimal PNG encoder, RGBA or RGB (filter type 0 on every scanline). */
function encodePng(width, height, rgba, channels = 4) {
  const stride = width * channels;
  const raw = Buffer.alloc((stride + 1) * height);

  for (let y = 0; y < height; y += 1) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = channels === 4 ? 6 : 2; // colour type: RGBA or RGB
  ihdr[10] = 0; // deflate
  ihdr[11] = 0; // adaptive filtering
  ihdr[12] = 0; // no interlace

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function crc32(buffer) {
  let crc = -1;
  for (const byte of buffer) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData), 0);

  return Buffer.concat([length, typeAndData, crc]);
}

function write(file, data) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
  console.log(`wrote ${file}`);
}

function writeExtensionIcons() {
  for (const size of SIZES) write(resolve(OUT_DIR, `icon${size}.png`), renderIcon(size));
}

/** Icons and launch images inside the generated ios/ and android/ projects. */
function writeAppIcons() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const iosAssets = resolve(root, 'ios/App/App/Assets.xcassets');
  write(resolve(iosAssets, 'AppIcon.appiconset/AppIcon-512@2x.png'), renderIcon(1024, { plate: 'full' }));
  const splash = renderSplash(2732, 2732);
  for (const suffix of ['', '-1', '-2']) {
    write(resolve(iosAssets, `Splash.imageset/splash-2732x2732${suffix}.png`), splash);
  }

  const res = resolve(root, 'android/app/src/main/res');
  const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
  for (const [name, factor] of Object.entries(densities)) {
    const dir = resolve(res, `mipmap-${name}`);
    write(resolve(dir, 'ic_launcher.png'), renderIcon(48 * factor));
    write(resolve(dir, 'ic_launcher_round.png'), renderIcon(48 * factor));
    // Adaptive icons are 108dp with only the central 66dp guaranteed visible.
    write(resolve(dir, 'ic_launcher_foreground.png'), renderIcon(108 * factor, { plate: 'none', scale: 0.72 }));
    const [w, h] = [320 * factor, 480 * factor];
    write(resolve(res, `drawable-port-${name}/splash.png`), renderSplash(w, h));
    write(resolve(res, `drawable-land-${name}/splash.png`), renderSplash(h, w));
  }
  write(resolve(res, 'drawable/splash.png'), renderSplash(480, 320));
  write(
    resolve(res, 'values/ic_launcher_background.xml'),
    '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#F59E0B</color>\n</resources>\n'
  );
  write(resolve(root, 'release/play-store-icon-512.png'), renderIcon(512, { plate: 'full' }));
}

if (process.argv.includes('--app')) writeAppIcons();
else writeExtensionIcons();
