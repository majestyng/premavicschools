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
    default: `${site.name} | ${site.motto}`,
    template: `%s | ${site.name}`,
  },
  description:
    "Premavic Schools offers kindergarten, nursery and primary education at campuses in Abule-Egba, Lagos and Ota, Ogun State. Nurturing role models since 2011.",
  icons: { icon: "/icon.png", apple: "/icon.png" },
  openGraph: {
    title: site.name,
    description: `${site.motto}. Kindergarten, nursery and primary education in Lagos and Ogun.`,
    images: ["/crest.png"],
    type: "website",
  },
};

export const viewport = { themeColor: "#3f3f95" };

// Every page, current and future, renders inside this layout,
// so the header and footer stay identical across the site.
export default function RootLayout({ children }) {
  return (
    <html lang="en-NG" className={`${display.variable} ${body.variable}`}>
      <body>
        <a href="#main" className="skip">Skip to content</a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
