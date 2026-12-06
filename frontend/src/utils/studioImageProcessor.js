const STUDIO_WIDTH = 1200;
const STUDIO_HEIGHT = 900;
const MAX_INPUT_DIM = 1600;
const GRID_STEP = 100; // Scales to ~32px square boxes on ~384px product cards

function loadImageFromSource(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

async function fileToNormalizedCanvas(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadImageFromSource(url);
    const scale = Math.min(1, MAX_INPUT_DIM / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
    const w = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
    const h = Math.max(1, Math.round((img.naturalHeight || 1) * scale));

    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    return canvas;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function canvasToBlob(canvas, type = 'image/png', quality = 0.92) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas export failed'));
      },
      type,
      quality
    );
  });
}

/**
 * Offline / fallback background remover using border-connected flood-fill
 * seeded from local edge colors with neighbor gradient sensitivity.
 */
function fallbackRemoveBackgroundCanvas(srcCanvas) {
  const w = srcCanvas.width;
  const h = srcCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(srcCanvas, 0, 0);

  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;
  const total = w * h;

  const visited = new Uint8Array(total);
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  const seedColorIdx = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const colorDist = (p1, p2) => {
    const i1 = p1 * 4;
    const i2 = p2 * 4;
    const dr = data[i1] - data[i2];
    const dg = data[i1 + 1] - data[i2 + 1];
    const db = data[i1 + 2] - data[i2 + 2];
    return Math.sqrt(dr * dr + dg * dg + db * db);
  };

  const pushSeed = (p) => {
    if (visited[p]) return;
    visited[p] = 1;
    isBg[p] = 1;
    seedColorIdx[p] = p;
    queue[tail++] = p;
  };

  for (let x = 0; x < w; x++) {
    pushSeed(x);
    pushSeed((h - 1) * w + x);
  }
  for (let y = 0; y < h; y++) {
    pushSeed(y * w);
    pushSeed(y * w + (w - 1));
  }

  while (head < tail) {
    const p = queue[head++];
    const seedP = seedColorIdx[p];
    const x = p % w;
    const y = (p - x) / w;

    const neighbors = [];
    if (x > 0) neighbors.push(p - 1);
    if (x < w - 1) neighbors.push(p + 1);
    if (y > 0) neighbors.push(p - w);
    if (y < h - 1) neighbors.push(p + w);

    for (let k = 0; k < neighbors.length; k++) {
      const np = neighbors[k];
      if (visited[np]) continue;
      if (colorDist(p, np) <= 22 && colorDist(seedP, np) <= 58) {
        visited[np] = 1;
        isBg[np] = 1;
        seedColorIdx[np] = seedP;
        queue[tail++] = np;
      }
    }
  }

  for (let p = 0; p < total; p++) {
    if (isBg[p]) data[p * 4 + 3] = 0;
  }

  ctx.putImageData(imgData, 0, 0);
  return out;
}

/**
 * Eliminates faint light/white background fringe around isolated cutouts so
 * metallic edges sit cleanly on a pure black grid background without halos.
 */
function cleanCutoutEdges(fgCanvas) {
  const { width: w, height: h } = fgCanvas;
  const ctx = fgCanvas.getContext('2d', { willReadFrequently: true });
  const imgData = ctx.getImageData(0, 0, w, h);
  const src = new Uint8ClampedArray(imgData.data);
  const dst = imgData.data;

  // Step 1: tighten weak outer alpha haze
  for (let i = 0; i < src.length; i += 4) {
    const a = src[i + 3];
    if (a < 72) {
      dst[i + 3] = 0;
    } else if (a < 235) {
      // Smoothly ramp remaining boundary alpha
      dst[i + 3] = Math.round(((a - 72) / (235 - 72)) * 235);
    }
  }

  // Step 2: decontaminate semi-transparent edge RGB using nearest solid interior pixel
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const a = dst[idx + 3];
      if (a > 0 && a < 240) {
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let count = 0;

        for (let dy = -3; dy <= 3; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= h) continue;
          for (let dx = -3; dx <= 3; dx++) {
            const nx = x + dx;
            if (nx < 0 || nx >= w) continue;
            const nIdx = (ny * w + nx) * 4;
            if (src[nIdx + 3] >= 240) {
              sumR += src[nIdx];
              sumG += src[nIdx + 1];
              sumB += src[nIdx + 2];
              count++;
            }
          }
        }

        if (count > 0) {
          dst[idx] = Math.round(sumR / count);
          dst[idx + 1] = Math.round(sumG / count);
          dst[idx + 2] = Math.round(sumB / count);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  return fgCanvas;
}

/**
 * Finds the tight bounding box of opaque/semi-opaque subject pixels.
 */
function getForegroundBounds(canvas) {
  const { width: w, height: h } = canvas;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const data = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  let opaqueCount = 0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const a = data[(y * w + x) * 4 + 3];
      if (a > 24) {
        opaqueCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY || opaqueCount < w * h * 0.004) {
    return null;
  }

  return {
    x: minX,
    y: minY,
    width: maxX - minX + 1,
    height: maxY - minY + 1,
  };
}

/**
 * Composites an isolated transparent foreground onto the site's consistent
 * pure dark black background with crisp white square grid-box lines.
 */
function compositeBlackGridStudio(fgCanvas) {
  const out = document.createElement('canvas');
  out.width = STUDIO_WIDTH;
  out.height = STUDIO_HEIGHT;
  const ctx = out.getContext('2d');

  // 1. Pure black base matching .pk-visual-box / .product-thumb (#050608)
  ctx.fillStyle = '#050608';
  ctx.fillRect(0, 0, STUDIO_WIDTH, STUDIO_HEIGHT);

  // 2. White box grid lines matching the site's technical blueprint grid
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let x = GRID_STEP; x < STUDIO_WIDTH; x += GRID_STEP) {
    ctx.moveTo(x + 0.5, 0);
    ctx.lineTo(x + 0.5, STUDIO_HEIGHT);
  }
  for (let y = GRID_STEP; y < STUDIO_HEIGHT; y += GRID_STEP) {
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(STUDIO_WIDTH, y + 0.5);
  }
  ctx.stroke();

  // Determine tight cropped subject bounds so the tool is centered cleanly
  const bounds = getForegroundBounds(fgCanvas) || {
    x: 0,
    y: 0,
    width: fgCanvas.width,
    height: fgCanvas.height,
  };

  const maxW = STUDIO_WIDTH * 0.78;
  const maxH = STUDIO_HEIGHT * 0.78;
  const fitScale = Math.min(maxW / bounds.width, maxH / bounds.height);
  const drawW = Math.round(bounds.width * fitScale);
  const drawH = Math.round(bounds.height * fitScale);
  const drawX = Math.round((STUDIO_WIDTH - drawW) * 0.5);
  const drawY = Math.round((STUDIO_HEIGHT - drawH) * 0.5);

  // 3. Draw clean background-removed cutout with subtle depth separation
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetX = 0;
  ctx.shadowOffsetY = 8;
  ctx.drawImage(
    fgCanvas,
    bounds.x,
    bounds.y,
    bounds.width,
    bounds.height,
    drawX,
    drawY,
    drawW,
    drawH
  );
  ctx.restore();

  return out;
}

/**
 * Automatically removes the background from an uploaded product photo first,
 * cleans cutout edges, and places it onto the consistent black grid-box background.
 *
 * @param {File} file
 * @param {(stageText: string) => void} [onStatus]
 * @returns {Promise<{ file: File, mode: 'ai' | 'fallback' | 'passthrough' }>}
 */
export async function processProductStudioImage(file, onStatus) {
  if (!file || file.type === 'image/svg+xml' || /\.svg$/i.test(file.name)) {
    return { file, mode: 'passthrough' };
  }

  onStatus?.('Preparing image...');
  const normalizedCanvas = await fileToNormalizedCanvas(file);
  const normalizedPng = await canvasToBlob(normalizedCanvas, 'image/png');

  let fgCanvas = null;
  let mode = 'ai';

  try {
    onStatus?.('Removing background...');
    const { removeBackground } = await import('@imgly/background-removal');
    const fgBlob = await removeBackground(normalizedPng, {
      model: 'isnet_fp16',
      output: {
        format: 'image/png',
        type: 'foreground',
      },
      progress: (key, current, total) => {
        if (key && key.includes('fetch') && total > 0) {
          const pct = Math.min(99, Math.round((current / total) * 100));
          onStatus?.(`Loading background model (${pct}%)...`);
        } else if (key && key.includes('compute')) {
          onStatus?.('Removing background...');
        }
      },
    });

    const fgUrl = URL.createObjectURL(fgBlob);
    try {
      const fgImg = await loadImageFromSource(fgUrl);
      const temp = document.createElement('canvas');
      temp.width = fgImg.naturalWidth || normalizedCanvas.width;
      temp.height = fgImg.naturalHeight || normalizedCanvas.height;
      const tCtx = temp.getContext('2d', { willReadFrequently: true });
      tCtx.drawImage(fgImg, 0, 0, temp.width, temp.height);
      if (getForegroundBounds(temp)) {
        fgCanvas = cleanCutoutEdges(temp);
      }
    } finally {
      URL.revokeObjectURL(fgUrl);
    }
  } catch (err) {
    console.warn('AI background removal fallback triggered:', err);
  }

  if (!fgCanvas) {
    mode = 'fallback';
    onStatus?.('Removing background...');
    const fallback = fallbackRemoveBackgroundCanvas(normalizedCanvas);
    if (getForegroundBounds(fallback)) {
      fgCanvas = cleanCutoutEdges(fallback);
    } else {
      fgCanvas = normalizedCanvas;
    }
  }

  onStatus?.('Applying black grid background...');
  const studioCanvas = compositeBlackGridStudio(fgCanvas);
  const studioBlob = await canvasToBlob(studioCanvas, 'image/png');

  const baseName = file.name.replace(/\.[^.]+$/, '') || 'product';
  const processedFile = new File([studioBlob], `${baseName}-studio.png`, {
    type: 'image/png',
    lastModified: Date.now(),
  });

  return { file: processedFile, mode };
}
