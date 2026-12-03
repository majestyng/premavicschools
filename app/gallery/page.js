import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import GalleryView from "@/components/GalleryView";
import { getAlbums } from "@/lib/gallery";
import { site } from "@/lib/site";

export const metadata = {
  title: "Gallery",
  description: `Photos from life at ${site.name}: classrooms, sports, celebrations and more.`,
};

export default function Gallery() {
  const albums = getAlbums();

  return (
    <>
      <section className="page-hero">
        <div className="wrap">
          <p className="crumbs"><Link href="/">Home</Link> / Gallery</p>
          <h1>Life at Premavic</h1>
          <p>
            Lessons, play, celebrations and the everyday moments in between, at our
            Abule-Egba and Ota campuses.
          </p>
        </div>
        <Ribbon below="var(--paper)" />
      </section>

      <section className="section">
        <div className="wrap">
          {albums.length ? (
            <GalleryView albums={albums} />
          ) : (
            <div className="gallery-empty">
              <h2>Photos are on their way</h2>
              <p>
                We&rsquo;re putting together pictures from around the school. In the
                meantime, the best way to see Premavic is in person.
              </p>
              <Link href="/contact#visit" className="btn btn-primary">Book a school visit</Link>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
