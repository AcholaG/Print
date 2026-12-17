// Service templates: what a printing service is made of (sizes, paper weights, materials, how it's measured).
// Printopia defines them; a printer picks a template and sets its own prices for each option.
// Add or change templates here. Never change the id of a template, group or option once printers use it:
// their prices and past orders refer to these ids. To retire an option, remove it (old orders keep their snapshot).
// Shared by the browser and the server: no server-only imports.

export type Unit = "piece" | "metre" | "sqm";
export type OptionDef = { id: string; label: string };
export type GroupDef = {
  id: string;
  label: string;
  /** choice: the client picks one option. split: the client enters a quantity for each option (e.g. T-shirt sizes). */
  kind: "choice" | "split";
  options: OptionDef[];
  /** For a size group: the client may also enter a custom width × height (cm), priced per square metre. */
  customSize?: boolean;
};
export type Template = {
  id: string;
  name: string;
  /** A printing category slug from lib/categories.ts, for browsing. */
  category: string;
  description: string;
  /** What a price is "per": each piece, each metre of length, or each square metre. */
  unit: Unit;
  groups: GroupDef[];
  /** What the client must provide or know (shown on the order form). */
  requirements?: string;
};

export const UNIT_LABEL: Record<Unit, string> = { piece: "per piece", metre: "per metre", sqm: "per square metre" };

// Starter templates from the first examples. Send more (or corrections) and they are added here.
export const TEMPLATES: Template[] = [
  {
    id: "posters",
    name: "Poster printing",
    category: "commercial",
    description: "Posters and flyers in standard or custom sizes, on the paper weight you choose.",
    unit: "piece",
    groups: [
      { id: "size", label: "Size", kind: "choice", customSize: true, options: [
        { id: "a4", label: "A4 (21 × 29.7 cm)" }, { id: "a3", label: "A3 (29.7 × 42 cm)" }, { id: "a2", label: "A2 (42 × 59.4 cm)" },
      ] },
      { id: "gsm", label: "Paper weight", kind: "choice", options: [
        { id: "150", label: "150 gsm" }, { id: "200", label: "200 gsm" }, { id: "250", label: "250 gsm" }, { id: "300", label: "300 gsm" },
      ] },
    ],
  },
  {
    id: "banners",
    name: "Banner printing",
    category: "signage",
    description: "Printed banners measured per metre: choose the material, the length of each banner and how many.",
    unit: "metre",
    groups: [
      { id: "material", label: "Banner type", kind: "choice", options: [
        { id: "normal", label: "Normal banner" }, { id: "satin", label: "Satin banner" }, { id: "backlit", label: "Backlit banner" },
      ] },
    ],
  },
  {
    id: "tshirts",
    name: "T-shirt printing",
    category: "textiles",
    description: "Printed T-shirts priced per piece. Enter how many you need in each size.",
    unit: "piece",
    groups: [
      { id: "size", label: "Sizes", kind: "split", options: [
        { id: "s", label: "S" }, { id: "m", label: "M" }, { id: "l", label: "L" }, { id: "xl", label: "XL" }, { id: "xxl", label: "XXL" },
      ] },
    ],
  },
];

export const templateById = (id: string | null | undefined) => TEMPLATES.find((t) => t.id === id);
