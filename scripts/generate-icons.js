const fs = require('fs');
const path = require('path');

const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#667eea"/>
      <stop offset="100%" style="stop-color:#764ba2"/>
    </linearGradient>
  </defs>
  <rect width="128" height="128" rx="20" fill="url(#grad)"/>
  <path d="M32 40 h64 v8 h-64 z M32 60 h64 v8 h-64 z M32 80 h48 v8 h-48 z" fill="white"/>
  <circle cx="96" cy="88" r="16" fill="#fbbf24"/>
  <path d="M88 88 l6 6 l12 -12" stroke="white" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

const sizes = [16, 48, 128];
const iconsDir = path.join(__dirname, '..', 'icons');

async function generateIcons() {
  try {
    const sharp = require('sharp');
    
    if (!fs.existsSync(iconsDir)) {
      fs.mkdirSync(iconsDir, { recursive: true });
    }

    const svgBuffer = Buffer.from(svgContent);

    for (const size of sizes) {
      const outputPath = path.join(iconsDir, `icon${size}.png`);
      await sharp(svgBuffer)
        .resize(size, size)
        .png()
        .toFile(outputPath);
      console.log(`Generated: ${outputPath}`);
    }

    console.log('All icons generated successfully!');
  } catch (error) {
    console.error('Error generating icons:', error);
    console.log('Falling back to canvas-based generation...');
    await generateIconsWithCanvas();
  }
}

async function generateIconsWithCanvas() {
  try {
    const { createCanvas } = require('canvas');
    
    if (!fs.existsSync(iconsDir)) {
      fs.mkdirSync(iconsDir, { recursive: true });
    }

    for (const size of sizes) {
      const canvas = createCanvas(size, size);
      const ctx = canvas.getContext('2d');

      const gradient = ctx.createLinearGradient(0, 0, size, size);
      gradient.addColorStop(0, '#667eea');
      gradient.addColorStop(1, '#764ba2');

      const radius = size * 0.15;
      ctx.beginPath();
      ctx.roundRect(0, 0, size, size, radius);
      ctx.fillStyle = gradient;
      ctx.fill();

      ctx.fillStyle = 'white';
      const lineHeight = size * 0.15;
      const lineWidth = size * 0.6;
      const startX = size * 0.15;
      const startY = size * 0.25;
      
      ctx.fillRect(startX, startY, lineWidth, lineHeight * 0.4);
      ctx.fillRect(startX, startY + lineHeight, lineWidth, lineHeight * 0.4);
      ctx.fillRect(startX, startY + lineHeight * 2, lineWidth * 0.7, lineHeight * 0.4);

      const checkX = size * 0.75;
      const checkY = size * 0.7;
      const checkRadius = size * 0.12;
      
      ctx.beginPath();
      ctx.arc(checkX, checkY, checkRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#fbbf24';
      ctx.fill();

      ctx.beginPath();
      ctx.strokeStyle = 'white';
      ctx.lineWidth = size * 0.03;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.moveTo(checkX - checkRadius * 0.4, checkY);
      ctx.lineTo(checkX - checkRadius * 0.1, checkY + checkRadius * 0.3);
      ctx.lineTo(checkX + checkRadius * 0.4, checkY - checkRadius * 0.3);
      ctx.stroke();

      const outputPath = path.join(iconsDir, `icon${size}.png`);
      const buffer = canvas.toBuffer('image/png');
      fs.writeFileSync(outputPath, buffer);
      console.log(`Generated: ${outputPath}`);
    }

    console.log('All icons generated successfully!');
  } catch (error) {
    console.error('Error generating icons with canvas:', error);
    process.exit(1);
  }
}

generateIcons();
