// Shrinks a passport photograph in the browser before it is saved, so the
// database only stores a small JPEG (about 20 to 40 KB).

const W = 300;
const H = 375; // 4:5, a passport-style portrait
const LIMIT = 100_000; // characters in the data URL, well under the server's limit

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("The photograph could not be read."));
    reader.readAsDataURL(file);
  });
}

export async function shrinkPhoto(file) {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
    throw new Error("Upload a JPEG, PNG or WebP photograph.");
  }
  if (file.size > 15_000_000) throw new Error("That photograph is over 15 MB. Choose a smaller one.");

  const img = new Image();
  img.src = await readAsDataUrl(file);
  await img.decode();

  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, W, H);

  // Fill the frame, cropping the edges evenly.
  const scale = Math.max(W / img.width, H / img.height);
  const w = img.width * scale;
  const h = img.height * scale;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);

  for (const quality of [0.85, 0.72, 0.6]) {
    const out = canvas.toDataURL("image/jpeg", quality);
    if (out.length <= LIMIT) return out;
  }
  throw new Error("That photograph is too detailed to shrink. Try a simpler photograph.");
}
