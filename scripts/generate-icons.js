const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(data) {
  let crc = 0xFFFFFFFF;
  const table = [];
  
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c;
  }
  
  for (let i = 0; i < data.length; i++) {
    crc = table[(crc ^ data[i]) & 0xFF] ^ (crc >>> 8);
  }
  
  return crc ^ 0xFFFFFFFF;
}

function createChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  
  const typeBuffer = Buffer.from(type);
  const crcData = Buffer.concat([typeBuffer, data]);
  const crc = crc32(crcData);
  
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc >>> 0, 0);
  
  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

function createPng(size) {
  const signature = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(size, 0);
  ihdrData.writeUInt32BE(size, 4);
  ihdrData[8] = 8;
  ihdrData[9] = 6;
  ihdrData[10] = 0;
  ihdrData[11] = 0;
  ihdrData[12] = 0;
  
  const ihdr = createChunk('IHDR', ihdrData);
  
  const rawData = [];
  const primaryColor = [74, 144, 217, 255];
  const white = [255, 255, 255, 255];
  const transparent = [0, 0, 0, 0];
  
  const padding = Math.floor(size * 0.1);
  const innerSize = size - padding * 2;
  const barHeight = Math.floor(innerSize / 5);
  const barGap = Math.floor(innerSize / 8);
  
  for (let y = 0; y < size; y++) {
    rawData.push(0);
    for (let x = 0; x < size; x++) {
      const inBackground = x >= padding && x < size - padding && y >= padding && y < size - padding;
      
      if (inBackground) {
        const relX = x - padding;
        const relY = y - padding;
        
        const bar1Y = Math.floor(innerSize * 0.15);
        const bar2Y = bar1Y + barHeight + barGap;
        const bar3Y = bar2Y + barHeight + barGap;
        
        const bar1Width = Math.floor(innerSize * 0.8);
        const bar2Width = Math.floor(innerSize * 0.6);
        const bar3Width = Math.floor(innerSize * 0.8);
        
        const inBar1 = relY >= bar1Y && relY < bar1Y + barHeight && relX < bar1Width;
        const inBar2 = relY >= bar2Y && relY < bar2Y + barHeight && relX < bar2Width;
        const inBar3 = relY >= bar3Y && relY < bar3Y + barHeight && relX < bar3Width;
        
        if (inBar1 || inBar2 || inBar3) {
          rawData.push(...white);
        } else {
          rawData.push(...primaryColor);
        }
      } else {
        rawData.push(...transparent);
      }
    }
  }
  
  const compressed = zlib.deflateSync(Buffer.from(rawData));
  const idat = createChunk('IDAT', compressed);
  
  const iend = createChunk('IEND', Buffer.alloc(0));
  
  return Buffer.concat([signature, ihdr, idat, iend]);
}

const iconsDir = path.join(__dirname, '..', 'public', 'icons');
if (!fs.existsSync(iconsDir)) {
  fs.mkdirSync(iconsDir, { recursive: true });
}

[16, 48, 128].forEach(size => {
  const pngData = createPng(size);
  fs.writeFileSync(path.join(iconsDir, `icon${size}.png`), pngData);
  console.log(`Created icon${size}.png`);
});

console.log('Icons generated successfully!');
