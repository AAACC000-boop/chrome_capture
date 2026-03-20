const fs = require('fs');
const path = require('path');

function copyFile(src, dest) {
  const destDir = path.dirname(dest);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }
  fs.copyFileSync(src, dest);
}

function copyDir(src, dest) {
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }

  const items = fs.readdirSync(src);
  items.forEach(item => {
    const srcPath = path.join(src, item);
    const destPath = path.join(dest, item);

    if (fs.statSync(srcPath).isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      copyFile(srcPath, destPath);
    }
  });
}

// Copy HTML files
const htmlFiles = fs.readdirSync('src').filter(f => f.endsWith('.html'));
htmlFiles.forEach(f => {
  copyFile(path.join('src', f), path.join('dist', f));
});

// Copy manifest.json
copyFile('src/manifest.json', 'dist/manifest.json');

// Copy icons
copyDir('src/icons', 'dist/icons');

console.log('Files copied successfully!');
