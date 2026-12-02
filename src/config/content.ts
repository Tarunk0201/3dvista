// All on-screen copy and configurator options live here.
// PLACEHOLDER copy: replace names, figures and text with your own before publishing.

import type { SectionId } from "../core/store";

export const CONTENT = {
  model: "LAMBORGHINI JALPA",
  make: "Lamborghini",
  modelName: "Jalpa",
  year: "1988",
  brandLine: "Tarun", // credit logo text (bottom-right) — PLACEHOLDER
  brandUrl: "#",
  realtime: "REAL TIME RENDERING",
  skip: "Skip intro",
  start: "Enter",
  eyebrow: "Configurator",
  intro: {
    text1: ["Tarun", "PRESENTS"], // PLACEHOLDER brand line
    text2: ["A REAL-TIME", "3D EXPERIENCE"],
    text3: ["AN ICON OF", "THE EIGHTIES"],
  },
  mobileInfo: {
    heading: ["A V8 TARGA", "FROM SANT’AGATA"],
    body:
      "The Jalpa was the most compact Lamborghini of its era: a mid-engined two-seater with a " +
      "removable targa roof and a transverse 3.5-litre V8. Built between 1981 and 1988, only a few " +
      "hundred cars left the factory, which makes it one of the rarest production models of the decade. " +
      "Drag to rotate, pinch to zoom, and use the buttons below to explore and customise it.",
  },
};

export const SECTIONS: {
  id: SectionId;
  label: string;
  mobileLabel: string;
  word: string;
}[] = [
  {
    id: "overview",
    label: "OVERVIEW",
    mobileLabel: "Overview",
    word: "OVERVIEW",
  },
  {
    id: "specs",
    label: "SPECIFICATIONS",
    mobileLabel: "Specs",
    word: "SPECIFICATIONS",
  },
  {
    id: "interior",
    label: "INTERIOR",
    mobileLabel: "Interior",
    word: "INTERIOR",
  },
  { id: "wheels", label: "WHEELS", mobileLabel: "Wheels", word: "WHEELS" },
  { id: "lights", label: "LIGHTS", mobileLabel: "Lights", word: "LIGHTS" },
  { id: "trunk", label: "TRUNK", mobileLabel: "Trunk", word: "TRUNK" },
];

export interface Variant {
  name: [string, string]; // two-line swatch label
  subtitle?: string; // paint only: "1988. <subtitle>"
  color: string | null; // null = the model's original material
  swatch: string; // CSS background for the swatch tile
  dot?: string; // solid colour shown next to the subtitle (paint only)
  metalness?: number;
  roughness?: number;
}

const tile = (c: string, hi = "#ffffff55") =>
  `radial-gradient(120% 90% at 25% 20%, ${hi} 0%, transparent 45%), linear-gradient(160deg, ${c} 0%, ${c} 55%, #00000055 100%)`;

export const PAINTS: Variant[] = [
  // first entry = the model's own paint (red in this GLB)
  {
    name: ["Rosso", "Siviglia"],
    subtitle: "ROSSO SIVIGLIA",
    color: null,
    swatch: tile("#b1110e"),
    dot: "#c8150f",
  },
  {
    name: ["Bianco", "Polo"],
    subtitle: "BIANCO POLO",
    color: "#e6e6e1",
    swatch: tile("#e9e9e6", "#ffffffaa"),
    dot: "#ecece8",
  },
  {
    name: ["Nero", "Notte"],
    subtitle: "NERO NOTTE",
    color: "#0b0b0c",
    swatch: tile("#121214", "#ffffff40"),
    dot: "#1b1b1e",
  },
  {
    name: ["Giallo", "Fly"],
    subtitle: "GIALLO FLY",
    color: "#e8b400",
    swatch: tile("#e8b400"),
    dot: "#e8b400",
  },
];

export const INTERIORS: Variant[] = [
  {
    name: ["Original", "leather"],
    color: null,
    swatch: tile("#3a302a", "#ffffff30"),
  },
  { name: ["Tan", "leather"], color: "#c08a5c", swatch: tile("#8a5a3b") },
  { name: ["Beige", "leather"], color: "#efdcb4", swatch: tile("#c9b48f") },
  { name: ["Red", "leather"], color: "#a83030", swatch: tile("#6e1c1c") },
];

export const WHEELS: Variant[] = [
  {
    name: ["Satin", "silver"],
    color: null,
    swatch: tile("#b9bcbf", "#ffffffaa"),
  },
  {
    name: ["Gloss", "black"],
    color: "#111111",
    metalness: 0.6,
    roughness: 0.25,
    swatch: tile("#151515", "#ffffff50"),
  },
  {
    name: ["Bronze", "gold"],
    color: "#b8954a",
    metalness: 1,
    roughness: 0.3,
    swatch: tile("#b8954a"),
  },
];

export const PANELS = {
  paint: { heading: ["PAINT", "COLOR"], options: PAINTS },
  interior: { heading: ["INTERIOR", "COLOR"], options: INTERIORS },
  wheels: { heading: ["TYPE OF", "WHEELS"], options: WHEELS },
} as const;

// PLACEHOLDER figures — check against your own sources.
export const SPECS: { label: string; value: string }[][] = [
  [
    { label: "Years", value: "1981–1988" },
    { label: "Engine", value: "3485cc V8" },
    { label: "Power", value: "255hp" },
    { label: "Transmission", value: "5-speed manual" },
    { label: "Top Speed", value: "154mph" },
    { label: "Fuel", value: "Petrol" },
  ],
  [
    { label: "Doors", value: "2" },
    { label: "Layout", value: "Mid-engine, RWD" },
    { label: "Body", value: "Targa" },
    { label: "Interior", value: "Leather Seats" },
    { label: "Weight", value: "1510kg" },
    { label: "Built", value: "410 units" },
  ],
];

// Shown when the engine cover is opened. PLACEHOLDER figures — check against your own sources.
export const ENGINE = {
  title: "3.5-litre V8",
  intro:
    "Mounted transversely just behind the seats, the all-aluminium V8 sits low in the chassis, which gives " +
    "the Jalpa its balanced, mid-engined feel and a distinctive induction sound through four twin-choke carburettors.",
  rows: [
    { label: "Layout", value: "Transverse, mid-mounted" },
    { label: "Displacement", value: "3485 cc" },
    { label: "Cylinders", value: "V8, 90°" },
    { label: "Valvetrain", value: "DOHC per bank, 16 valves" },
    { label: "Induction", value: "4 × twin-choke Weber" },
    { label: "Power", value: "255 hp @ 7,000 rpm" },
    { label: "Torque", value: "314 Nm @ 3,500 rpm" },
    { label: "Gearbox", value: "5-speed manual" },
  ],
};

export const DESCRIPTION: { heading: string; text: string }[] = [
  {
    heading: "Body and Chassis",
    text:
      "A steel monocoque with a removable targa panel that stows behind the seats. The wedge profile, " +
      "pop-up headlamps and black side intakes made it instantly recognisable on the street.",
  },
  {
    heading: "Engine",
    text:
      "A transversely mounted, all-aluminium 3.5-litre V8 with four overhead camshafts and four twin-choke " +
      "carburettors sits just behind the cabin, giving the car its balanced, mid-engined feel.",
  },
  {
    heading: "Transmission",
    text:
      "Power reaches the rear wheels through a five-speed manual gearbox with a classic gated shifter, " +
      "paired with a light clutch that made the car friendlier in traffic than its bigger siblings.",
  },
  {
    heading: "Brakes and Suspension",
    text:
      "Independent suspension at all four corners with coil springs and anti-roll bars, and ventilated " +
      "disc brakes front and rear. Period-correct alloy wheels wear wide low-profile tyres.",
  },
  {
    heading: "Interior",
    text:
      "Two leather sports seats, a leather-wrapped steering wheel and a full set of analogue gauges. " +
      "The cabin is compact but well equipped, with power windows and air conditioning on later cars.",
  },
];
