# Changelog

All notable changes and releases for **ToolBox4Devs** are documented here.

---

## 🌐 Hosted Web Application

- **Live Production URL:** [https://www.toolbox4devs.com](https://www.toolbox4devs.com)
- **Documentation (MkDocs):** [https://goldi0002.github.io/devtoolbox/](https://goldi0002.github.io/devtoolbox/)

---

## [1.3.0] — 2026-12-04

### Added
- **JSONPath Tester (`/jsonpath-tester`)**: Query JSON with JSONPath expressions, entirely in the browser. The catalog now has **101 tools**.
- **E2E coverage**: 6 new Playwright tests for the Base64, URL encoder, UUID, JWT, timestamp and text diff tools.

### Privacy
- **About page**: contacts GitHub only after an explicit click, no longer on page load.
- **Meta Tag Generator**: loads image previews (a third-party request) only after an explicit click.
- **Self-hosted fonts**: fonts are bundled with the app, so no requests go to Google Fonts at runtime.

### Fixed
- **PWA**: no longer reloads the page on the first service worker install.
- **PWA**: the service worker stays alive until cache writes finish, and one failing precache asset no longer discards the rest.
- **Accessibility**: labelled form controls, a keyboard-accessible file chip, and de-duplicated SEO keywords.
- **SEO**: tool titles are under 60 characters and descriptions under 160, with a regression test.

### Changed
- **Dependencies & docs**: removed the unused PostHog dependencies and refreshed stale tool counts in the docs.

---

## [1.2.0] — 2026-10-25

### Added & Improved
- **Documentation & MkDocs Overhaul**: Reorganized and updated all documentation files (`index.md`, `INSTALLATION.md`, `ARCHITECTURE.md`, `DESIGN.md`, `USAGE.md`, `DEPLOYMENT.md`, `ROADMAP.md`, `TASKS.md`, `CHANGELOG.md`) with comprehensive guides and live URLs.
- **Hosted Domain Showcase**: Embedded official website `https://www.toolbox4devs.com` throughout README and documentation suites.
- **73 Developer Utilities**: Complete catalog verification across all 9 categories with SSG prerendering.
- **Vitest Test Suite**: Verified 25 unit and integration test files with 166 passing tests.

---

## [1.1.0] — 2026-09-15

### Added
- **Delimited File Data Validator (`/csv-validator`)**: Interactive visual rule builder for CSV, TSV, and delimited TXT files with real-time error auditing and CSV export.
- **Visual Pipeline Studio (`/pipeline-studio`)**: Multi-step transformation canvas to chain developer utilities.
- **Large File CSV/TXT Viewer (`/csv-txt-viewer`)**: Virtualized spreadsheet grid with search, sort, and row inspection.
- **CIDR & Subnet Calculator (`/cidr-calculator`)**: IPv4 address breakdown, wildcard masks, usable host ranges, and binary representations.
- **String Escape & Unescape (`/string-escaper`)**: Multi-format escaping for JSON, JS, SQL, HTML, Python, Shell, and Unicode.

---

## [1.0.0] — 2026-08-23

### Core Features
- **PWA & Offline Service Worker**: Full client-side caching for offline developer utility access.
- **Stateless URL Sharing**: `lz-string` URL hash compression for zero-database tool sharing.
- **Command Palette (`Cmd + K`)**: Keyboard-driven tool launcher and fuzzy finder.
- **10 Developer Themes**: Dark, Nord, Dracula, Terminal, Monokai, Rose, Solarized, Sepia, High Contrast, and ToolBox Brand.
- **Static Site Generation (SSG)**: Built with `vite-react-ssg` for instant page loads and complete SEO coverage.
