import { Fraunces, Hanken_Grotesk } from "next/font/google";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { site } from "@/lib/site";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  axes: ["SOFT", "WONK", "opsz"],
  style: ["normal", "italic"],
  variable: "--font-display",
  display: "swap",
});

const body = Hanken_Grotesk({
  subsets: ["latin"],
  variable: "--font-body",
  display: "swap",
});

export const metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} | Nursery & Primary School in Abule-Egba, Lagos`,
    template: `%s | ${site.name}`,
  },
  description:
    "Premavic Schools offers kindergarten, nursery and primary education at campuses in Abule-Egba, Lagos and Ota, Ogun State. Nurturing role models since 2011.",
  applicationName: site.name,
  keywords: [
    "Premavic Schools",
    "Premavic Schools Lagos",
    "nursery schools in Abule Egba",
    "primary schools in Abule Egba",
    "schools in New Oko Oba",
    "nursery and primary education in Lagos",
    "kindergarten Abule-Egba",
    "private school Ota Ogun State",
  ],
  authors: [{ name: site.name, url: site.url }],
  creator: site.name,
  publisher: site.name,
  alternates: { canonical: "/" },
  icons: { icon: "/icon.png", apple: "/icon.png" },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  openGraph: {
    title: `${site.name} | ${site.motto}`,
    description: `${site.motto}. Kindergarten, nursery and primary education in Lagos and Ogun.`,
    url: site.url,
    siteName: site.name,
    images: [{ url: "/crest.png", width: 419, height: 410, alt: `${site.name} crest` }],
    locale: "en_NG",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: `${site.name} | ${site.motto}`,
    description: `${site.motto}. Kindergarten, nursery and primary education in Lagos and Ogun.`,
    images: ["/crest.png"],
  },
  formatDetection: { telephone: true, address: true, email: true },
};

export const viewport = { themeColor: "#3f3f95" };

// Every page, current and future, renders inside this layout,
// so the header and footer stay identical across the site.
export default function RootLayout({ children }) {
  return (
    <html lang="en-NG" data-scroll-behavior="smooth" className={`${display.variable} ${body.variable}`}>
      <body>
        <a href="#main" className="skip">Skip to content</a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
