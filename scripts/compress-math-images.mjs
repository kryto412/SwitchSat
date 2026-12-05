// Shrinks the images written by crop-math-images.py (16-colour palette).
//   node scripts/compress-math-images.mjs
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const dir = "public/uploads/math-q";
let total = 0;
for (const name of fs.readdirSync(dir)) {
  const file = path.join(dir, name);
  const input = fs.readFileSync(file);
  const output = await sharp(input).png({ palette: true, colours: 16, compressionLevel: 9, effort: 8 }).toBuffer();
  if (output.length < input.length) fs.writeFileSync(file, output);
  total += Math.min(output.length, input.length);
}
console.log(`${(total / 1e6).toFixed(1)} MB`);
