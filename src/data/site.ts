/**
 * Brand text, socials and domains. People, achievements, history, events and the
 * headline numbers are edited in the admin panel (/admin) instead.
 */

export const site = {
  name: "The CodeBreakers Club",
  short: "TCB",
  tagline: "Breaking Codes, Creating Minds.",
  college: "Ramdeobaba University · Nagpur",
  about:
    "The CodeBreakers is not just a club, it's a community of dreamers, builders and creators. A space where ideas grow, skills evolve and teamwork turns imagination into reality. Whether it's coding, design, content or event management, every member finds a place to explore, connect and shine.",
  socials: {
    instagram: { label: "@thecodebreakers", href: "https://www.instagram.com/thecodebreakers/" },
    linkedin: { label: "thecodebreakers-rcoem", href: "https://www.linkedin.com/company/thecodebreakers-rcoem/" },
    x: { label: "@CodebreakersRBU", href: "https://x.com/CodebreakersRBU" },
  },
  /** Printed on the back of the mascot's hoodie: one tag per club year. */
  hoodieYears: ["2K23", "2K24", "2K25", "2K26"],
};

/** Section links on the home page; an entry with href links to its own page instead. */
export const nav: { id: string; label: string; href?: string }[] = [
  { id: "about", label: "About" },
  { id: "story", label: "Our story", href: "/about" },
  { id: "domains", label: "Domains" },
  { id: "events", label: "Events" },
  { id: "history", label: "History" },
  { id: "team", label: "Team" },
];

export type Domain = {
  title: string;
  kind: "tech" | "non-tech";
  blurb: string;
  stack: string[];
  icon: "web" | "cp" | "ml" | "chain" | "design" | "content" | "events" | "social";
  accent: string;
};

export const domains: Domain[] = [
  {
    title: "Web Development",
    kind: "tech",
    blurb: "Ship fast, responsive products with the tools real teams use, from first commit to production deploy.",
    stack: ["React", "Next.js", "Tailwind", "Node"],
    icon: "web",
    accent: "#3b7be3",
  },
  {
    title: "Competitive Programming",
    kind: "tech",
    blurb: "Timed contests and hand-picked problems that sharpen logic, speed and problem-solving instinct.",
    stack: ["C++", "DSA", "Codeforces", "LeetCode"],
    icon: "cp",
    accent: "#3b7be3",
  },
  {
    title: "Machine Learning",
    kind: "tech",
    blurb: "Hands-on projects with real data: explore, model and watch machines learn from experience.",
    stack: ["Python", "PyTorch", "TensorFlow", "GenAI"],
    icon: "ml",
    accent: "#3b7be3",
  },
  {
    title: "Blockchain",
    kind: "tech",
    blurb: "Smart contracts, dApps and the cryptography that builds trust across open networks.",
    stack: ["Solidity", "Web3", "Rust"],
    icon: "chain",
    accent: "#3b7be3",
  },
  {
    title: "Graphics & Design",
    kind: "non-tech",
    blurb: "Posters, brand systems and UI that make every TCB event impossible to scroll past.",
    stack: ["Figma", "Illustrator", "Blender"],
    icon: "design",
    accent: "#3b7be3",
  },
  {
    title: "Content",
    kind: "non-tech",
    blurb: "Words that ship: scripts, captions, blogs and the story behind every build.",
    stack: ["Copy", "Scripts", "Blogs"],
    icon: "content",
    accent: "#3b7be3",
  },
  {
    title: "Events",
    kind: "non-tech",
    blurb: "From hackathons with 800+ people to carnival game zones, we run the show end to end.",
    stack: ["Ops", "Logistics", "Hosting"],
    icon: "events",
    accent: "#3b7be3",
  },
  {
    title: "Socials & Publicity",
    kind: "non-tech",
    blurb: "Reels, campaigns and outreach that bring the whole campus to our doors.",
    stack: ["Reels", "Campaigns", "Outreach"],
    icon: "social",
    accent: "#3b7be3",
  },
];

export const techMarquee = [
  "React", "Next.js", "TypeScript", "Three.js", "Python", "C++", "Java", "Rust", "Node.js",
  "Figma", "TensorFlow", "Solidity", "Git", "Docker", "Tailwind", "Linux",
];
