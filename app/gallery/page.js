import Link from "next/link";
import Ribbon from "@/components/Ribbon";
import GalleryView from "@/components/GalleryView";
import GallerySlideshow from "@/components/GallerySlideshow";
import EventDays from "@/components/EventDays";
import { getAlbums, getSlides, EVENT_DAYS } from "@/lib/gallery";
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
  const slides = getSlides();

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

      {slides.length > 0 && (
        <section className="section" aria-labelledby="highlights-title">
          <div className="wrap">
            <div className="section-head">
              <h2 id="highlights-title">Highlights</h2>
              <p>A few moments from around the school. Pause on a photo, or scroll through them all.</p>
            </div>
            <GallerySlideshow slides={slides} />
          </div>
        </section>
      )}

      <section className="section section-wash" aria-labelledby="event-days-title">
        <div className="wrap">
          <div className="section-head">
            <h2 id="event-days-title">Event days</h2>
            <p>Choose an event day to see its photos.</p>
          </div>
          <EventDays days={EVENT_DAYS} />
        </div>
      </section>

      {albums.length > 0 ? (
        <section className="section">
          <div className="wrap">
            <GalleryView albums={albums} />
          </div>
        </section>
      ) : slides.length === 0 && (
        <section className="section">
          <div className="wrap">
            <div className="gallery-empty">
              <h2>Photos are on their way</h2>
              <p>
                We&rsquo;re putting together pictures from around the school. In the
                meantime, the best way to see Premavic is in person.
              </p>
              <Link href="/contact#visit" className="btn btn-primary">Book a school visit</Link>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
