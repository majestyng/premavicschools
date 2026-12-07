// Reads the gallery from the folder, at build time.
//
//   public/gallery/
//     sports-day-2026/          <- one folder = one album
//       album.json              <- optional: { "title", "date", "description", "cover" }
//       01-relay-race.jpg       <- photos, shown in file-name order
//       02-medals.jpg
//       captions.json           <- optional: { "01-relay-race.jpg": "The Year 5 relay" }
//
// Nothing else to edit: add a folder or a photo, push, and Vercel rebuilds
// the page. Without album.json the title comes from the folder name
// ("sports-day-2026" -> "Sports day 2026") and the first photo is the cover.

import "server-only";
import fs from "node:fs";
import path from "node:path";
import imageSize from "image-size";

const ROOT = path.join(process.cwd(), "public", "gallery");
const IMAGE = /\.(jpe?g|png|webp|avif|gif)$/i;

function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return null;
  }
}

/** "sports-day-2026" -> "Sports day 2026" */
function titleFromFolder(name) {
  const words = name.replace(/^\d+[-_ ]+(?=\D)/, "").replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** "01-relay-race.jpg" -> "Relay race" */
function captionFromFile(name) {
  const base = name.replace(IMAGE, "").replace(/^\d+[-_ ]*/, "").replace(/[-_]+/g, " ").trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : "";
}

function dimensions(file) {
  try {
    const { width, height, orientation } = imageSize(fs.readFileSync(file));
    // Phone photos are often stored sideways with an EXIF rotation flag.
    return orientation >= 5 ? { width: height, height: width } : { width, height };
  } catch {
    return { width: 1200, height: 900 };
  }
}

/** Photos placed loose in public/gallery/ (e.g. IMG1.jpg), in file-name order, for the slideshow. */
export function getSlides() {
  if (!fs.existsSync(ROOT)) return [];

  return fs
    .readdirSync(ROOT, { withFileTypes: true })
    .filter((f) => f.isFile() && IMAGE.test(f.name) && !f.name.startsWith("."))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))
    .map((f, i) => ({
      src: `/gallery/${encodeURIComponent(f.name)}`,
      alt: `Premavic Schools photo ${i + 1}`,
      ...dimensions(path.join(ROOT, f.name)),
    }));
}

// Event days shown under the slideshow. Photos for a day will appear here once
// they are added; until then the day opens to an empty panel.
export const EVENT_DAYS = [
  { id: "sports-day", title: "Sports day", date: null },
  { id: "cultural-day", title: "Cultural day", date: null },
  { id: "graduation-day", title: "Graduation day", date: null },
];

export function getAlbums() {
  if (!fs.existsSync(ROOT)) return [];

  return fs
    .readdirSync(ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith(".") && !d.name.startsWith("_"))
    .map((d) => {
      const dir = path.join(ROOT, d.name);
      const meta = readJson(path.join(dir, "album.json")) || {};
      const captions = readJson(path.join(dir, "captions.json")) || {};

      const photos = fs
        .readdirSync(dir)
        .filter((f) => IMAGE.test(f) && !f.startsWith("."))
        .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
        .map((f) => ({
          src: `/gallery/${encodeURIComponent(d.name)}/${encodeURIComponent(f)}`,
          file: f,
          caption: captions[f] ?? captionFromFile(f),
          ...dimensions(path.join(dir, f)),
        }));

      const cover = photos.find((p) => p.file === meta.cover) || photos[0] || null;

      return {
        id: d.name,
        title: meta.title || titleFromFolder(d.name),
        date: meta.date || null,
        description: meta.description || "",
        cover,
        photos,
      };
    })
    .filter((a) => a.photos.length > 0)
    // Newest first when dated; undated albums after, by name.
    .sort((a, b) => {
      if (a.date && b.date) return b.date.localeCompare(a.date);
      if (a.date) return -1;
      if (b.date) return 1;
      return a.title.localeCompare(b.title);
    });
}
