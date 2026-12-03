Put school photos here. No code to edit.

HOW IT WORKS
------------
Each folder in here is one album on /gallery.

    public/gallery/
      sports-day-2026/
        01-relay-race.jpg
        02-medals.jpg
      graduation-2026/
        01-class-of-2026.jpg

That gives two albums, "Sports day 2026" and "Graduation 2026", with the
photos in file-name order. Numbering the files (01-, 02-, ...) is the easiest
way to control that order.

The album title comes from the folder name: dashes become spaces, and the
first letter is capitalised. The caption under each photo comes from the file
name the same way, with any leading number dropped, so "01-relay-race.jpg"
shows as "Relay race".

ADDING PHOTOS
-------------
1. Make a folder in here, or open an existing one.
2. Copy the photos in.
3. Commit and push. Vercel rebuilds and the album appears.

OPTIONAL: NICER TITLES AND CAPTIONS
-----------------------------------
To set the title, date, description or cover photo of an album, add a file
called album.json inside its folder:

    {
      "title": "Inter-house sports 2026",
      "date": "2026-03-14",
      "description": "A full day of races at the Abule-Egba campus.",
      "cover": "02-medals.jpg"
    }

Everything in it is optional. Albums with a date are listed newest first.

To write your own captions, add captions.json in the same folder:

    {
      "01-relay-race.jpg": "The Year 5 relay team on the home straight",
      "02-medals.jpg": "Medals for the winning house"
    }

Only the photos you list need to be in there; the rest keep the caption taken
from their file name.

PRACTICAL NOTES
---------------
- Keep each photo under about 500 KB. Large phone photos (4-6 MB) make the
  repository heavy. Resizing the longest side to about 2000 pixels is plenty,
  and the site serves smaller versions to phones automatically.
- JPG is best for photographs; PNG and WebP also work.
- Avoid spaces and accents in file and folder names: use dashes.
- A folder whose name starts with "_" or "." is ignored, which is handy for
  photos you are not ready to publish.
- Please make sure you have permission to publish photos of pupils.
