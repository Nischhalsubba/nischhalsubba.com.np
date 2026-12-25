/**
 * @fileoverview src/scripts/features/portfolio/portfolio-case-study-coverage.js
 * Purpose: Implement portfolio case study coverage behavior inside the portfolio browser-runtime domain.
 * Responsibilities:
 * - Own the portfolio behavior represented by this module and keep unrelated domains outside the file.
 * - Read or update only the DOM/runtime state needed for this feature and preserve accessibility semantics.
 * - Expose stable initializer/helper exports consumed by runtime entrypoints or closely related features.
 * Execution context: Browser ES module loaded through the portfolio runtime.
 * Connected files:
 * - src/runtime/script.js
 * Maintenance: Keep this description synchronized with behavior and dependency changes; document generated code at its generator rather than editing generated output.
 */
const ADDITIONAL_PROJECTS = {
  '/project-masteriyo.html': {
    title: 'Masteriyo LMS',
    summary: 'Contributed to the Figma design of a WordPress LMS product as part of a multi-designer product team, focusing on learning-product screens and interface consistency.',
    snapshot: {
      Product: 'WordPress LMS product',
      Audience: 'Course creators, learners, and WordPress site owners',
      Role: 'Design contributor',
      Timeline: '2021-2023',
      Platform: 'WordPress product / web app',
      Scope: 'Figma screens, product UI support, learning experience contribution',
    },
    context: 'Masteriyo is a WordPress LMS product. My involvement was a design contribution inside a larger product context rather than sole ownership of the complete product experience.',
    role: 'I contributed design work in Figma as part of the product design effort. The scope should be presented honestly as contribution work, not as end-to-end ownership.',
    problem: 'Learning products need clear course structure, progress visibility, quiz and lesson states, and admin-facing product clarity. The design contribution needed to fit into an existing product direction and team workflow.',
    decisions: [
      ['Respect existing product patterns', 'Kept contribution work aligned with the broader Masteriyo product system.', 'This limited how much could be changed independently.', 'The work could support the product without fragmenting the design language.'],
      ['Learning flow clarity', 'Focused on screens where learners or admins needed to understand content, progress, and next steps.', 'Learning interfaces can become dense quickly.', 'The contribution supported clearer product interactions.'],
      ['Team handoff fit', 'Prepared work in a way that could be reviewed and integrated by a wider product team.', 'The work needed to be compatible with existing development constraints.', 'The design contribution was easier to discuss and implement.'],
    ],
    impact: 'No standalone metrics are provided for this contribution. It should be treated as team-product design experience within a WordPress LMS product.',
    evidence: ['Figma product screens', 'Learning and quiz interface examples', 'Admin/product UI contribution notes'],
    reflection: 'This project is useful for showing product-team contribution, not solo ownership. That distinction matters, because recruiters can smell inflated case studies from another browser tab.',
  },
  '/project-neverwinter-parser.html': {
    title: 'Neverwinter Live Parser',
    summary: 'Designed and developed an ongoing Windows desktop tool that turns Neverwinter combat logs into readable encounter and performance insights.',
    snapshot: {
      Product: 'Windows desktop parser tool',
      Audience: 'Neverwinter players reviewing combat performance',
      Role: 'Designer and front-end/product builder',
      Timeline: '2025',
      Platform: 'Windows desktop app',
      Scope: 'Interface design, data display, parser workflow, ongoing product iteration',
    },
    context: 'The tool focuses on turning raw combat log data into readable information that players can use to understand encounters and performance patterns.',
    role: 'I designed and developed the interface direction and product workflow for an ongoing desktop tool. The work combines gaming-interface clarity, data presentation, and product iteration.',
    problem: 'Raw combat logs are difficult to read without structure. The product needed to make encounter data, player actions, and performance signals easier to scan without hiding important detail.',
    decisions: [
      ['Readable encounter structure', 'Organized combat information around encounter review rather than raw text inspection.', 'Too much simplification would remove useful detail.', 'Players can understand the fight context faster.'],
      ['Data-first interface', 'Used dashboard-like structure for metrics, events, and patterns.', 'Needed to avoid turning the interface into a wall of numbers.', 'The tool makes combat data more approachable.'],
      ['Ongoing iteration', 'Kept the design flexible because parsing needs can change with game mechanics and user feedback.', 'A rigid layout would age quickly.', 'The product can evolve without needing a full redesign each time.'],
    ],
    impact: 'This is an ongoing tool. No measured adoption or performance metrics were provided. The evidence is the product direction, interface structure, and working-parser scope.',
    evidence: ['Desktop app interface', 'Combat log parsing flow', 'Encounter dashboard examples'],
    reflection: 'This project shows how I think about interface clarity in data-heavy tools and gaming contexts where users need fast, trustworthy interpretation.',
  },
  '/project-sajilo-hq.html': {
    title: 'Sajilo HQ',
    summary: 'Structured UX direction for a modular business platform covering CRM, Sales, Inventory, Finance, and shared workspace areas.',
    snapshot: {
      Product: 'Modular SaaS/business platform',
      Audience: 'Business operators and internal teams',
      Role: 'UX architecture / product design support',
      Timeline: '2025',
      Platform: 'Web app / dashboard',
      Scope: 'Information architecture, modules, dashboard structure, interface patterns',
    },
    context: 'Sajilo HQ is framed as a modular business platform with multiple operational areas. The design challenge was to create structure across modules without making every area feel like a separate product.',
    role: 'I worked on UX direction and product-architecture thinking across CRM, Sales, Inventory, Finance, and shared workspace areas.',
    problem: 'Modular SaaS products can become hard to navigate when each module has its own data, actions, and mental model. The product needed clearer shared patterns and module-level hierarchy.',
    decisions: [
      ['Shared module logic', 'Used consistent layout and navigation patterns across major business areas.', 'Each module still needed room for domain-specific actions.', 'The product can feel more coherent across modules.'],
      ['Dashboard readability', 'Structured information so high-priority business data can be scanned before detail views.', 'Dense business tools need useful hierarchy, not decorative cards.', 'Users can review information with less switching cost.'],
      ['Operational clarity', 'Separated primary actions from supporting information.', 'Some screens needed to carry many controls.', 'The interface becomes easier to reason about during daily work.'],
    ],
    impact: 'No measured business metrics were provided. The case study should focus on UX architecture, modular structure, and dashboard/interface decisions.',
    evidence: ['Module maps', 'Dashboard screens', 'CRM/Sales/Inventory/Finance interface examples'],
    reflection: 'This project is useful for showing systems thinking across a multi-module product without pretending the platform already has measured product outcomes.',
  },
};


/**
 * Function contract: setText
 * Purpose: Synchronize text with the requested state while preserving related portfolio case study coverage browser feature invariants.
 * Inputs: `element`, `text`
 * Side effects: reads or updates DOM/browser state
 * Returns: Undefined; the function exists for the documented side effects, validation, or orchestration.
 */
function setText(element, text) {
  if (!element || !text) return;
  element.textContent = text;
}


/**
 * Function contract: createEl
 * Purpose: Build el from the supplied inputs in the form expected by downstream portfolio case study coverage browser feature consumers.
 * Inputs: `tag`, `className`, `text`
 * Side effects: reads or updates DOM/browser state
 * Returns: Computed result consumed by the caller; explicit early-return branches define fallback behavior.
 */
function createEl(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}


/**
 * Function contract: buildSnapshotGrid
 * Purpose: Build snapshot grid from the supplied inputs in the form expected by downstream portfolio case study coverage browser feature consumers.
 * Inputs: `project`
 * Side effects: No direct external side effect beyond invoked dependencies.
 * Returns: Computed result consumed by the caller; explicit early-return branches define fallback behavior.
 */
function buildSnapshotGrid(project) {
  const grid = createEl('div', 'snapshot-grid nrs-case-study-snapshot');
  Object.entries(project.snapshot).forEach( /** Callback contract: Apply the enclosing side-effect operation to the current collection item. Inputs: `[label, value]` Side effects: No direct external side effect beyond invoked dependencies. Returns: Undefined; this callback is side-effect-only. */ ([label, value]) => {
    const item = createEl('div');
    item.append(createEl('h5', null, label), createEl('p', null, value));
    grid.appendChild(item);
  });
  return grid;
}


/**
 * Function contract: buildDecisionCards
 * Purpose: Build decision cards from the supplied inputs in the form expected by downstream portfolio case study coverage browser feature consumers.
 * Inputs: `project`
 * Side effects: No direct external side effect beyond invoked dependencies.
 * Returns: Computed result consumed by the caller; explicit early-return branches define fallback behavior.
 */
function buildDecisionCards(project) {
  const grid = createEl('div', 'journey-grid nrs-case-study-decisions');
  project.decisions.forEach( /** Callback contract: Apply the enclosing side-effect operation to the current collection item. Inputs: `[decision, why, tradeoff, result]` Side effects: No direct external side effect beyond invoked dependencies. Returns: Undefined; this callback is side-effect-only. */ ([decision, why, tradeoff, result]) => {
    const card = createEl('article', 'journey-card');
    card.append(
      createEl('span', 'eyebrow', 'Decision'),
      createEl('h3', null, decision),
      createEl('p', null, `Why: ${why}`),
      createEl('p', null, `Constraint: ${tradeoff}`),
      createEl('p', null, `Result: ${result}`),
    );
    grid.appendChild(card);
  });
  return grid;
}



/**
 * Function contract: buildList
 * Purpose: Build list from the supplied inputs in the form expected by downstream portfolio case study coverage browser feature consumers.
 * Inputs: `items`
 * Side effects: No direct external side effect beyond invoked dependencies.
 * Returns: Computed result consumed by the caller; explicit early-return branches define fallback behavior.
 */
function buildList(items) {
  const list = createEl('ul', 'case-list');
  items.forEach(   /** Callback contract: Apply the enclosing side-effect operation to the current collection item. Inputs: `item` Side effects: No direct external side effect beyond invoked dependencies. Returns: Undefined; this callback is side-effect-only. */ (item) => list.appendChild(createEl('li', null, item)));
  return list;
}



/**
 * Function contract: renderAdditionalCaseStudy
 * Purpose: Implement the render additional case study responsibility owned by the portfolio case study coverage browser feature.
 * Inputs: `project`
 * Side effects: reads or updates DOM/browser state
 * Returns: Undefined; the function exists for the documented side effects, validation, or orchestration.
 */
function renderAdditionalCaseStudy(project) {
  const main = document.querySelector('main.container');
  const hero = main?.querySelector('.hero-section');
  if (!main || !hero || main.dataset.additionalCaseStudyRendered) return;

  main.dataset.additionalCaseStudyRendered = 'true';
  setText(hero.querySelector('.hero-title'), project.title);
  setText(hero.querySelector('.body-large, .section-lead'), project.summary);

  const image = main.querySelector('.case-hero-img-container');
  const closing = Array.from(main.querySelectorAll('.section-container')).slice(-1)[0];
  const content = document.createDocumentFragment();

  const sections = [
    ['Snapshot', 'Project snapshot', buildSnapshotGrid(project)],
    ['Context', 'Project context', project.context],
    ['Role', 'My role and scope', project.role],
    ['Problem', 'What needed to be made clearer', project.problem],
    ['Design decisions', 'Key decisions', buildDecisionCards(project)],
    ['Evidence', 'Evidence to review', buildList(project.evidence)],
    ['Impact', 'Honest impact', project.impact],
    ['Reflection', 'What this project shows', project.reflection],
  ];

  sections.forEach(   /** Callback contract: Apply the enclosing side-effect operation to the current collection item. Inputs: `[label, title, body]` Side effects: No direct external side effect beyond invoked dependencies. Returns: Undefined; this callback is side-effect-only. */ ([label, title, body]) => {
    const section = createEl('section', 'section-container reveal-on-scroll');
    section.append(createEl('div', 'case-label', label), createEl('h2', 'section-title', title));
    if (typeof body === 'string') section.appendChild(createEl('p', 'body-large', body));
    else section.appendChild(body);
    content.appendChild(section);
  });

  Array.from(main.children).forEach(   /** Callback contract: Apply the enclosing side-effect operation to the current collection item. Inputs: `child` Side effects: No direct external side effect beyond invoked dependencies. Returns: Undefined; this callback is side-effect-only. */ (child) => {
    if (child === hero || child === image || child === closing) return;
    child.remove();
  });

  if (image) image.after(content);
  else hero.after(content);
}



/**
 * Function contract: addRemainingCaseStudyCoverage
 * Purpose: Implement the add remaining case study coverage responsibility owned by the portfolio case study coverage browser feature.
 * Inputs: None; derives required state from its enclosing module/runtime context.
 * Side effects: reads or updates DOM/browser state
 * Returns: Undefined; the function exists for the documented side effects, validation, or orchestration.
 */
export function addRemainingCaseStudyCoverage() {
  const project = ADDITIONAL_PROJECTS[window.location.pathname];
  if (project) renderAdditionalCaseStudy(project);
}
