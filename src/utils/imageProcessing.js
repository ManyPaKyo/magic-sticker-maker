import { removeBackground } from '@imgly/background-removal';
import JSZip from 'jszip';
import { saveAs } from 'file-saver';

// Helper to convert hex to RGB
function hexToRgb(hex) {
  var result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result ? {
    r: parseInt(result[1], 16),
    g: parseInt(result[2], 16),
    b: parseInt(result[3], 16)
  } : {r: 255, g: 255, b: 255};
}

export const autoDetectBoundingBoxes = (canvas, bgColorHex, sensitivity = 15, tolerance = 30) => {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const { width, height } = canvas;
  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  
  const bgRgb = hexToRgb(bgColorHex);

  // Check if a pixel is background
  const isBackground = (r, g, b) => {
    return Math.abs(r - bgRgb.r) <= tolerance && 
           Math.abs(g - bgRgb.g) <= tolerance && 
           Math.abs(b - bgRgb.b) <= tolerance;
  };

  // --- Projection-based Grid Detection ---
  // Count background pixels per column (X projection)
  const colBgCount = new Float32Array(width);
  for (let x = 0; x < width; x++) {
    let count = 0;
    for (let y = 0; y < height; y++) {
      const idx = (y * width + x) * 4;
      if (isBackground(data[idx], data[idx+1], data[idx+2])) count++;
    }
    colBgCount[x] = count / height; // ratio 0-1
  }

  // Count background pixels per row (Y projection)
  const rowBgCount = new Float32Array(height);
  for (let y = 0; y < height; y++) {
    let count = 0;
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      if (isBackground(data[idx], data[idx+1], data[idx+2])) count++;
    }
    rowBgCount[y] = count / width; // ratio 0-1
  }

  // Find split lines: continuous regions where background ratio is high
  const gapThreshold = 0.75; // 75% background pixels required to count as gap
  const minGapWidth = 20;    // gaps must be at least 20px wide

  const findSplitPoints = (bgRatios, totalLen) => {
    const gaps = [];
    let inGap = false;
    let gapStart = 0;

    for (let i = 0; i < totalLen; i++) {
      if (bgRatios[i] >= gapThreshold) {
        if (!inGap) { inGap = true; gapStart = i; }
      } else {
        if (inGap) {
          if (i - gapStart >= minGapWidth) {
            gaps.push({ start: gapStart, end: i, mid: Math.floor((gapStart + i) / 2) });
          }
          inGap = false;
        }
      }
    }
    // Handle gap at the very end of the image
    if (inGap && totalLen - gapStart >= minGapWidth) {
      gaps.push({ start: gapStart, end: totalLen, mid: Math.floor((gapStart + totalLen) / 2) });
    }

    // Build split points array: [0, mid1, mid2, ..., totalLen]
    let splits = [0];
    for (const g of gaps) {
      splits.push(g.mid);
    }
    splits.push(totalLen);

    // Remove duplicates and sort
    splits = [...new Set(splits)].sort((a, b) => a - b);

    // Post-process: remove splits that create cells smaller than 1/6 of the total
    // This prevents splitting a sticker from its caption
    const minCellSize = totalLen / 8;
    const filtered = [splits[0]];
    for (let i = 1; i < splits.length; i++) {
      const prevSplit = filtered[filtered.length - 1];
      const currSplit = splits[i];
      if (currSplit - prevSplit < minCellSize && i < splits.length - 1) {
        // This cell is too small, skip this split point (merge with next cell)
        continue;
      }
      // If the last cell would be too small, merge with previous
      if (i === splits.length - 1 && currSplit - prevSplit < minCellSize && filtered.length > 1) {
        filtered.pop();
      }
      filtered.push(currSplit);
    }

    return filtered;
  };

  const xSplits = findSplitPoints(colBgCount, width);
  const ySplits = findSplitPoints(rowBgCount, height);

  // Generate bounding boxes from the grid cells
  const boxes = [];
  const minBoxSize = 50;       // minimum pixel dimension for a valid sticker
  const minContentRatio = 0.03; // at least 3% foreground pixels required

  for (let row = 0; row < ySplits.length - 1; row++) {
    for (let col = 0; col < xSplits.length - 1; col++) {
      const x1 = xSplits[col];
      const y1 = ySplits[row];
      const x2 = xSplits[col + 1];
      const y2 = ySplits[row + 1];
      const bw = x2 - x1;
      const bh = y2 - y1;

      // Skip cells that are too small
      if (bw < minBoxSize || bh < minBoxSize) continue;

      // Check if this cell actually has foreground content (sample every 4th pixel)
      let fgCount = 0;
      let sampledTotal = 0;
      for (let sy = y1; sy < y2; sy += 4) {
        for (let sx = x1; sx < x2; sx += 4) {
          const idx = (sy * width + sx) * 4;
          if (!isBackground(data[idx], data[idx+1], data[idx+2])) fgCount++;
          sampledTotal++;
        }
      }
      if (sampledTotal === 0 || fgCount / sampledTotal < minContentRatio) continue;

      // Trim: find the tight bounding box of actual content within this cell
      let cMinX = x2, cMaxX = x1, cMinY = y2, cMaxY = y1;
      for (let sy = y1; sy < y2; sy += 2) {
        for (let sx = x1; sx < x2; sx += 2) {
          const idx = (sy * width + sx) * 4;
          if (!isBackground(data[idx], data[idx+1], data[idx+2])) {
            if (sx < cMinX) cMinX = sx;
            if (sx > cMaxX) cMaxX = sx;
            if (sy < cMinY) cMinY = sy;
            if (sy > cMaxY) cMaxY = sy;
          }
        }
      }

      // Add padding around the trimmed content
      const padding = sensitivity;
      const finalX = Math.max(0, cMinX - padding);
      const finalY = Math.max(0, cMinY - padding);
      const finalW = Math.min(width - finalX, (cMaxX - cMinX) + padding * 2);
      const finalH = Math.min(height - finalY, (cMaxY - cMinY) + padding * 2);

      if (finalW > minBoxSize && finalH > minBoxSize) {
        boxes.push({
          id: Date.now() + Math.random(),
          x: finalX,
          y: finalY,
          width: finalW,
          height: finalH
        });
      }
    }
  }
  
  return boxes;
};

export const cropImage = (imageElement, box) => {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = box.width;
    canvas.height = box.height;
    const ctx = canvas.getContext('2d');
    
    ctx.drawImage(
      imageElement,
      box.x, box.y, box.width, box.height,
      0, 0, box.width, box.height
    );
    
    resolve(canvas.toDataURL('image/png'));
  });
};

export const removeBgImgly = async (dataUrl) => {
  try {
    const blob = await fetch(dataUrl).then(r => r.blob());
    const config = {
      model: "isnet", // Highest quality unquantized model for @imgly
      output: {
        format: "image/png",
        quality: 1.0,
      }
    };
    const imageBlob = await removeBackground(blob, config);
    return URL.createObjectURL(imageBlob);
  } catch (error) {
    console.error("Background removal failed:", error);
    return dataUrl;
  }
};

// Custom Magic Wand / Flood Fill Background Removal
// Better for AI stickers with solid backgrounds
export const removeSolidBg = (dataUrl, bgColorHex, tolerance = 25) => {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(img, 0, 0);
      
      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const data = imgData.data;
      const bgRgb = hexToRgb(bgColorHex);
      
      // We need a visited array
      const visited = new Uint8Array(canvas.width * canvas.height);
      const queue = [];
      
      const isBg = (r, g, b) => {
        return Math.abs(r - bgRgb.r) <= tolerance && 
               Math.abs(g - bgRgb.g) <= tolerance && 
               Math.abs(b - bgRgb.b) <= tolerance;
      };

      // Push all edge pixels into queue
      for (let x = 0; x < canvas.width; x++) {
        queue.push({x, y: 0});
        queue.push({x, y: canvas.height - 1});
      }
      for (let y = 0; y < canvas.height; y++) {
        queue.push({x: 0, y});
        queue.push({x: canvas.width - 1, y});
      }

      let head = 0;
      while (head < queue.length) {
        const {x, y} = queue[head++];
        if (x < 0 || x >= canvas.width || y < 0 || y >= canvas.height) continue;
        
        const idx = y * canvas.width + x;
        if (visited[idx]) continue;
        visited[idx] = 1;
        
        const pxIdx = idx * 4;
        const r = data[pxIdx];
        const g = data[pxIdx+1];
        const b = data[pxIdx+2];
        
        if (isBg(r, g, b)) {
          // Make it transparent
          data[pxIdx+3] = 0; 
          
          // Add neighbors
          queue.push({x: x+1, y});
          queue.push({x: x-1, y});
          queue.push({x, y: y+1});
          queue.push({x, y: y-1});
        }
      }
      
      // Edge smoothing / anti-aliasing cleanup
      // Find pixels that are not fully transparent, but border a transparent pixel
      for (let y = 1; y < canvas.height - 1; y++) {
        for (let x = 1; x < canvas.width - 1; x++) {
          const idx = y * canvas.width + x;
          const pxIdx = idx * 4;
          
          if (data[pxIdx+3] > 0) {
            // Check neighbors
            let hasTransparentNeighbor = false;
            if (data[(idx - 1)*4 + 3] === 0 || data[(idx + 1)*4 + 3] === 0 || 
                data[(idx - canvas.width)*4 + 3] === 0 || data[(idx + canvas.width)*4 + 3] === 0) {
              hasTransparentNeighbor = true;
            }
            
            if (hasTransparentNeighbor) {
              const r = data[pxIdx];
              const g = data[pxIdx+1];
              const b = data[pxIdx+2];
              
              // If it's close to background color, reduce its alpha to blend
              const dist = Math.sqrt(Math.pow(r - bgRgb.r, 2) + Math.pow(g - bgRgb.g, 2) + Math.pow(b - bgRgb.b, 2));
              if (dist < tolerance * 3) {
                const alpha = Math.max(0, Math.min(255, Math.floor((dist / (tolerance * 3)) * 255)));
                data[pxIdx+3] = alpha;
              }
            }
          }
        }
      }

      ctx.putImageData(imgData, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.src = dataUrl;
  });
};

export const downloadAsZip = async (stickers) => {
  const zip = new JSZip();
  
  for (let i = 0; i < stickers.length; i++) {
    const s = stickers[i];
    const url = s.removedBgUrl || s.originalUrl;
    const ext = s.removedBgUrl ? 'png' : 'jpg';
    const filename = `sticker_${i + 1}.${ext}`;
    
    const response = await fetch(url);
    const blob = await response.blob();
    zip.file(filename, blob);
  }
  
  const content = await zip.generateAsync({ type: 'blob' });
  saveAs(content, 'stickers.zip');
};
