// Service templates: the shape of each printing product (what the client chooses, how it's measured and priced).
// Printopia defines them; a printer picks one and sets its own prices. The structure follows how print products are
// commonly sold online in Kenya (studied from public catalogues); names, descriptions and lists here are our own, and
// no prices or other data were copied.
//
// Ids are made from labels (slug), so changing a label changes its id. Once printers use a template, keep ids stable:
// to rename an option, give it the old id explicitly with opt("old-id", "New label").
// Shared by the browser and the server: no server-only imports.

export type Kind = "options" | "area" | "book" | "box" | "apparel";
export type Role =
  | "variant" // sets the price: the printer prices each combination of variant options
  | "addon" // an extra with its own surcharge per piece (or per copy); 0 = free, empty = not offered
  | "areaAddon" // area: an extra charged per m² (or ft²) of the piece, e.g. sticker pasting or installation
  | "choice" // a free choice (colours, file format): offered or not, no price
  | "sizes" // apparel: the client enters a quantity per size; optional surcharge per size
  | "page"; // book: priced per page (black & white and colour)
export type OptionDef = { id: string; label: string };
export type GroupDef = { id: string; label: string; role: Role; options: OptionDef[] };
export type AreaUnit = "m" | "cm" | "in" | "ft";
export type Template = {
  id: string;
  name: string;
  /** A printing category slug from lib/categories.ts, for browsing. */
  category: string;
  description: string;
  kind: Kind;
  groups: GroupDef[];
  /** Suggested quantity rules; each printer can change them. runs: fixed print runs printers may price. */
  quantity: { min: number; max?: number; step?: number; runs?: number[] };
  /** area: width × height within limits, in this unit. Prices are per m² (m, cm) or per ft² (ft, in). */
  area?: { unit: AreaUnit; minW: number; maxW: number; minH: number; maxH: number };
  /** book: number of pages and black & white or colour. */
  book?: { minPages: number; maxPages: number; pageStep: number };
  /** box: length × width × height in cm, priced per m² of the flat sheet (glue flap and tuck flaps added). */
  box?: { glueFlapCm: number; tuckFlapCm: number; maxSheetW: number; maxSheetH: number };
  /** Artwork: the client uploads it or asks the printer for design (default), or none is needed (a design service). */
  artwork?: "none";
  requirements?: string;
};

const slug = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
export const opt = (id: string, label: string): OptionDef => ({ id, label });
const opts = (list: (string | OptionDef)[]) => list.map((x) => (typeof x === "string" ? { id: slug(x), label: x } : x));
const g = (role: Role) => (label: string, list: (string | OptionDef)[], id = slug(label)): GroupDef => ({ id, label, role, options: opts(list) });
const variant = g("variant"), addon = g("addon"), areaAddon = g("areaAddon"), choice = g("choice"), sizes = g("sizes"), page = g("page");

// Common option lists.
const SIDES = ["Single-sided", "Double-sided"];
const LAMINATION = ["No lamination", "Matt lamination", "Gloss lamination"];
const ISO = (...s: string[]) => s.map((x) => `${x} size`);
const COLOURS = ["White", "Black", "Red", "Royal blue", "Navy blue", "Sky blue", "Green", "Yellow", "Orange", "Maroon", "Pink", "Purple", "Grey", "Beige"];
const ADULT = ["XS", "S", "M", "L", "XL", "XXL", "3XL"];
const KIDS = ["2 years", "3–4 years", "5–6 years", "7–8 years", "9–10 years", "11–12 years"];
const ART_PAPER = (...gsm: number[]) => gsm.map((n) => `Art paper ${n} gsm`);
const RUNS_SMALL = [50, 100, 200, 500, 1000, 2000];

export const TEMPLATES: Template[] = [
  // ---- Marketing print ------------------------------------------------------------------------------------------
  { id: "flyers", name: "Flyers", category: "commercial", kind: "options", description: "Flyers and leaflets in standard sizes, single or double-sided, on the paper you choose.",
    groups: [variant("Size", ISO("A6", "A5", "A4")), variant("Printed sides", SIDES), addon("Paper", ART_PAPER(130, 150, 170, 200))], quantity: { min: 50, max: 5000, runs: [50, 100, 200, 500, 1000, 2000, 3000] } },
  { id: "brochures", name: "Brochures", category: "commercial", kind: "options", description: "Folded brochures with a choice of paper weight and lamination.",
    groups: [variant("Size", ["A4 folded", "A3 folded"]), addon("Paper", ART_PAPER(150, 170, 200)), addon("Lamination", LAMINATION)], quantity: { min: 50 } },
  { id: "posters", name: "Posters", category: "commercial", kind: "options", description: "Posters from A3 to A0 on paper or PVC, from a single copy to large runs.",
    groups: [variant("Size", ISO("A3", "A2", "A1", "A0")), variant("Material", ["Art paper", "Satin PVC"])], quantity: { min: 1, runs: [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000] } },
  { id: "postcards", name: "Postcards", category: "commercial", kind: "options", description: "Postcards on card or board with optional lamination.",
    groups: [variant("Size", ISO("A6", "A5")), variant("Card", ["Art card 300 gsm", "Ivory board 300 gsm"]), addon("Lamination", [...LAMINATION, "Velvet lamination"])], quantity: { min: 50, max: 1000 } },
  { id: "bookmarks", name: "Bookmarks", category: "commercial", kind: "options", description: "Printed bookmarks with a gloss or matt finish.",
    groups: [variant("Size", ["4 × 1.5 in", "6 × 2 in"]), addon("Finish", ["Gloss", "Matt"])], quantity: { min: 1 } },
  { id: "tent-cards", name: "Tent cards", category: "commercial", kind: "options", description: "Folded table tent cards for restaurants, events and counters.",
    groups: [variant("Size", ["A6 size", "DL size (21 × 9 cm)", "A5 size"]), addon("Finish", ["Matt", "Gloss"])], quantity: { min: 10, max: 200 } },
  { id: "gift-vouchers", name: "Gift vouchers", category: "commercial", kind: "options", description: "Printed gift vouchers on card.",
    groups: [variant("Size", ["A6 size", "DL size"]), addon("Card", ["Art card 300 gsm"])], quantity: { min: 1 } },

  // ---- Business stationery --------------------------------------------------------------------------------------
  { id: "business-cards", name: "Business cards", category: "stationery", kind: "options", description: "Business cards with lamination and corner options, in standard runs.",
    groups: [variant("Printed sides", SIDES), addon("Lamination", ["No lamination", "Gloss", "Matt", "Velvet", "Frost"]), addon("Corners", ["Square corners", "Rounded corners"])], quantity: { min: 100, max: 2000, runs: [100, 200, 500, 1000, 2000] } },
  { id: "spot-uv-business-cards", name: "Spot UV business cards", category: "stationery", kind: "options", description: "Premium business cards with a raised spot UV finish.",
    groups: [variant("Card", ["Art card 250 gsm", "Art card 300 gsm"]), addon("Corners", ["Square corners", "Rounded corners"])], quantity: { min: 200, max: 1000 } },
  { id: "letterheads", name: "Letterheads", category: "stationery", kind: "options", description: "Company letterheads on standard or premium paper.",
    groups: [variant("Paper", ["White bond paper", "White conqueror paper", "Cream conqueror paper"])], quantity: { min: 50, max: 2000, runs: RUNS_SMALL } },
  { id: "envelopes", name: "Envelopes", category: "stationery", kind: "options", description: "Printed envelopes in common sizes.",
    groups: [variant("Size", ["DL size", "A5 size", "C4 size (A4)"]), choice("Envelope colour", ["White", "Brown"])], quantity: { min: 50, max: 2000, runs: RUNS_SMALL } },
  { id: "receipt-books", name: "Receipt and invoice books", category: "stationery", kind: "options", description: "Numbered carbonless receipt, invoice and delivery books.",
    groups: [variant("Size", ISO("A6", "A5", "A4")), variant("Copies", ["Duplicate", "Triplicate"]), choice("Paper colours", ["White & blue", "White & yellow", "White & green", "White & pink"])], quantity: { min: 5, max: 200 } },
  { id: "presentation-folders", name: "Presentation folders", category: "stationery", kind: "options", description: "A4 presentation folders with pockets and lamination.",
    groups: [variant("Pockets", ["One side", "Both sides"]), addon("Lamination", ["Gloss lamination", "Matt lamination"])], quantity: { min: 30, max: 2000 } },
  { id: "certificates", name: "Certificates", category: "stationery", kind: "options", description: "Certificates on card, ivory or textured paper.",
    groups: [variant("Size", ISO("A4", "A5")), variant("Paper", ["Art card", "Ivory paper", "Silk paper"])], quantity: { min: 1 } },
  { id: "invitation-cards", name: "Invitation and greeting cards", category: "stationery", kind: "options", description: "Invitations, greeting and announcement cards.",
    groups: [variant("Size", ISO("A6", "A5"))], quantity: { min: 1 } },
  { id: "wedding-cards", name: "Wedding cards", category: "stationery", kind: "options", description: "Laser-cut or die-cut wedding cards with optional ribbon.",
    groups: [variant("Cut", ["Laser cut", "Die cut"]), variant("Paper", ["Silk", "Silk with glitter"]), addon("Finishing", ["Without ribbon", "With ribbon"])], quantity: { min: 20, runs: [20, 50, 100, 200, 500] } },
  { id: "calendars", name: "Calendars", category: "stationery", kind: "options", description: "Wall and desk calendars with your choice of number of leaves.",
    groups: [variant("Type", ["Wall calendar", "Desk calendar"]), variant("Size", ISO("A5", "A3", "A2")), addon("Leaves", ["1 leaf", "2 leaves", "3 leaves", "4 leaves", "6 leaves", "7 leaves", "13 leaves"])], quantity: { min: 1 } },
  { id: "diaries", name: "Branded diaries", category: "stationery", kind: "options", description: "Dated diaries branded with your logo.",
    groups: [variant("Size", ["A5 size", "B5 size", "A4 size"])], quantity: { min: 1 } },
  { id: "notebooks", name: "Branded notebooks", category: "stationery", kind: "options", description: "Notebooks with printed covers.",
    groups: [variant("Size", ISO("A5", "A4")), variant("Cover", ["Hard cover", "Cover board 250 gsm"]), variant("Sheets", ["70 sheets", "100 sheets"])], quantity: { min: 10 } },
  { id: "fabric-notebooks", name: "Fabric-cover notebooks", category: "stationery", kind: "options", description: "Notebooks covered in printed fabric such as kitenge.",
    groups: [variant("Size", ISO("A5", "A4")), variant("Sheets", ["70 sheets", "100 sheets"])], quantity: { min: 1 } },
  { id: "journals", name: "Journals and planners", category: "stationery", kind: "options", description: "Custom journals and planners.",
    groups: [variant("Size", ["A5 size", "B5 size"]), variant("Cover", ["Soft cover", "Hard cover"])], quantity: { min: 1 } },

  // ---- Books and documents (priced per page) --------------------------------------------------------------------
  { id: "books", name: "Book printing", category: "books", kind: "book", description: "Books, manuals and reports in A and trade sizes, black & white, colour or mixed, with the binding and cover you choose.",
    groups: [page("Size", [...ISO("A6", "A5", "B5", "A4"), "5 × 8 in", "5.5 × 8.5 in", "Trade (6 × 9 in)", "7 × 10 in", "Letter (8.5 × 11 in)"]),
      page("Inner paper", ["Bond paper 80 gsm", "Art paper", "Cream book paper 70 gsm", "Bond paper 100 gsm", "Matt art paper 115 gsm"]),
      addon("Cover", ["Art card 250 gsm", "Art card 300 gsm", "Art card 350 gsm"]), addon("Cover finish", LAMINATION),
      addon("Binding", ["Saddle stitch (staples)", "Perfect binding", "Case binding (hardback)", "Wire binding", "Sewn and perfect bound"]),
      choice("Orientation", ["Portrait", "Landscape"])],
    book: { minPages: 8, maxPages: 800, pageStep: 2 }, quantity: { min: 1 },
    requirements: "Print-ready PDF, one page per page (not spreads), 3 mm bleed, fonts embedded, images at 300 dpi. Saddle stitch suits up to about 64 pages, in multiples of 4. Send the cover as a separate file with the spine width your printer gives you." },
  { id: "booklets", name: "Booklet and magazine printing", category: "books", kind: "book", description: "Magazines, booklets and newsletters on art paper with a self or card cover.",
    groups: [page("Size", ISO("A5", "A4")), page("Inner paper", ART_PAPER(115, 130, 150, 170)), addon("Cover", ["Art card 300 gsm", "Art card 250 gsm", "Art paper 200 gsm", "Art paper 170 gsm", "Self cover (same as inside)"]),
      addon("Cover finish", LAMINATION), addon("Binding", ["Saddle stitch (staples)", "Perfect binding"])],
    book: { minPages: 8, maxPages: 200, pageStep: 4 }, quantity: { min: 1 },
    requirements: "Print-ready PDF in page order, 3 mm bleed, CMYK. Page count in multiples of 4 for saddle stitch." },
  { id: "catalogues", name: "Catalogues and company profiles", category: "books", kind: "book", description: "Product catalogues, company profiles and annual reports in colour on coated paper.",
    groups: [page("Size", [...ISO("A5", "A4"), "Square (21 × 21 cm)"]), page("Inner paper", ART_PAPER(130, 150, 170, 200)),
      addon("Cover", ["Art card 250 gsm", "Art card 300 gsm", "Art card 350 gsm", "Self cover (same as inside)"]), addon("Cover finish", [...LAMINATION, "Spot UV"]),
      addon("Binding", ["Saddle stitch (staples)", "Perfect binding", "Wire binding"]), choice("Orientation", ["Portrait", "Landscape"])],
    book: { minPages: 8, maxPages: 240, pageStep: 4 }, quantity: { min: 1 },
    requirements: "Print-ready PDF, 3 mm bleed, CMYK, images at 300 dpi." },
  { id: "multipage-brochures", name: "Multi-page brochures", category: "books", kind: "book", description: "Stapled brochures of 8 pages or more, for products, schools, events and tourism.",
    groups: [page("Size", ISO("A5", "A4", "DL")), page("Paper", ART_PAPER(130, 150, 170)), addon("Cover", ["Self cover (same as inside)", "Art card 250 gsm", "Art card 300 gsm"]), addon("Cover finish", LAMINATION), addon("Binding", ["Saddle stitch (staples)"])],
    book: { minPages: 8, maxPages: 48, pageStep: 4 }, quantity: { min: 10 } },
  { id: "programmes", name: "Event and funeral programmes", category: "books", kind: "book", description: "Stapled programmes for funerals, weddings and events.",
    groups: [page("Size", ISO("A5", "A4")), page("Inner paper", ART_PAPER(150, 170, 200)), addon("Cover", ART_PAPER(200, 250)), addon("Binding", ["Saddle stitch (staples)"])],
    book: { minPages: 4, maxPages: 64, pageStep: 4 }, quantity: { min: 1 } },
  { id: "menus", name: "Menus", category: "books", kind: "book", description: "Restaurant and hotel menus on heavy card.",
    groups: [page("Size", ISO("A5", "A4")), page("Card", ["Art card 250 gsm", "Art card 300 gsm"]), addon("Binding", ["No binding", "Wire binding"])],
    book: { minPages: 1, maxPages: 40, pageStep: 1 }, quantity: { min: 5, max: 100 } },
  { id: "documents", name: "Document printing and binding", category: "books", kind: "book", description: "Reports, proposals and tender documents, printed and bound.",
    groups: [page("Size", ISO("A4", "A5")), page("Paper", ["Bond paper 80 gsm", "Art paper"]), addon("Cover", ["No cover", "Printed card cover", "Clear front, card back"]), addon("Binding", ["No binding", "Spiral binding", "Wire binding", "Perfect binding"])],
    book: { minPages: 1, maxPages: 500, pageStep: 1 }, quantity: { min: 1 } },

  // ---- Banners, signs and displays ------------------------------------------------------------------------------
  { id: "banners", name: "Banner printing", category: "signage", kind: "area", description: "Banners printed to your size, with finishing for hanging.",
    groups: [variant("Material", ["Flex banner", "Satin banner", "Backlit banner", "Mesh banner"]), addon("Finishing", ["No finishing", "Eyelets", "Pole pockets", "Welded hem"]), areaAddon("Installation", ["No installation", "Hanging and installation"])],
    area: { unit: "m", minW: 0.5, maxW: 30, minH: 0.5, maxH: 3.2 }, quantity: { min: 1, max: 20 } },
  { id: "roll-up-banners", name: "Roll-up banners", category: "signage", kind: "options", description: "Roll-up banner stands with printed graphic and carry bag.",
    groups: [variant("Base", ["Narrow base", "Broad base"])], quantity: { min: 1, max: 50, runs: [1, 2, 3, 4, 5, 10] } },
  { id: "x-banners", name: "X-banners", category: "signage", kind: "options", description: "Lightweight X-frame banner stands.", groups: [], quantity: { min: 1, max: 20 } },
  { id: "l-banners", name: "L-banner stands", category: "signage", kind: "options", description: "L-shaped banner stands.",
    groups: [variant("Size", ["80 × 200 cm"]), variant("Material", ["Satin", "PVC"])], quantity: { min: 1 } },
  { id: "s-banners", name: "S-banners", category: "signage", kind: "options", description: "Curved S-shaped fabric banner stands.",
    groups: [variant("Size", ["85 × 200 cm"])], quantity: { min: 1 } },
  { id: "door-frame-banners", name: "Door-frame banners", category: "signage", kind: "options", description: "Door-frame banner stands.", groups: [], quantity: { min: 1, max: 20 } },
  { id: "popup-banners", name: "Pop-up banners", category: "signage", kind: "options", description: "Spring pop-up banners for events.",
    groups: [variant("Orientation", ["Horizontal", "Vertical"])], quantity: { min: 1 } },
  { id: "table-rollups", name: "Table-top roll-ups", category: "signage", kind: "options", description: "Mini roll-up banners for desks and counters.",
    groups: [variant("Size", ISO("A4", "A3"))], quantity: { min: 1 } },
  { id: "teardrop-banners", name: "Teardrop banners", category: "signage", kind: "options", description: "Teardrop flags with pole and base.",
    groups: [variant("Height", ["3.5 m", "4.5 m"])], quantity: { min: 1 } },
  { id: "telescopic-banners", name: "Telescopic (feather) banners", category: "signage", kind: "options", description: "Telescopic feather flags with pole and base.",
    groups: [variant("Height", ["3.5 m", "4.5 m"])], quantity: { min: 1 } },
  { id: "backdrops", name: "Backdrop banners", category: "signage", kind: "options", description: "Adjustable backdrop stands with printed banner.",
    groups: [variant("Size", ["2 × 2 m", "3 × 2.25 m"])], quantity: { min: 1 } },
  { id: "media-walls", name: "Media walls", category: "signage", kind: "options", description: "Event media walls in banner or fabric.",
    groups: [variant("Size", ["2 × 2 m", "3 × 2.25 m", "3.78 × 2.25 m"]), variant("Material", ["Banner material", "Fabric"])], quantity: { min: 1 } },
  { id: "brochure-stands", name: "Brochure stands", category: "signage", kind: "options", description: "Folding brochure and catalogue display stands.",
    groups: [variant("Finish", ["Aluminium", "Black"])], quantity: { min: 1 } },
  { id: "flags", name: "Flags", category: "signage", kind: "area", description: "Printed flags to your size.",
    groups: [], area: { unit: "m", minW: 0.3, maxW: 3, minH: 0.2, maxH: 2 }, quantity: { min: 1 } },
  { id: "table-cloths", name: "Printed table cloths", category: "signage", kind: "area", description: "Branded table cloths and covers.",
    groups: [], area: { unit: "m", minW: 1, maxW: 3, minH: 1, maxH: 2.5 }, quantity: { min: 1, max: 20 } },
  { id: "rigid-signs", name: "Rigid sign boards", category: "signage", kind: "area", description: "Printed sign boards cut to size.",
    groups: [variant("Board", ["PVC foam (Forex)", "Aluminium composite (ACP)", "Correx"]), areaAddon("Installation", ["No installation", "Mounting and installation"])], area: { unit: "ft", minW: 1, maxW: 8, minH: 1, maxH: 4 }, quantity: { min: 1, max: 50 } },
  { id: "3d-signs", name: "3D and illuminated signs", category: "signage", kind: "area", description: "Raised-letter and illuminated signs, priced by size.",
    groups: [variant("Lighting", ["Non-lit", "Illuminated"])], area: { unit: "m", minW: 0.5, maxW: 8, minH: 0.3, maxH: 1.5 }, quantity: { min: 1, max: 12 } },
  { id: "door-plates", name: "Door plates and plaques", category: "signage", kind: "options", description: "Engraved door signs and plaques.",
    groups: [variant("Size", ["12 × 4 in", "24 × 5 in"]), variant("Material", ["Engraving sheet", "Aluminium composite"]), choice("Colour", ["Silver", "Gold"])], quantity: { min: 1 } },
  { id: "selfie-frames", name: "Selfie frames", category: "signage", kind: "options", description: "Printed photo-booth frames for events.",
    groups: [variant("Size", ["18 × 24 in", "24 × 36 in", "36 × 46 in"]), variant("Board", ["4 mm PVC (bendable)", "10 mm Celuka (rigid)"])], quantity: { min: 1 } },
  { id: "wheel-covers", name: "Spare wheel covers", category: "signage", kind: "options", description: "Printed spare wheel covers.", groups: [], quantity: { min: 1, max: 100 } },
  { id: "car-magnets", name: "Car magnets", category: "signage", kind: "options", description: "Removable magnetic vehicle signs.",
    groups: [variant("Size", ISO("A4", "A3"))], quantity: { min: 1 } },

  // ---- Stickers and labels --------------------------------------------------------------------------------------
  { id: "product-labels", name: "Product labels and stickers", category: "labels", kind: "area", description: "Labels cut to your size on paper or clear material.",
    groups: [addon("Material", ["Paper sticker", "Clear sticker", "Waterproof (PP)"]), addon("Shape", ["Square or rectangle", "Die cut (round or custom)"])],
    area: { unit: "cm", minW: 2, maxW: 42, minH: 2, maxH: 30 }, quantity: { min: 100 } },
  { id: "vinyl-stickers", name: "Vinyl stickers", category: "labels", kind: "area", description: "Large vinyl stickers for walls, windows and boards.",
    groups: [addon("Cutting", ["No cutting", "Contour (die) cut"]), areaAddon("Pasting", ["No pasting (collect)", "Pasting on site"])], area: { unit: "m", minW: 0.3, maxW: 20, minH: 0.3, maxH: 1.5 }, quantity: { min: 1, max: 20 } },
  { id: "car-stickers", name: "Car stickers", category: "labels", kind: "area", description: "Vehicle decals cut to size.",
    groups: [areaAddon("Pasting", ["No pasting (collect)", "Pasting on the vehicle"])], area: { unit: "in", minW: 4, maxW: 48, minH: 4, maxH: 48 }, quantity: { min: 1 } },
  { id: "floor-stickers", name: "Floor stickers", category: "labels", kind: "options", description: "Anti-slip printed floor graphics.",
    groups: [variant("Size", ["30 cm", "60 cm", "90 cm"])], quantity: { min: 1 } },
  { id: "reflective-stickers", name: "Reflective stickers", category: "labels", kind: "area", description: "Reflective (honeycomb) stickers for vehicles and signs.",
    groups: [areaAddon("Pasting", ["No pasting (collect)", "Pasting on site"])], area: { unit: "m", minW: 0.1, maxW: 10, minH: 0.1, maxH: 1.2 }, quantity: { min: 1 } },

  // ---- Packaging ------------------------------------------------------------------------------------------------
  { id: "boxes", name: "Printed boxes", category: "packaging", kind: "box", description: "Custom printed boxes made to your length, width and height.",
    groups: [variant("Board", ["Art card 300 gsm", "Duplex board", "Kraft board"]), addon("Finishing", ["Standard", "Die cut window", "Lamination"])],
    box: { glueFlapCm: 2, tuckFlapCm: 2.5, maxSheetW: 70, maxSheetH: 100 }, quantity: { min: 100 } },
  { id: "kraft-bags", name: "Paper and kraft bags", category: "packaging", kind: "options", description: "Branded paper carrier bags.",
    groups: [variant("Size", ISO("A4", "A3")), choice("Colour", ["Kraft brown", "Black", "White"])], quantity: { min: 50, max: 5000 } },
  { id: "jute-bags", name: "Jute bags", category: "packaging", kind: "options", description: "Branded jute shopping bags.",
    groups: [variant("Size", ISO("A4", "A3")), variant("Printed sides", ["One side", "Both sides"])], quantity: { min: 1 } },
  { id: "tote-bags", name: "Tote bags", category: "packaging", kind: "options", description: "Branded cotton and canvas tote bags.",
    groups: [variant("Material", ["Cotton", "Canvas"]), choice("Colour", ["White", "Cream", "Beige", "Yellow", "Orange", "Black"])], quantity: { min: 1 } },
  { id: "drawstring-bags", name: "Drawstring bags", category: "packaging", kind: "options", description: "Branded drawstring bags.", groups: [], quantity: { min: 5, max: 200 } },

  // ---- Clothing (quantity per size) -----------------------------------------------------------------------------
  { id: "tshirts", name: "T-shirt printing", category: "textiles", kind: "apparel", description: "Printed round-neck T-shirts. Enter how many you need in each size.",
    groups: [variant("Print", ["Text or one colour", "Full-colour image"]), variant("Print position", ["Front", "Back", "Front and back"]), choice("Colour", COLOURS), sizes("Sizes", [...KIDS, ...ADULT])], quantity: { min: 1 } },
  { id: "vneck-tshirts", name: "V-neck T-shirts", category: "textiles", kind: "apparel", description: "Printed V-neck T-shirts.",
    groups: [variant("Print", ["Text or one colour", "Full-colour image"]), choice("Colour", COLOURS), sizes("Sizes", ADULT)], quantity: { min: 1, max: 100 } },
  { id: "plain-tshirts", name: "Plain T-shirts", category: "textiles", kind: "apparel", description: "Blank cotton T-shirts, no printing.",
    groups: [choice("Colour", COLOURS), sizes("Sizes", [...KIDS, ...ADULT])], quantity: { min: 1, max: 1000 } },
  { id: "polo-shirts", name: "Polo shirts", category: "textiles", kind: "apparel", description: "Branded polo shirts, printed or embroidered.",
    groups: [variant("Branding", ["Printed", "Embroidered"]), choice("Colour", COLOURS), sizes("Sizes", ADULT)], quantity: { min: 1, max: 2000 } },
  { id: "hoodies", name: "Hoodies", category: "textiles", kind: "apparel", description: "Branded hoodies.",
    groups: [variant("Print position", ["Front", "Back", "Front and back"]), choice("Colour", COLOURS), sizes("Sizes", ["S", "M", "L", "XL", "XXL"])], quantity: { min: 1 } },
  { id: "jerseys", name: "Sports jerseys", category: "textiles", kind: "apparel", description: "Team and club jerseys with names and numbers.",
    groups: [sizes("Sizes", [...KIDS, ...ADULT])], quantity: { min: 1 } },
  { id: "reflector-jackets", name: "Reflector jackets", category: "textiles", kind: "options", description: "Branded high-visibility vests.",
    groups: [variant("Type", ["Without pockets", "With pockets"]), choice("Colour", ["Green", "Orange", "Green with black", "Orange with black"])], quantity: { min: 5, max: 5000 } },
  { id: "aprons", name: "Aprons", category: "textiles", kind: "options", description: "Branded aprons.",
    groups: [variant("Print", ["One colour", "Full colour"]), choice("Colour", ["Black", "Blue", "Orange", "Yellow", "Red", "Purple", "Green", "White", "Pink", "Maroon"])], quantity: { min: 1 } },
  { id: "caps", name: "Caps", category: "textiles", kind: "options", description: "Branded caps, printed or embroidered.",
    groups: [variant("Branding", ["Vinyl print", "Embroidery"]), choice("Colour", COLOURS)], quantity: { min: 1 } },

  // ---- Promotional items ----------------------------------------------------------------------------------------
  { id: "mugs", name: "Branded mugs", category: "promotional", kind: "options", description: "Printed mugs in several styles.",
    groups: [variant("Type", ["Standard white", "Magic (colour change)", "Latte", "Two-tone", "Gold or silver", "Enamel"])], quantity: { min: 1, max: 1000, runs: [1, 2, 5, 10, 20, 50, 100, 250] } },
  { id: "travel-mugs", name: "Travel mugs", category: "promotional", kind: "options", description: "Branded thermal travel mugs.",
    groups: [choice("Colour", ["Silver", "White", "Black"])], quantity: { min: 1 } },
  { id: "water-bottles", name: "Water bottles", category: "promotional", kind: "options", description: "Branded metal water bottles.",
    groups: [variant("Capacity", ["600 ml", "750 ml"]), choice("Colour", ["White", "Silver", "Black"])], quantity: { min: 1 } },
  { id: "flasks", name: "Thermal flasks", category: "promotional", kind: "options", description: "Branded vacuum flasks.",
    groups: [variant("Capacity", ["500 ml", "750 ml"]), choice("Colour", ["Black", "Red", "Green", "Yellow", "Orange", "Grey"])], quantity: { min: 1 } },
  { id: "pens", name: "Branded pens", category: "promotional", kind: "options", description: "Printed or engraved pens.",
    groups: [variant("Pen", ["Plastic", "Wooden", "Executive metal"]), variant("Print", ["One colour", "Full colour"])], quantity: { min: 1 } },
  { id: "umbrellas", name: "Umbrellas", category: "promotional", kind: "options", description: "Branded umbrellas.",
    groups: [variant("Size", ["Standard", "Small"]), choice("Colours", ["Black & white", "Red & white", "Blue & white", "Royal blue & white", "Orange & white", "Maroon & white", "Yellow & white", "Green & white"])], quantity: { min: 1 } },
  { id: "keyholders", name: "Key holders", category: "promotional", kind: "options", description: "Branded key rings.",
    groups: [variant("Material", ["Metal", "Plastic", "Wood"]), choice("Shape", ["Round", "Rectangular", "Oval"])], quantity: { min: 5, max: 500 } },
  { id: "mouse-pads", name: "Mouse pads", category: "promotional", kind: "options", description: "Printed mouse pads.",
    groups: [variant("Shape", ["Rectangular", "Round"])], quantity: { min: 1, runs: [1, 10, 20, 50, 100, 200] } },
  { id: "desk-mats", name: "Long mouse pads and desk mats", category: "promotional", kind: "options", description: "Large printed desk mats.",
    groups: [variant("Size", ["45 × 20 cm", "57 × 28 cm", "80 × 30 cm"])], quantity: { min: 1 } },
  { id: "wristbands", name: "Wristbands", category: "promotional", kind: "options", description: "Silicone and vinyl event wristbands.",
    groups: [variant("Material", ["Silicone", "Vinyl", "Tyvek paper"])], quantity: { min: 1 } },
  { id: "button-badges", name: "Button badges", category: "promotional", kind: "options", description: "Printed pin badges.",
    groups: [variant("Diameter", ["44 mm", "58 mm"])], quantity: { min: 1 } },
  { id: "name-tags", name: "Name tags and lanyards", category: "promotional", kind: "options", description: "Event name tags with plain or branded lanyards.",
    groups: [variant("Size", ["85 × 55 mm", "A6 (14 × 10 cm)"]), variant("Lanyard", ["Plain", "Branded"])], quantity: { min: 1 } },

  // ---- Photo prints and framing ---------------------------------------------------------------------------------
  { id: "photo-prints", name: "Photo prints", category: "photo", kind: "options", description: "Photo prints on glossy or matt photo paper.",
    groups: [variant("Size", ["4 × 6 in", "5 × 7 in", "A4"]), addon("Paper", ["Glossy photo paper", "Matt photo paper"])], quantity: { min: 1 } },
  { id: "canvas-prints", name: "Canvas prints", category: "photo", kind: "options", description: "Photos printed on canvas and stretched on a frame.",
    groups: [variant("Size", ISO("A3", "A2", "A1", "A0"))], quantity: { min: 1 } },
  { id: "mounted-photos", name: "Mounted photos", category: "photo", kind: "options", description: "Photos mounted on rigid board.",
    groups: [variant("Size", ISO("A5", "A4", "A3", "A2", "A1"))], quantity: { min: 1 } },
  { id: "photo-framing", name: "Photo framing", category: "photo", kind: "options", description: "Printed and framed photos.",
    groups: [variant("Size", ISO("A4", "A3", "A2", "A1")), choice("Frame colour", ["Black", "White", "Gold"])], quantity: { min: 1, max: 50 } },
  { id: "plans", name: "Architectural plans", category: "photo", kind: "options", description: "Plans and large-format drawings.",
    groups: [variant("Size", ISO("A3", "A2", "A1", "A0")), variant("Print", ["Black & white", "Colour"]), choice("Paper", ["White", "Blue"])], quantity: { min: 1 } },

  // ---- Design ---------------------------------------------------------------------------------------------------
  // ---- Value-added services: application, installation and branding -------------------------------------------
  { id: "sticker-pasting", name: "Sticker pasting (application)", category: "services", kind: "area", artwork: "none", description: "Pasting of stickers and vinyl you supply or print elsewhere, priced per m².",
    groups: [variant("Surface", ["Wall", "Glass or window", "Vehicle body", "Signboard or ACP", "Floor"]), areaAddon("Old graphics", ["Nothing to remove", "Remove old graphics first"])],
    area: { unit: "m", minW: 0.1, maxW: 50, minH: 0.1, maxH: 10 }, quantity: { min: 1 },
    requirements: "Say where the work is and when the surface is available. Height work (scaffolding, ladders) and travel outside town may cost extra; agree it with the printer." },
  { id: "vehicle-branding", name: "Vehicle branding", category: "services", kind: "area", description: "Printed vinyl for cars, vans, matatus, trucks and buses, supplied or supplied and applied.",
    groups: [variant("Material", ["Printed vinyl", "Printed and laminated vinyl", "Reflective vinyl", "One-way vision (windows)"]), areaAddon("Application", ["Supply only", "Supply and apply"])],
    area: { unit: "m", minW: 0.2, maxW: 15, minH: 0.2, maxH: 3 }, quantity: { min: 1 },
    requirements: "Give the vehicle make, model and photos of each side. Measure the areas to brand." },
  { id: "installation", name: "Signage and banner installation", category: "services", kind: "options", artwork: "none", description: "Installing signs, banners and branding you already have, priced per job.",
    groups: [variant("Job", ["Banner hanging", "Signboard mounting", "Wall or window branding", "Roll-up or stand set-up", "3D or lit sign installation"]), addon("Access", ["Ground level", "Ladder", "Scaffolding or lift"])],
    quantity: { min: 1 },
    requirements: "Give the address, a photo of the site and the size of the items." },
  { id: "item-branding", name: "Branding on your items", category: "services", kind: "options", description: "Printing your logo on items you supply: bags, bottles, uniforms, pens and more.",
    groups: [variant("Method", ["Screen printing", "Pad printing", "Heat transfer", "Embroidery", "Laser engraving", "UV printing"]), variant("Print area", ["Small (up to A6)", "Medium (up to A4)", "Large (up to A3)"]), addon("Colours", ["1 colour", "2 colours", "Full colour"])],
    quantity: { min: 10, runs: [10, 25, 50, 100, 250, 500] },
    requirements: "Drop off or send the items. Say the material, the number of positions and the logo colours." },

  { id: "graphic-design", name: "Graphic design", category: "design", kind: "options", artwork: "none", description: "Design work for print: logos, cards, banners, books and more.",
    groups: [variant("Design", ["Logo", "Business card", "Flyer or poster", "Banner", "Label or packaging", "Magazine or book layout", "T-shirt or apparel", "Receipt book", "Mug", "Signage", "Wedding or event card", "3D visualisation"]), choice("Delivered as", ["PDF", "JPEG", "PNG", "AI", "PSD"])], quantity: { min: 1 } },
];

export const templateById = (id: string | null | undefined) => TEMPLATES.find((t) => t.id === id);

/** What a price is "per", for labels. */
export function priceUnit(t: Template) {
  if (t.kind === "area") return t.area!.unit === "ft" || t.area!.unit === "in" ? "per ft²" : "per m²";
  if (t.kind === "book") return "per copy";
  if (t.kind === "box") return "per box";
  return "per piece";
}
