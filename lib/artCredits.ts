// Where the old pictures came from. All of them are out of copyright, and the
// museums and libraries that scanned them give the scans away. The Collection
// page prints this list.
//
// EXTEND HERE: add every picture you bring in, with a link to its record.
// `used` is the files in public/ made from it; the tests check decks and
// boards are all accounted for.

export interface ArtCredit {
  title: string;
  by: string;
  when: string;
  /** Who holds it and shared the scan. */
  from: string;
  href: string;
  used: string[];
}

const cooper = (id: number) => ({ from: "Cooper Hewitt, Smithsonian Design Museum (CC0)", href: `https://collection.cooperhewitt.org/view/objects/asitem/id/${id}` });
const bhl = (item: number) => ({ from: "Biodiversity Heritage Library (public domain)", href: `https://www.biodiversitylibrary.org/item/${item}` });

export const ART_CREDITS: ArtCredit[] = [
  { title: "English pattern court cards", by: "Charles Goodall & Son, redrawn by Adrian Kennard", when: "1800s pattern", from: "@letele/playing-cards (CC0)", href: "https://www.npmjs.com/package/@letele/playing-cards", used: ["/decks/house.webp", "/decks/light-cycle.webp"] },
  { title: "Dickens character game", by: "Unknown maker, England", when: "about 1855", ...cooper(53550), used: ["/decks/dickens.webp"] },
  { title: "A General History of Quadrupeds", by: "Thomas Bewick", when: "1800", ...bhl(82057), used: ["/decks/menagerie.webp", "/engravings/ram.webp", "/engravings/ram-gold.webp", "/engravings/ram-shorn.webp", "/engravings/hare.webp", "/engravings/secret-shear.webp", "/engravings/secret-jeb.webp", "/engravings/secret-overfit.webp"] },
  { title: "History of British Birds", by: "Thomas Bewick", when: "1809", ...bhl(82314), used: ["/decks/menagerie-back.webp", "/engravings/owl.webp", "/engravings/secret-lake.webp"] },
  { title: "Jeu Impérial", by: "B. P. Grimaud, engraved by F. Chardon, Paris", when: "1858", ...cooper(128970), used: ["/decks/imperial.webp"] },
  { title: "Kunstformen der Natur", by: "Ernst Haeckel", when: "1904", ...bhl(104650), used: ["/decks/sea.webp", "/boards/fernery.webp", "/boards/tidepool.webp", "/boards/orchids.webp", "/boards/radiolaria.webp", "/papers/stars.webp", "/papers/ferns.webp"] },
  { title: "Transformation playing cards", by: "E. Le Tellier for Belin, Paris", when: "late 1800s", ...cooper(112815), used: ["/decks/transformation.webp"] },
  { title: "Design for a playing card king", by: "Unknown", when: "1825–50", ...cooper(48757), used: ["/decks/transformation.webp"] },
  { title: "Minchiate cards", by: "Unknown maker, Florence", when: "1600s", ...cooper(17455), used: ["/decks/minchiate.webp"] },
  { title: "Minchiate cards, a second set", by: "Unknown maker, Florence", when: "1600s", ...cooper(17432), used: ["/decks/minchiate.webp"] },
  { title: "Domino paper", by: "Unknown maker", when: "about 1750", ...cooper(43649), used: ["/decks/dickens-back.webp"] },
  { title: "Domino paper", by: "Unknown maker", when: "about 1750", ...cooper(43648), used: ["/decks/minchiate-back.webp"] },
  { title: "Wallpaper", by: "Walter Crane for Jeffrey & Co., London", when: "1875–1900", ...cooper(176340), used: ["/decks/imperial-back.webp"] },
  { title: "Wallpaper", by: "Walter Crane", when: "about 1890", ...cooper(176360), used: ["/decks/transformation-back.webp"] },
  { title: "Domino paper", by: "Unknown maker", when: "1715–25", ...cooper(43656), used: ["/decks/sea-back.webp", "/boards/tiles.webp"] },
  { title: "Peony damask wallpaper", by: "Unknown maker", when: "1875–99", ...cooper(176365), used: ["/boards/damask.webp"] },
  { title: "Domino paper", by: "Unknown maker", when: "1715–25", ...cooper(43653), used: ["/papers/acanthus.webp"] },
  { title: "La Pharmacie", by: "Jacques de Lajoüe, engraved by C.-N. Cochin the elder", when: "1738", ...cooper(26785), used: ["/engravings/secret-chemist.webp"] },
  { title: "Beautiful Leaved Plants", by: "E. J. Lowe and W. Howard", when: "1864", ...bhl(200874), used: ["/plants/snake-plant.webp", "/plants/pothos.webp", "/plants/bonsai.webp", "/plants/monstera.webp", "/plants/fern.webp", "/plants/hanging-philodendron.webp"] },
  { title: "Insecten-Belustigung, volume 2", by: "August Johann Rösel von Rosenhof", when: "1749", ...bhl(215838), used: ["/engravings/beetle.webp", "/engravings/grub.webp", "/engravings/secret-grub.webp"] },
];
