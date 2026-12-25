<div align="center">

# nischhalsubba.com.np

**The source repository for Nischhal Raj Subba, Freelance Lead Product Designer focused on complex SaaS, fintech, design systems, and design-to-engineering delivery.**

![Top language](https://img.shields.io/github/languages/top/Nischhalsubba/nischhalsubba.com.np?style=flat-square)
![Last commit](https://img.shields.io/github/last-commit/Nischhalsubba/nischhalsubba.com.np?style=flat-square)
![Repo size](https://img.shields.io/github/repo-size/Nischhalsubba/nischhalsubba.com.np?style=flat-square)

[Visit website](https://nischhalsubba.com.np/) · [Selected work](https://nischhalsubba.com.np/projects) · [Uxcel](https://app.uxcel.com/ux/nischhal) · [LinkedIn](https://www.linkedin.com/in/nischhal/)

</div>

![Nischhal Raj Subba — Portfolio](https://raw.githubusercontent.com/Nischhalsubba/Nischhalsubba/main/assets/card-portfolio.png)

**Role:** Design & build — Nischhal Raj Subba, Freelance Lead Product Designer · **Status:** Live · [nischhalsubba.com.np](https://nischhalsubba.com.np)

## Overview

This repository powers Nischhal Raj Subba's professional product-design presence: case studies, capability framing, writing, structured profile data, and contact paths. The market focus is intentionally narrow: **complex SaaS and fintech workflows, scalable design systems, and stronger continuity between product design and engineering**.

The site should help hiring teams and clients understand product reasoning, implementation awareness, and evidence before visual decoration asks for attention.

## Positioning

| Area | Focus |
|---|---|
| Complex SaaS | Multi-role workflows, dashboards, permissions, states, data-heavy interfaces |
| Fintech UX | Trust, verification, applications, transactions, status architecture |
| Design systems | Reusable components, patterns, tokens, responsive behavior, documentation |
| Design-to-engineering | Build-ready handoff, implementation context, UI QA, front-end collaboration |

Independent proof includes a public [Uxcel mentor profile](https://app.uxcel.com/ux/nischhal) and listing in Uxcel's [Hall of Fame / past UX ranking winners](https://uxcel.com/designer-rankings/past-winners).

<details open>
<summary><strong>Interactive portfolio architecture</strong></summary>

```mermaid
flowchart LR
    VISITOR["Visitor"] --> SITE["nischhalsubba.com.np"]
    SITE --> HOME["Profile / positioning"]
    SITE --> WORK["Portfolio / case studies"]
    SITE --> WRITING["Writing / field notes"]
    SITE --> ABOUT["Capabilities / proof"]
    SITE --> CONTACT["Contact / external profiles"]
    CONTENT["Project & editorial content"] --> SITE
    SYSTEM["Design / interaction system"] --> SITE
```

</details>

## Visitor flow

```mermaid
flowchart TD
    LAND["Land on site"] --> POSITION["Understand lead product-design focus"] --> CHOOSE{"What matters?"}
    CHOOSE -->|Work| CASE["Explore case studies"]
    CHOOSE -->|Thinking| BLOG["Read articles / notes"]
    CHOOSE -->|Fit| ABOUT["Review capabilities and proof"]
    CASE --> CONTACT["Contact / continue"]
    BLOG --> CONTACT
    ABOUT --> CONTACT
```

## Audience guide

| Audience | Focus |
|---|---|
| Clients / hiring teams | Product thinking, relevant work, specialization and evidence |
| Developers | Site structure, content system, assets and deployment |
| Designers | Case-study storytelling, design systems, interaction and accessibility |
| Content owner | Accurate claims, projects, articles, metadata and proof links |

## Getting started

```bash
git clone https://github.com/Nischhalsubba/nischhalsubba.com.np.git
cd nischhalsubba.com.np
```

The root and `site/` manifests declare Node.js 24.x and npm 11.x (`npm@11.17.0`). The root is a wrapper around the production site package.

```bash
# Install the site dependencies and start local development
npm --prefix site ci
npm --prefix site run dev

# From the repository root: production build and full verification
npm run build
npm run validate

# Preview the built site
npm run preview
```

The build generates search discovery files from the canonical route manifest. Edit the manifest and generator rather than hand-editing generated sitemap or robots output. See [build pipeline](site/docs/build-pipeline.md), [discovery sources](site/src/discovery/README.md), and the publication evidence gate below. A passing local build is not proof of live deployment, indexing, or contact delivery.

## Design & accessibility

Keep project storytelling clear, images purposeful, headings meaningful, focus visible, navigation predictable, motion respectful of reduced-motion preferences, and layouts readable across device sizes. Never let portfolio chrome overwhelm the work it is supposed to explain.

## SEO & discoverability

Maintain unique titles and descriptions for portfolio and article pages, semantic headings, internal links between related work and writing, canonical URLs, sitemap/robots configuration, Open Graph metadata, meaningful image alt text, and structured `Person`, `Article`, or `CreativeWork` data where appropriate. Use accurate terms around **Lead Product Designer, complex SaaS, fintech UX, design systems, product strategy, workflow architecture, and design-to-engineering delivery** only where supported by actual work.

## Contribution flow

```mermaid
flowchart LR
    UPDATE["Content / project / UI change"] --> VERIFY["Verify claims & links"] --> BUILD["Implement"] --> REVIEW["Responsive + accessibility review"] --> SEO["Metadata / structured-data check"] --> PR["Pull request"]
```

## Maintainer review checklist

Before changing critical product behavior or public claims, use the [Portfolio publication evidence gate](docs/editorial/PUBLICATION_EVIDENCE_GATE.md) to record evidence, verification and rollback expectations.
