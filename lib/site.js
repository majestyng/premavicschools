// Single source of truth for school details.
// Edit here and every page, the header and the footer update together.

export const site = {
  name: "Premavic Schools",
  motto: "Nurturing Role Models",
  tagline: "A quintessence of academic excellence",
  founded: 2011,
  url: "https://premavicschools.edu.ng",
  email: "info@premavicschools.edu.ng",
  phones: ["08023967089", "08067447702", "09063577833", "08182003571"],
  stages: ["Kindergarten", "Nursery", "Primary"],
  campuses: [
    {
      id: "lagos",
      state: "Lagos",
      name: "Abule-Egba campus",
      lines: ["6, Sola Martins Street", "New Oko Oba, Abule-Egba", "Lagos"],
      mapQuery: "6 Sola Martins Street, New Oko Oba, Abule-Egba, Lagos",
    },
    {
      id: "ogun",
      state: "Ogun",
      name: "Ota campus",
      lines: ["13–15, Premavic Street", "Ijaba-Powerline, Iyesi", "Ota, Ogun State"],
      mapQuery: "13-15 Premavic Street, Ijaba-Powerline, Iyesi, Ota, Ogun",
    },
  ],
  nav: [
    { href: "/", label: "Home" },
    { href: "/about", label: "About us" },
    { href: "/programmes", label: "Programmes" },
    { href: "/admissions", label: "Admissions" },
    { href: "/gallery", label: "Gallery" },
    { href: "/contact", label: "Contact" },
  ],
  developer: { name: "Majesty", url: "https://majolat2000.vercel.app/" },
};

export const yearsOpen = () => new Date().getFullYear() - site.founded;

// "08023967089" -> "tel:+2348023967089"
export const telHref = (n) => `tel:+234${n.replace(/^0/, "")}`;

// "08023967089" -> "0802 396 7089"
export const formatPhone = (n) => n.replace(/^(\d{4})(\d{3})(\d{4})$/, "$1 $2 $3");

export const mapHref = (q) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
