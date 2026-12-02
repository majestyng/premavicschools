import Link from "next/link";

export default function NotFound() {
  return (
    <section className="wrap notfound">
      <h1>We couldn&rsquo;t find that page</h1>
      <p>The page may have moved, or the link might be out of date. Let&rsquo;s get you back on track.</p>
      <Link href="/" className="btn btn-primary">Back to home</Link>
    </section>
  );
}
