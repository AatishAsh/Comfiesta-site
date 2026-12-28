# 💥 COMFIESTA 2026 — Official Symposium Website

Official web platform for **Comfiesta 2026**, the intercollege Computer Science & Engineering symposium at **Rajiv Gandhi College of Engineering and Technology (RGCET)**.

Built with a **mobile-first, maximalist Comic / Neo-Brutalist** design system where each section on the landing page shifts into its own bold visual theme—combining halftone textures, thick ink borders, pixel/retro-tech elements, sticker cutouts, and interactive 3D assets.

---

## ✨ Key Features

- **Multi-Theme Section Architecture (Busy / Maximalist Comic UI):** Every major section on the homepage uses a distinct visual theme inspired by pop-art comics, retro pixel-tech, and neo-brutalist stickers.
- **3D Asset Integration:** Supports lightweight `.glb`/`.gltf` models or pre-rendered 3D stickers/renders placed strategically across hero and event sections.
- **Dedicated Event Pages:** Every technical and non-technical event has its own dedicated route with full rules, team size, prize pool, venue, time slot, coordinator contacts, and a **Google Form registration link**.
- **Data-Driven Event Management:** All event metadata is stored in a single structured file (`src/data/events.js`), allowing organizers to update rules, links, or schedules without touching UI components.
- **Mobile-First Responsive Design:** Engineered for fast loading and clean touch navigation on smartphones while maintaining the loud, layered comic aesthetic on desktop.
- **GitHub Pages Ready:** Configured for zero-cost static hosting via GitHub Actions.

---

## 🎨 Visual Theme Map (Landing Page Sections)

| Section | Theme / Aesthetic | Visual Elements |
| :--- | :--- | :--- |
| **Hero / Banner** | **Retro Pixel + 3D Pop** | Comfiesta 2026 logo, floating 3D assets, diagonal marquee ticker tape, pixel cursors, bold CTA |
| **About Symposium** | **Classic Halftone Comic** | Thick black borders (`3px–4px`), halftone dot backgrounds, speech bubbles, hard offset shadows |
| **Technical Events** | **Cyber-Brutalist Grid** | High-contrast neon accents, blocky cards, glitch/code sticker motifs |
| **Non-Technical Events** | **Pop-Art Sticker Bomb** | Tilted cards, vibrant pastel/primary fills, hand-drawn arrows, badge cutouts |
| **Schedule / Timeline** | **Comic Strip Panels** | Sequential panel layout spanning Day 1 (Full Day) and Day 2 (Half Day) |
| **Sponsors & Partners** | **Arcade / Pixel Board** | Tiered sponsor blocks styled like retro game cards |
| **Team / Committee** | **Trading Card Deck** | Office bearers & event coordinators framed as comic character cards |
| **FAQ & Contact** | **Bold Newspaper Zine** | Accordion Q&A, venue map link, Instagram handle, and footer ticker |

---

## 🏆 Event Lineup & Routes

Each event links to its own dedicated page with complete details and a Google Form registration button.

### 💻 Technical Events
| Event | Route | Format |
| :--- | :--- | :--- |
| **Paper Presentation** | `/events/paper-presentation` | Team / Individual |
| **Tech Quiz** | `/events/tech-quiz` | Team |
| **Prompt Battle** | `/events/prompt-battle` | Individual |
| **Syntax Challenges** | `/events/syntax-challenges` | Individual |

### 🎮 Non-Technical Events
| Event | Route | Format |
| :--- | :--- | :--- |
| **Chess** | `/events/chess` | Individual |
| **Mini Games** | `/events/mini-games` | Individual / Spot |
| **E-Sports** | `/events/e-sports` | Squad / Solo |
| **Photo Dump** | `/events/photo-dump` | Individual |
| **Box Cricket** | `/events/box-cricket` | Team |

---

## 🗓️ Tentative Schedule (1.5-Day Timeline)

> *Note: Placeholder timings below. Update `src/data/schedule.js` once final slots are locked.*

### Day 1 — Full Day
| Time | Event / Session | Track |
| :--- | :--- | :--- |
| `09:00 AM – 09:45 AM` | Registration & Kit Distribution | General |
| `09:45 AM – 10:30 AM` | Inauguration & Keynote | General |
| `10:30 AM – 12:30 PM` | Paper Presentation & Syntax Challenges | Technical |
| `10:30 AM – 01:00 PM` | Chess (Preliminary Rounds) & Photo Dump Launch | Non-Technical |
| `12:30 PM – 01:30 PM` | Lunch Break | General |
| `01:30 PM – 03:00 PM` | Tech Quiz (Prelims & Finals) | Technical |
| `01:30 PM – 04:00 PM` | E-Sports (Qualifiers) & Mini Games | Non-Technical |
| `03:00 PM – 04:30 PM` | Prompt Battle | Technical |

### Day 2 — Half Day
| Time | Event / Session | Track |
| :--- | :--- | :--- |
| `09:30 AM – 11:30 AM` | Box Cricket (Knockouts & Finals) | Non-Technical |
| `09:30 AM – 11:30 AM` | E-Sports (Finals) & Chess (Finals) | Non-Technical |
| `11:30 AM – 12:00 PM` | Photo Dump Judging & Mini Games Wrap-up | Non-Technical |
| `12:00 PM – 01:00 PM` | Valedictory Ceremony & Prize Distribution | General |

---

## 🛠️ Tech Stack

- **Framework:** [Vite](https://vitejs.dev/) + [React](https://react.dev/) *(recommended for fast builds & easy component reuse)*
- **Routing:** `react-router-dom` (using `HashRouter` for clean GitHub Pages compatibility)
- **Styling:** [Tailwind CSS](https://tailwindcss.com/) + custom utility classes for halftone patterns, hard shadows, and comic borders
- **3D Assets:** Lightweight `<model-viewer>` or optimized `.png`/`.webp` 3D renders *(use compressed `.glb` with Draco if interactive 3D is required)*
- **Hosting:** GitHub Pages via `gh-pages` or GitHub Actions

---

## 📁 Project Structure

```text
comfiesta-2026/
├── public/
│   ├── assets/
│   │   ├── logos/           # Comfiesta 2026 logos (color, grayscale, transparent)
│   │   └── 3d/              # 3D models (.glb) or pre-rendered 3D stickers (.webp/.png)
│   └── favicon.ico
├── src/
│   ├── components/
│   │   ├── Navbar.jsx       # Mobile-first nav + quick register CTA
│   │   ├── Ticker.jsx       # Diagonal / horizontal scrolling marquee tape
│   │   ├── EventCard.jsx    # Styled comic sticker card for events
│   │   ├── Timeline.jsx     # 1.5-day comic panel schedule
│   │   └── Footer.jsx       # Socials (Instagram), contact & venue
│   ├── data/
│   │   ├── events.js        # All 9 events: rules, fees, contacts, Google Form URLs
│   │   ├── schedule.js      # Day 1 & Day 2 timeline entries
│   │   ├── team.js          # Office bearers & event coordinators
│   │   ├── sponsors.js      # Sponsor tiers & logos
│   │   └── faqs.js          # Frequently asked questions
│   ├── pages/
│   │   ├── Home.jsx         # Multi-theme main landing page
│   │   ├── EventDetail.jsx  # Dynamic page rendered for each /events/:slug route
│   │   └── NotFound.jsx     # Comic-styled 404 page
│   ├── App.jsx
│   ├── main.jsx
│   └── index.css            # Halftone patterns, comic borders & custom fonts
├── package.json
├── vite.config.js           # Includes base path for GitHub Pages
└── README.md