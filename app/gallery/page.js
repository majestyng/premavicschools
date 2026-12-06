import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import GalleryView from "@/components/GalleryView";
import { getAlbums } from "@/lib/gallery";
import { site } from "@/lib/site";
import StructuredData from "@/components/StructuredData";
import { pageMeta } from "@/lib/seo";

export const metadata = pageMeta({
  path: "/gallery",
  title: "Gallery",
  description:
    "Photos from life at Premavic Schools: classrooms, sports, celebrations and everyday moments at our Abule-Egba, Lagos and Ota, Ogun State campuses.",
  keywords: ["Premavic Schools gallery", "school photos Abule Egba", "school activities Lagos"],
});

export default function Gallery() {
  const albums = getAlbums();

  return (
    <>
      <StructuredData
        path="/gallery"
        name="Gallery"
        description={metadata.description}
        trail={[{ name: "Gallery", path: "/gallery" }]}
      />
      <section className="page-hero">
        <div className="wrap">
          <nav className="crumbs" aria-label="Breadcrumb"><Link href="/">Home</Link> / <span aria-current="page">Gallery</span></nav>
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
