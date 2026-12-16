import { ME, type Company, type DemoState } from "./model";

// Every company, person, request and quotation here is fictional sample data for the layout preview.
export const companies: Company[] = [
  { id: "precision-print-studio", name: "Precision Print Studio", role: "Printer", location: "Nairobi, Kenya", description: "Commercial print, packaging and finishing for growing brands.", services: ["Offset printing", "Packaging", "Book production"] },
  { id: "regional-paper-supply", name: "Regional Paper Supply", role: "Supplier", location: "Nairobi, Kenya", description: "Wholesale substrates and consumables for commercial printers.", services: ["Paper", "Kraft board", "Consumables"] },
  { id: "eastland-retail-group", name: "Eastland Retail Group", role: "Institution", location: "Kampala, Uganda", description: "Retail procurement and regional distribution.", services: ["Retail procurement", "Branded packaging"] },
  { id: "kigali-label-works", name: "Kigali Label Works", role: "Printer", location: "Kigali, Rwanda", description: "Specialist labels, flexible packaging and finishing.", services: ["Labels", "Digital printing", "Lamination"] },
  { id: "coast-creative-studio", name: "Coast Creative Studio", role: "Creative", location: "Mombasa, Kenya", description: "Brand identity, packaging artwork and print-ready design.", services: ["Graphic design", "Prepress", "Branding"] },
  { id: "press-equipment-east-africa", name: "Press Equipment East Africa", role: "Supplier", location: "Dar es Salaam, Tanzania", description: "Production equipment and specialist maintenance.", services: ["Machinery", "Spare parts", "Maintenance"] },
  { id: "lakeside-paper-merchants", name: "Lakeside Paper Merchants", role: "Supplier", location: "Kisumu, Kenya", description: "Paper and board stockist serving printers in western Kenya.", services: ["Paper", "Board", "Regional delivery"] },
  { id: "highland-board-and-paper", name: "Highland Board & Paper", role: "Supplier", location: "Nairobi, Kenya", description: "Coated papers, boards and cut-to-size sheets.", services: ["Coated paper", "Duplex board", "Sheeting"] },
];

export function companyById(id: string) { return companies.find((c) => c.id === id); }
export function companyByName(name: string) { return companies.find((c) => c.name === name); }

export const initial: DemoState = {
  company: { id: ME, name: "My workspace", role: "Printer", location: "Nairobi, Kenya", description: "", services: [] },
  posts: [
    { id: "p1", authorId: "precision-print-studio", author: "Precision Print Studio", role: "Printer", location: "Nairobi, Kenya", body: "A new run of premium retail packaging is ready for delivery. We have additional production capacity for carton packaging and commercial print this month.", kind: "Portfolio", likes: 12, comments: ["Great work on the finishing!"], time: "2 hours ago" },
    { id: "p2", authorId: "regional-paper-supply", author: "Regional Paper Supply", role: "Supplier", location: "Nairobi, Kenya", body: "Coated art paper, kraft boards and duplex boards are available for wholesale enquiries. Connect with our team for material specifications.", kind: "Announcement", likes: 7, comments: [], time: "4 hours ago" },
    { id: "p3", authorId: "kigali-label-works", author: "Kigali Label Works", role: "Printer", location: "Kigali, Rwanda", body: "Looking to establish trade printing relationships with label and packaging specialists across East Africa.", kind: "Update", likes: 5, comments: [], time: "Yesterday" },
  ],
  opportunities: [
    { id: "o1", title: "1,000 A5 paperback books", kind: "Print job", ownerId: "sample-buyer", buyer: "Sample publishing buyer", location: "Nairobi, Kenya", specifications: "240 pages, black and white interior, full-colour cover, perfect binding. Include delivery and proofing in your quote.", quantity: "1,000 copies", deadline: "2027-01-20", budget: 150000, currency: "KES", status: "Open" },
    { id: "o2", title: "Branded retail packaging", kind: "Tender", ownerId: "eastland-retail-group", buyer: "Eastland Retail Group", location: "Kampala, Uganda", specifications: "Custom printed shopping bags. Provide material specifications, production schedule and references.", quantity: "20,000 bags", deadline: "2027-02-05", budget: null, currency: "UGX", status: "Open" },
    { id: "o3", title: "Coated art paper wholesale", kind: "Supply request", ownerId: ME, buyer: "My workspace", location: "Nairobi, Kenya", specifications: "Quote 150 gsm and 250 gsm art paper. Specify pack sizes and available stock.", quantity: "500 reams", deadline: "2027-01-25", budget: null, currency: "KES", status: "Open" },
    { id: "o4", title: "Label production partnership", kind: "Trade printing", ownerId: "kigali-label-works", buyer: "Kigali Label Works", location: "Kigali, Rwanda", specifications: "Confidential trade production for a label run. Include lead time and finishing capability.", quantity: "50,000 labels", deadline: "2027-02-10", budget: null, currency: "RWF", status: "Open" },
  ],
  bids: [
    { id: "b1", opportunityId: "o3", bidderId: "regional-paper-supply", bidder: "Regional Paper Supply", price: 1240000, currency: "KES", leadTimeDays: 3, details: "Both weights in stock. Delivery within Nairobi included. Price valid 14 days.", status: "Submitted" },
    { id: "b2", opportunityId: "o3", bidderId: "lakeside-paper-merchants", bidder: "Lakeside Paper Merchants", price: 1190000, currency: "KES", leadTimeDays: 7, details: "250 gsm ships from Kisumu; transport to Nairobi quoted separately.", status: "Submitted" },
    { id: "b3", opportunityId: "o3", bidderId: "highland-board-and-paper", bidder: "Highland Board & Paper", price: 1315000, currency: "KES", leadTimeDays: 2, details: "Cut to size at no extra charge. 30-day credit for approved accounts.", status: "Submitted" },
  ],
  products: [
    { id: "s1", supplierId: "regional-paper-supply", supplier: "Regional Paper Supply", title: "Coated art paper", category: "Paper & substrates", location: "Nairobi, Kenya", description: "Wholesale sheets in multiple weights; enquire for availability." },
    { id: "s2", supplierId: "press-equipment-east-africa", supplier: "Press Equipment East Africa", title: "Commercial press maintenance", category: "Technical services", location: "Dar es Salaam, Tanzania", description: "Preventive servicing, spare parts and installation support." },
    { id: "s3", supplierId: "regional-paper-supply", supplier: "Regional Paper Supply", title: "Kraft and duplex boards", category: "Packaging materials", location: "Nairobi, Kenya", description: "Board stock for folding cartons, bags and packaging applications." },
  ],
  saved: [], liked: [], following: [], messages: [],
};
