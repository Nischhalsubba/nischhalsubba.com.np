/**
 * @fileoverview src/content/projects.js
 * Purpose: Provide structured projects content consumed by generators or runtime presentation code.
 * Responsibilities:
 * - Keep this file focused on its stated responsibility and stable public/build interfaces.
 * - Update connected owners whenever this file changes a shared contract.
 * Execution context: Repository application or build source.
 * Connected files:
 * - scripts/audit-content-structure.cjs
 * Maintenance: Keep this description synchronized with behavior and dependency changes; document generated code at its generator rather than editing generated output.
 */
/**
 * Canonical project metadata for the portfolio.
 *
 * This file is intentionally data-only. The current site still uses static HTML
 * routes, but future templates/build scripts should read from this file instead
 * of duplicating project names, categories, summaries, and links across pages.
 */
export const projects = [
  {
    slug: 'yarsha',
    title: "Yarsha",
    route: '/project-yarsha.html',
    category: "Mobile · Web3 messaging and wallet context",
    year: '2024',
    role: "Product design contribution",
    tags: ['Web3', 'Mobile UX', 'Wallet UX', 'AI bots', 'Transaction review'],
    cover: '/assets/images/project-yarsha-cover.svg',
    summary: "Keeping contact, asset selection and consequential actions understandable inside a conversational product.",
    featured: true,
  },
  {
    slug: 'mokshya',
    title: "Mokshya.io",
    route: '/project-mokshya.html',
    category: "Web3 protocol · Website communication",
    year: '2024-2025',
    role: "Website UX and product communication contribution",
    tags: ['Web3', 'Protocol website', 'Product storytelling', 'Trust signals'],
    cover: '/assets/images/project-mokshya-cover.svg',
    summary: "A technical product story with an accessible first explanation and a deeper path for people evaluating the mechanism.",
    featured: true,
  },
  {
    slug: 'hamro-idea',
    title: "Hamro Idea",
    route: '/project-hamro-idea.html',
    category: "Software studio · Brand, website and frontend",
    year: '2025',
    role: "Design and development contribution",
    tags: ['Website UX', 'Branding', 'SEO structure', 'Frontend'],
    cover: '/assets/images/project-hamro-idea-cover.svg',
    summary: "Connecting a Nepal-based studio's positioning, services, project proof and contact path in one maintainable website.",
    featured: true,
  },
  {
    slug: 'pihub',
    title: "piHub",
    route: '/project-pihub.html',
    category: "Fintech · Creditor, investor and administrator journeys",
    year: '2024',
    role: "Product design contribution",
    tags: ['Fintech', 'Investor flows', 'Verification', 'Dashboard UX'],
    cover: '/assets/images/project-pihub-cover.svg',
    summary: "Financial workflows organized around what has been submitted, who needs to act and what remains unresolved.",
    featured: true,
  },
  {
    slug: 'zapp',
    title: "Zapp Today",
    route: '/project-zapp.html',
    category: "Mobile logistics · Customer, driver and operations",
    year: '2024',
    role: "Mobile product design contribution",
    tags: ['Mobile UX', 'Logistics', 'Driver app', 'Customer app', 'Admin workflows'],
    cover: '/assets/images/project-zapp-cover.svg',
    summary: "Different interfaces for people booking a delivery, carrying it out and resolving exceptions around it.",
    featured: true,
  },
  {
    slug: 'morajaa',
    title: "Morajaa",
    route: '/project-morajaa.html',
    category: "B2B consulting · Service and sector website",
    year: '2025',
    role: "UX, content structure and website design contribution",
    tags: ['B2B', 'Website UX', 'Content strategy', 'Service pages'],
    cover: '/assets/images/project-morajaa-cover.svg',
    summary: "Helping a prospective client move from a recognizable business problem to a specific consulting service and a useful conversation.",
    featured: true,
  },
  {
    slug: 'masteriyo',
    title: "Masteriyo",
    route: '/project-masteriyo.html',
    category: "WordPress LMS · Collaborative product design",
    year: '2024',
    role: "Product UI and UX contribution within a team",
    tags: ['WordPress', 'SaaS', 'LMS', 'Product UI'],
    cover: '/assets/images/project-masteriyo-cover.svg',
    summary: "Designing authoring and learning interactions inside an established LMS, while keeping the contribution boundary clear.",
    featured: false,
  },
  {
    slug: 'neverwinter-parser',
    title: "Neverwinter Live Parser",
    route: '/project-neverwinter-parser.html',
    category: "Personal tooling · Combat-log information design",
    year: '2025',
    role: "Product design and frontend tooling",
    tags: ['Gaming UX', 'Data UI', 'Dashboard', 'Parser'],
    cover: '/assets/images/project-neverwinter-parser-cover.svg',
    summary: "Turning an event stream into an inspectable summary without making clean numbers look more certain than the underlying data.",
    featured: false,
  },
  {
    slug: 'sajilo-hq',
    title: "Sajilo HQ",
    route: '/project-sajilo-hq.html',
    category: "Enterprise SaaS · CRM and shared workspace patterns",
    year: '2025',
    role: "UX architecture and product design",
    tags: ["Enterprise SaaS","CRM","Workflow UX","Design systems","Live demo"],
    cover: '/assets/images/project-sajilo-hq-cover.svg',
    summary: "A shared interface language for business software, with CRM screens that make ownership, qualification and the next action easier to inspect.",
    featured: false,
  },
  {
    slug: 'confidential-enterprise-etl-platform',
    title: "Confidential Enterprise ETL Platform",
    route: '/project-confidential-enterprise-etl-platform.html',
    category: "Enterprise SaaS · Data integration and complex workflows",
    role: "Lead Product Designer",
    tags: ["Enterprise SaaS","ETL","Workflow UX","Design systems"],
    cover: '/assets/images/confidential-etl/01-overview.svg',
    summary: "Governed data integration into an enterprise asset management system: visual mapping, validation, exception review, reconciliation, and audit. Client and product names withheld under NDA.",
    featured: true,
  },
];

export const featuredProjects = projects.filter( /** Callback contract: Decide whether the current item remains in the filtered result consumed by the enclosing operation. Inputs: `project` Side effects: No direct external side effect beyond invoked dependencies. Returns: Boolean predicate result consumed by the enclosing collection lookup/filter. */ (project) => project.featured);
