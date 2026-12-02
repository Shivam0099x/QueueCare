# UI.md — Clinic Appointment & Live Queue Design Brief

> **Design Scope:** Customer-facing and staff web UI for the Clinic Appointment & Live Queue MVP.
> Grounded strictly in [PROJECT.md](PROJECT.md), [BUILD.md](BUILD.md), and [RULES.md](RULES.md).
> **No frontend code is authorized by this document.**

---

## Table of Contents

1. [Design Principles & Product Rules](#1-design-principles--product-rules)
2. [Warmth Layer Guidelines](#2-warmth-layer-guidelines)
3. [Design Tokens & WCAG AA Verification](#3-design-tokens--wcag-aa-verification)
4. [Theme Variants & Personalisation Rules](#4-theme-variants--personalisation-rules)
5. [Component Inventory & States](#5-component-inventory--states)
6. [Navigation Model per Role](#6-navigation-model-per-role)
7. [Screen Inventory](#7-screen-inventory)
   - [A. Patient Screens (Build First)](#a-patient-screens-build-first)
   - [B. Reception Screens](#b-reception-screens)
   - [C. Doctor Screens](#c-doctor-screens)
   - [D. Clinic Admin Screens (Lowest Priority — List Only)](#d-clinic-admin-screens-lowest-priority--list-only)
8. [Error & Edge-Case UX Matrix](#8-error--edge-case-ux-matrix)
9. [Live Behaviour, Reconnect & Anti-Flicker](#9-live-behaviour-reconnect--anti-flicker)
10. [Honesty & Privacy Rules](#10-honesty--privacy-rules)
11. [Demo Scenario Flow](#11-demo-scenario-flow)
12. [Assumptions & Backend Gaps](#12-assumptions--backend-gaps)

---

## 1. Design Principles & Product Rules

### Core Principles

| Principle | Concrete Application in This Product |
|---|---|
| **Minimal** | Every screen omits decorative clutter, redundant KPIs, and unused settings. Lists use open typography and 1px hairline dividers rather than nested boxes. Forms collect only fields required by `RULES.md`. |
| **Intuitive** | Standard mobile web conventions: 4-tab bottom navigation for patients, sticky bottom primary button for multi-step booking, obvious status pills (`waiting`, `called`, `in_consultation`), and plain-English labels (`"about 15–20 min"`). |
| **Mobile-first** | Designed for a **390×844px** viewport first (one-handed thumb reach for primary actions in the bottom 35% of the screen). Reception and Doctor views work cleanly on 390px phones and expand to a two-column split at `>= 768px`. |
| **User-centric** | Copy reflects the user's emotional state: calm reassurance for patients waiting on care, fast keyboard/tap ergonomics and zero guesswork for receptionists and doctors during clinic rush. |
| **Consistent** | Shared spacing (`4px` grid), type scale, semantic status badges, button hierarchy, and bottom-sheet patterns across all themes and roles. Themes alter colour and gentle illustration tone only—never layout. |
| **Accessible** | Minimum **44×44px** touch targets (48px for primary actions and list rows), **WCAG AA** text contrast (`>= 4.5:1` normal text, `>= 3.0:1` large text and input borders), visible `2px` focus rings for keyboard navigation, `aria-live="polite"` / `assertive` regions for queue updates and `patient:called`, and `prefers-reduced-motion` support. |

### The 8 Rules from `PROJECT.md` §14

1. **One primary action per screen wherever practical:** Every screen has a single filled `primary` button (or single primary interactive list goal, e.g., selecting a clinic). All secondary options use text links, inline icons, or overflow sheets.
2. **Avoid putting everything inside cards:** Page layouts rest directly on the canvas (`bg`) separated by `16px–24px` whitespace and `1px` `borderSubtle` dividers. Elevated/bordered containers (`surface`) are reserved exclusively for: (a) the single Hero status block (e.g., Next Appointment on Home, Live Queue Position), (b) interactive pickers (time slot pills, rating faces), and (c) modal/bottom sheets.
3. **Don't show every available feature simultaneously:** Features appear contextually by appointment state (`booked` shows Check-in / Running Late; `checked_in` shows Live Queue; `completed` shows 1–5 Rating). Unused actions are omitted, not shown disabled.
4. **Use progressive disclosure for advanced functionality:** Secondary patient actions (`Reschedule`, `Cancel`, `Running +10 min late`), optional booking fields (`reason`), optional profile demographics (`dateOfBirth`, `gender`, `accessibilityNeeds`), and staff row mutations (`Priority`, `Skip`, `Reorder`, `No-show`, `Cancel`) live behind `"More options"`, `"Manage"`, `"Add a short note"`, or row overflow sheets (`...`).
5. **Prefer familiar navigation over creative but confusing navigation:** Patients use a classic 4-tab Bottom Bar (`Home`, `Queue`, `Alerts`, `Profile`) and standard back-arrow linear booking steps. Staff use a clean top clinic/doctor selector and segmented tabs (`Queue`, `Arrivals`).
6. **Keep forms short and ask only for necessary information:** Registration asks only `name`, one `contact` (email or phone), and `password`. Booking confirmation asks only `visitCategory` (pre-defaulted to `general`) and an optional `reason`. Walk-in creation asks only `doctorId`, `name`, and optional `phone`/`priority`.
7. **Make mobile the primary consideration, not an afterthought:** All grids collapse to single-column vertical flow at `390px`; primary CTAs sit sticky at the bottom above safe-area insets; horizontal slot date pickers scroll cleanly with snap points.
8. **Don't sacrifice usability for visual aesthetics:** High-contrast legible typography (`16px` body minimum, `tabular-nums` on tokens and wait ranges) takes precedence over translucent glass effects, low-contrast pastels, or oversized decorative headers.

---

## 2. Warmth Layer Guidelines

The product USP is *"Healthcare that feels like a warm welcome."* Warmth is customer-facing only (patient views) and must **support calm clarity without slowing action**.

### Where Warmth Appears
- **Time-of-day personalised greeting:** Home screen opens with `GET /api/v1/experience` `greeting` (e.g., `"Good morning, Aarav"`), paired with a subtle, short reassuring subtitle (`"We're glad you're here."`).
- **Soft spot illustrations (max 96×96px):** Appears on Home (when no upcoming visit / empty state), Check-in confirmation, Live Queue waiting state (small calm spot graphic), and Post-Visit Thank-You. Rendered as simple inline SVGs using the active theme's `accentBg` + `primary` strokes.
- **Gentle motion:** Subtle `220ms` fade/slide transitions between booking steps, gentle breathing-ring expand/contract on the Tips breathing prompt (only when user taps or views it, disabled under `prefers-reduced-motion`).
- **Warm empty states:** Friendly, non-sterile phrasing with one helpful action (e.g., *"No visits booked yet. Ready when you are."* + `Book a visit`).
- **Tips, quotes, and breathing prompts:** Surfaced via `GET /api/v1/tips` on the Live Queue screen (below the fold / expandable calm strip), on the dedicated Tips view, and on Post-Visit Thank-You (`after_visit` tips).
- **Kind, reassuring microcopy:** Acknowledges uncertainty honestly (`"Dr. Mehta is running about 15 min behind—thank you for your patience."`).

### Where Warmth Must Stay Out of the Way
- **Never above or competing with the primary CTA:** On Home, Booking Confirmation, and Check-in, the primary action sits prominently without decorative banners pushing it below the fold.
- **Never obscuring urgent live states:** When `patient:called` fires, illustrations and tips collapse/recede immediately so Token Number + `"It's your turn"` + room/desk instruction take full visual priority.
- **Never in staff workflows (Reception & Doctor):** Reception and Doctor screens use neutral, crisp operational copy and zero illustrations, quotes, or personal theme palettes. Speed, scan-ability, and error prevention come first.
- **Never in error dialogs or cutoff warnings:** Errors stay warm in tone (non-blaming) but concise and direct so the user immediately sees the next step.

---

## 3. Design Tokens & WCAG AA Verification

### Spacing Scale (`4px` base grid)
- `space-1`: `4px` (tight icon-text gap)
- `space-2`: `8px` (chip gaps, stacked label-to-input)
- `space-3`: `12px` (list item internal vertical padding)
- `space-4`: `16px` (standard horizontal screen margin, row gaps)
- `space-5`: `20px` (section padding inside hero containers)
- `space-6`: `24px` (vertical separation between major page sections)
- `space-8`: `32px` (top breathing room above empty states / auth titles)
- `space-10`: `40px` (hero spacing)

### Border Radius Scale
- `radius-sm`: `8px` (badges, small chips, input focus outlines)
- `radius-md`: `12px` (text inputs, buttons, slot time pills, list highlight)
- `radius-lg`: `16px` (hero status container, bottom sheets top corners `16px 16px 0 0`)
- `radius-pill`: `9999px` (status pills, priority badges, theme selector chips)

### Touch Targets & Layout Dimensions
- **Minimum touch target:** `44×44px` on all icon buttons, links, checkboxes, and tab items.
- **Primary & secondary buttons:** `48px` height (`min-width: 120px`, full-width on mobile forms/sticky bars).
- **Selectable list rows:** `>= 56px` height (`12px` vertical padding + `44px` minimum hit area).
- **Mobile frame reference:** `390px` width, `16px` left/right gutters (`358px` content width).
- **Tablet / Desktop breakpoint:** `>= 768px` (max content width `640px` centered for Patient; `1120px` two-column workspace for Reception and Doctor).

### Typography Scale
- **Font Family:** `'Plus Jakarta Sans', 'Inter', system-ui, -apple-system, sans-serif` (clean humanist sans, warm open apertures).
- **Numeric rule:** `font-variant-numeric: tabular-nums` on all token numbers (`#14`), wait ranges (`15–20 min`), times (`10:30 AM`), and queue positions.

| Token | Size / Line-Height | Weight | Usage |
|---|---|---|---|
| `type-hero` | `36px / 42px` (`2.25rem`) | `700` | Live Queue token (`#08`), Position (`3rd`), `"Your turn"` |
| `type-h1` | `24px / 30px` (`1.5rem`) | `700` | Page title, greeting (`Good morning, Aarav`) |
| `type-h2` | `18px / 24px` (`1.125rem`) | `600` | Section headers, doctor name on hero, sheet title |
| `type-body` | `16px / 24px` (`1rem`) | `400` | Primary readable text, form inputs (prevents iOS zoom), tips |
| `type-body-med` | `16px / 24px` (`1rem`) | `600` | Button labels, row titles, clinic names |
| `type-sub` | `14px / 20px` (`0.875rem`) | `400 / 500` | Secondary metadata, addresses, slot durations, error hints |
| `type-caption` | `12px / 16px` (`0.75rem`) | `600` | Uppercase or pill labels, timestamps, tab labels, version badge |

### Elevation & Borders
- `elevation-0`: Flat on `bg` (`none`), separated by `1px solid borderSubtle`.
- `elevation-1`: `0 2px 8px rgba(15, 23, 20, 0.06)` + `1px solid borderSubtle` (Hero container, sticky bottom bar).
- `elevation-2`: `0 -4px 20px rgba(15, 23, 20, 0.12)` (Bottom sheets, modals, urgent `patient:called` alert).
- `focusRing`: `2px solid primary` with `2px` offset (`outline-offset: 2px`) on keyboard `:focus-visible`.

### Motion Tokens
- `motion-fast`: `150ms cubic-bezier(0.2, 0.8, 0.2, 1)` (button press, chip selection, badge update)
- `motion-base`: `220ms cubic-bezier(0.2, 0.8, 0.2, 1)` (bottom sheet slide-up, step transition)
- `motion-calm`: `4000ms ease-in-out infinite` (optional breathing circle on Tips screen only)
- **Reduced motion rule:** `@media (prefers-reduced-motion: reduce)` sets all transitions to `0ms` and disables breathing/pulse animations.

### Semantic Colour Tokens (Shared Across Themes)

| Role | Token | Hex | Contrast Verified |
|---|---|---|---|
| Success Text / Bg | `successText` / `successBg` | `#17603A` / `#E6F5EC` | **6.73:1** on bg, **7.58:1** on `#FFF` (AA Pass) |
| Warning Text / Bg | `warnText` / `warnBg` | `#7C4A03` / `#FEF4E2` | **6.78:1** on bg, **7.40:1** on `#FFF` (AA Pass) |
| Danger Text / Bg | `dangerText` / `dangerBg` | `#A61B2B` / `#FDEBED` | **6.50:1** on bg, **7.47:1** on `#FFF` (AA Pass) |
| Info Text / Bg | `infoText` / `infoBg` | `#184E77` / `#E6F1FA` | **7.65:1** on bg, **8.77:1** on `#FFF` (AA Pass) |

### Theme Palette Tokens & Verified WCAG AA Contrast

| Token | `soft` (Default) | `calm` | `bright` | `maternity` (Baby-friendly) |
|---|---|---|---|---|
| `bg` | `#FAF8F5` | `#F4F7FA` | `#FFFDF7` | `#FDF8F6` |
| `surface` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` | `#FFFFFF` |
| `surfaceAlt` | `#F2EFE9` | `#E8EFF6` | `#FEF3DC` | `#F8ECE8` |
| `text` | `#1F2421` (**14.87:1**) | `#18222F` (**14.92:1**) | `#221E1A` (**16.27:1**) | `#2B2123` (**14.83:1**) |
| `textMuted` | `#555E58` (**6.33:1**) | `#4E5D6C` (**6.29:1**) | `#5D554B` (**7.20:1**) | `#645256` (**6.91:1**) |
| `primary` | `#1E6B52` | `#1B5E8A` | `#0E6B6B` | `#9B3D57` |
| `onPrimary` | `#FFFFFF` (**6.40:1**) | `#FFFFFF` (**6.97:1**) | `#FFFFFF` (**6.30:1**) | `#FFFFFF` (**6.56:1**) |
| `accentBg` | `#E6F2ED` | `#E3EFF8` | `#E2F4F3` | `#FBE9EE` |
| `accentText` | `#144D3B` (**8.49:1**) | `#124364` (**8.93:1**) | `#094D4D` (**8.47:1**) | `#74293E` (**8.45:1**) |
| `borderSubtle` | `#D8D3CA` | `#CED9E5` | `#E4DAC8` | `#E8D5D9` |
| `borderStrong` (inputs) | `#7A827C` (**3.73:1** bg / **3.95:1** `#FFF`) | `#6F7E8D` (**3.87:1** bg / **4.16:1** `#FFF`) | `#7D7569` (**4.47:1** bg / **4.54:1** `#FFF`) | `#877277` (**4.24:1** bg / **4.46:1** `#FFF`) |

*All text pairs exceed `4.5:1`; all primary button fills exceed `6.3:1`; all interactive input borders exceed `3.0:1` (WCAG 2.1 SC 1.4.11).*

---

## 4. Theme Variants & Personalisation Rules

### Resolution Order (from `GET /api/v1/experience`)
1. **Explicit User Preference wins:** If `user.themePreference !== 'auto'`, `themeKey` resolves to the user's chosen theme (`soft | calm | bright | maternity`).
2. **Visit Context (when `auto`):** If the referenced appointment has `visitCategory === 'pregnancy'`, `themeKey` resolves to `maternity`.
3. **Optional Gender Suggestion (non-binding):** `GET /experience` may surface a changeable `suggestedThemeKey`, never silently locking or forcing a theme from gender alone.
4. **Default fallback:** `soft`.

### Privacy & Role Boundary
- Personalised themes (`soft`, `calm`, `bright`, `maternity`) apply **only on authenticated Patient views**.
- Staff screens (`Reception`, `Doctor`, `Clinic Admin`) always use a neutral clinical-sage/slate workspace palette (`calm`/`soft` base without illustrations or emotional theming).
- The UI exposes a one-tap theme switcher in **Profile & Preferences** (`auto`, `soft`, `calm`, `bright`, `maternity`), immediately persisting via `PATCH /api/v1/me`.

### What Changes vs. What Never Changes

| Aspect | Changes per Theme | Never Changes |
|---|---|---|
| **Colour & Contrast** | `bg`, `surfaceAlt`, `primary`, `accentBg`, `accentText`, `borderSubtle` | Semantic status colours (`success`, `warn`, `danger`), WCAG AA contrast minimums |
| **Illustrations** | `soft`: botanical leaf/warm mug; `calm`: soft wave/horizon; `bright`: sun rays/morning bloom; `maternity`: gentle cradle/heart-sprout | Spot-illustration max size (`96×96px`), non-blocking placement |
| **Greeting & Tips Tone** | `maternity` prioritizes `pregnancy` + `waiting` + `after_visit` tips and warm reassuring copy; other themes use `general` + appointment `visitCategory` tips | Greeting formula (`Good morning/afternoon/evening, {firstName}`), honesty rules (range wait, never a promise) |
| **Layout & Behaviour** | *None* | Spacing, type scale, radii, 44px+ touch targets, tab order, primary CTA placement, socket handling |

---

## 5. Component Inventory & States

Only components needed by MVP screens are defined below:

1. **Top App Bar (`AppBar`)**
   - *Content:* Back button (optional, `44×44px`), screen title (`type-h2`), right slot (connection pill `"Reconnecting..."` / `"Offline"` or single overflow icon).
   - *States:* `default`, `reconnecting` (amber inline pill), `offline` (muted banner strip below bar).
2. **Bottom Tab Bar (`PatientTabBar`)**
   - *Items (4):* `Home`, `Queue`, `Alerts` (with unread dot), `Profile`. Height `64px` + safe area.
   - *States:* `active` (`primary` icon + `600` label), `inactive` (`textMuted`), `badge` (unread count dot on Alerts).
3. **Staff Top Navigation (`StaffNavBar`)**
   - *Content:* Clinic name, live socket status dot (`Live` / `Syncing`), quick role view tabs (`Queue` | `Arrivals` on Reception), Doctor `Delay/Break` status chip.
4. **Primary Button (`BtnPrimary`) & Secondary / Destructive Button (`BtnSecondary`, `BtnDanger`)**
   - *Size:* `48px` height, `radius-md` (`12px`), full-width in forms and sticky bars.
   - *States:* `default`, `hover` (8% darker), `focus-visible` (`2px` outer ring), `pressed` (`scale(0.98)`), `loading` (inline spinner + `"Booking..."`, locked against double-submit), `disabled` (50% opacity, non-interactive).
5. **Form Input (`TextField`) & Reason Textarea (`TextArea`)**
   - *Size:* `48px` height (`TextField`), `96px` min height (`TextArea`, live counter `0/250`).
   - *States:* `default` (`borderStrong`), `focus` (`2px primary`), `filled`, `error` (`dangerText` border + inline hint directly below), `disabled`.
6. **Open List Row (`ListRow`)**
   - *Usage:* Clinic list, Doctor list, Notifications, Reception/Doctor queue entries. Uses `1px` `borderSubtle` bottom divider—no surrounding card boxes.
   - *States:* `default`, `hover/pressed` (`surfaceAlt` flash), `selected` (`accentBg` + check icon), `disabled` (muted).
7. **Slot Date Strip & Time Pill (`SlotChip`)**
   - *Usage:* Horizontal scrollable clinic-local date pills (`Today, 2 Dec`, `Wed, 3 Dec`) + 3-column grid of time pills (`10:00 AM`). Min height `44px`.
   - *States:* `available` (`surface` + `borderStrong`), `selected` (`primary` fill + `onPrimary`), `disabled/unavailable`, `loading` (skeleton pills).
8. **Status & Priority Badge (`StatusPill`)**
   - *Mapping:* `booked` (`info`), `waiting` / `checked_in` (`accentBg/accentText`), `called` (`success` + bold border), `in_consultation` (`primary` solid), `skipped` / `delayed` (`warn`), `cancelled` / `no_show` (`danger`), `completed` / `done` (`surfaceAlt` + `textMuted`), `priority` (`dangerBg/dangerText` `"Priority"`).
9. **Hero Status Surface (`HeroSurface`)**
   - *Usage:* Next Appointment (Home), Live Queue Position/Token, Active Consultation (Doctor). The *only* elevated container on patient screens (`surface`, `elevation-1`, `radius-lg`).
10. **Bottom Sheet / Modal (`ActionSheet`)**
    - *Usage:* Progressive disclosure for Cancel, Reschedule Confirm, Running Late, Add Walk-in, Priority, Skip, Reorder, No-show, Delay/Break. Includes drag handle, `44×44px` Close `×`, body, and one primary confirm CTA.
11. **Calm Tip Strip (`TipStrip`)**
    - *Usage:* `accentBg` subtle strip or open blockquote with category tag (`Breathing`, `What to expect`, `Care tip`). Supports `"Next tip"` tap (`44×44px`).
12. **Emoji Rating Picker (`RatingRow`)**
    - *Usage:* 5 horizontal `48×48px` accessible buttons (`1` to `5`, clear numeric + text label below each face so meaning is unambiguous).
    - *States:* `unselected`, `selected` (`accentBg` + `2px primary` border), `submitted` (locked).
13. **Inline Alert Banner (`AlertBanner`) & Skeleton (`SkeletonBlock`)**
    - *Usage:* Top-of-content non-blocking banners for `doctor:delay`, `offline`, `SLOT_TAKEN`, `QUEUE_CHANGED`, etc., with an explicit recovery action link/button.

---

## 6. Navigation Model per Role

| Role | Mobile (`390px`) Navigation | Tablet / Desktop (`>= 768px`) Adaptation |
|---|---|---|
| **Patient** | **4-tab Bottom Bar:** `Home`, `Queue`, `Alerts`, `Profile`. Unauthenticated users see `Login` / `Register` only. Linear flows (`Choose Clinic → Choose Doctor → Choose Slot → Confirm Booking`, `Reschedule`, `Post-Visit Rating`) hide the bottom tab bar and show a Top App Bar with Back + sticky bottom Primary CTA. | Centered single column (`max-width: 560px`) with top horizontal nav bar replacing bottom tabs (`Home`, `Queue`, `Alerts`, `Profile`). |
| **Receptionist** | **Top Clinic Header** (`Clinic Name`, `Live` status dot) + **2-tab Segmented Bar** (`Live Queue` / `Arrivals Check-in`) + **Horizontal Doctor Filter Chips** (`All` or specific doctor) + floating/header `"Walk-in"` button. Queue row tap opens `ActionSheet` for Priority, Skip, Reorder, No-show, Cancel. | Two-column layout (`max-width: 1120px`): Left `380px` panel = Doctor selector + Booked Arrivals ready to check in; Right fluid panel = Active doctor's live queue + inline Walk-in trigger. |
| **Doctor** | **Top Header** (`Dr. Name`, `Today · DD MMM`, `Delay/Break` pill) + **Pinned Current/Called Patient Hero** at top + **Scrollable Waiting Queue List** below + **Sticky Bottom Primary CTA** (`Call Next` / `Start Consultation` / `Complete Consultation`). | Two-column layout (`max-width: 1080px`): Left `420px` panel = Current/Called Patient consultation controls + Delay/Break status; Right fluid panel = Waiting & Completed queue list. |
| **Clinic Admin** | Simple stacked list menu (`Clinic Profile`, `Staff Accounts`, `Doctors & Schedules`, `Today's Overview`) — lowest priority, details deferred. | Simple sidebar + detail form. |

---

## 7. Screen Inventory

### A. Patient Screens (Build First)

#### A1. Register
- **Purpose:** Create a new patient account with minimal friction.
- **Single Primary Action:** `Create account` (`POST /api/v1/auth/register`).
- **Content & Data Shown (`RULES.md`):**
  - `name` (required text input)
  - Contact mode toggle (`Phone` or `Email` — at least one required: `phone` E.164 or `email`)
  - `password` (10–72 chars, show/hide toggle, inline strength hint `"At least 10 characters"`)
  - Response saves `{ user: { id, name, role: 'patient' }, accessToken }` + HttpOnly refresh cookie.
- **Secondary Actions (Progressive Disclosure):** `"Already have an account? Sign in"` text link below CTA.
- **States:**
  - *Loading:* Button spinner (`"Creating your account..."`), inputs locked.
  - *Empty:* N/A (entry form).
  - *Error:* `CONTACT_TAKEN` -> inline hint under contact input with `"Sign in instead"` link; `VALIDATION_ERROR` -> field-level messages; `RATE_LIMITED` -> banner with wait guidance.
  - *Offline:* Banner `"You're offline. Reconnect to create an account."` + disabled submit.
- **Sample Warm Copy:**
  - Title: `"Welcome! Let's get you set up"`
  - Subtitle: `"Just your name, a way to reach you, and a password."`

#### A2. Login
- **Purpose:** Sign in an existing patient (or staff member—routes by `user.role`).
- **Single Primary Action:** `Sign in` (`POST /api/v1/auth/login`).
- **Content & Data Shown (`RULES.md`):**
  - `contact` (email or phone)
  - `password` (with show/hide toggle)
  - Response `{ user: { id, name, role, clinicId? }, accessToken }`; client immediately calls `GET /api/v1/me` to hydrate full profile (`doctorId?`, `themePreference`, `preferredLanguage`, `travelMinutes`).
- **Secondary Actions (Progressive Disclosure):** `"New here? Create a patient account"` link below CTA.
- **States:**
  - *Loading:* Button spinner (`"Signing in..."`).
  - *Empty:* N/A.
  - *Error:* `UNAUTHORIZED` -> `"That contact or password didn't match. Please try again."`; `RATE_LIMITED` -> `"Too many attempts. Please pause a few minutes before trying again."`
  - *Offline:* `"Offline—check your connection to sign in."`
- **Sample Warm Copy:**
  - Title: `"Welcome back"`
  - Subtitle: `"Sign in to check your appointment or live queue."`

#### A3. Home
- **Purpose:** Greet the patient warmly, orient them to their single next active appointment (or prompt to book), and offer one unmistakable next step.
- **Single Primary Action (contextual):**
  - If no active upcoming appointment: `Book a visit` (navigates to A4 Choose Clinic).
  - If `status === 'booked'` and within check-in window (`60 min` before start to `NO_SHOW_GRACE_MINUTES` after): `Check in now` (triggers `POST /api/v1/appointments/:id/check-in`).
  - If `status === 'booked'` outside check-in window: `View visit details` (or `Book another visit` secondary).
  - If `status === 'checked_in'` or `'in_consultation'` (or active linked walk-in): `Open live queue` (navigates to A13 Live Queue).
  - If most recent visit is `completed` and unrated: subtle prompt `Share quick feedback` (navigates to A14).
- **Content & Data Shown (`RULES.md`):**
  - `GET /api/v1/experience?appointmentId=...`: `greeting` (`"Good morning, Aarav"`), `themeKey`, `clinicLocalTime`.
  - `GET /api/v1/appointments?status=booked,checked_in,in_consultation&limit=5` (or single next appointment): `id`, `clinicId`, `doctorId`, `startAt`, `endAt`, `status`, `visitCategory` *(see Backend Gap #1 for doctor/clinic display names)*.
  - `GET /api/v1/tips?context=general&appointmentId=...` (1 brief tip below the hero, never competing with CTA).
  - Unread badge check via `GET /api/v1/notifications?limit=1`.
- **Secondary Actions (Progressive Disclosure):** `"Manage visit"` link on HeroSurface (opens A8 Appointment Detail); `"All past & upcoming visits"` link below hero; `"Book another visit"` text button when an appointment already exists.
- **States:**
  - *Loading:* Skeleton greeting line + HeroSurface placeholder (`height: 168px`).
  - *Empty (no upcoming visits):* Warm spot illustration (`96×96px`), `"No visits scheduled right now. Ready whenever you need care."`, Primary CTA `Book a visit`.
  - *Error:* Inline retry banner (`"Couldn't load your latest schedule."` + `Try again`).
  - *Offline / Reconnecting:* Top subtle pill `"Offline · Showing last saved visit"`; Check-in CTA disabled with helper `"Reconnect to check in."`
- **Sample Warm Copy:**
  - Greeting: `"Good morning, Aarav"`
  - Sub-line: `"Your visit with Dr. Priya Mehta is today at 10:30 AM."`
  - Leave-now nudge (if notification present): `"Time to head out soon — allow about 15 min to reach Sunrise Clinic."`

#### A4. Choose Clinic
- **Purpose:** Let the patient pick an active clinic to book with.
- **Single Primary Action:** Tap a clinic row to proceed (`GET /api/v1/clinics`).
- **Content & Data Shown (`RULES.md`):**
  - List of active clinics: `name`, `address`, `contactPhone?`, today's `openingHours` formatted in clinic `timezone` (e.g., `"Open today 09:00 – 18:00"`).
  - Pagination trigger `"Show more clinics"` using `nextCursor` if present.
- **Secondary Actions (Progressive Disclosure):** Expand `"View full weekly hours & phone"` inside row via small info toggle (only if needed).
- **States:**
  - *Loading:* 4 open list-row skeletons.
  - *Empty:* `"No clinics are open for online booking right now."` + `"Refresh"` button.
  - *Error:* Inline error banner + `Retry`.
  - *Offline:* Cached list if available with `"Offline"` pill, or offline retry prompt.
- **Sample Warm Copy:**
  - Header: `"Where would you like to visit?"`
  - Helper: `"Pick a clinic to see available doctors and today's timings."`

#### A5. Choose Doctor
- **Purpose:** Select a practitioner at the chosen clinic.
- **Single Primary Action:** Tap a doctor row to pick a time slot (`GET /api/v1/clinics/:clinicId/doctors`).
- **Content & Data Shown (`RULES.md`):**
  - Header context: selected clinic `name`.
  - Per doctor row: `photoUrl?` (fallback initials avatar with `accentBg`), `name`, `speciality`, `defaultDurationMinutes` (e.g., `"~15 min consultation"`), `bio?` (2-line clamp).
  - Pagination via `nextCursor`.
- **Secondary Actions (Progressive Disclosure):** Tap `"Read bio"` if `bio` exceeds 2 lines (expands inline).
- **States:**
  - *Loading:* 3 doctor row skeletons (avatar circle + 2 text lines).
  - *Empty:* `"No doctors are currently listed for this clinic."` + `"Choose another clinic"`.
  - *Error:* `"Couldn't load doctors right now."` + `Retry`.
  - *Offline:* Offline banner + retry.
- **Sample Warm Copy:**
  - Header: `"Who would you like to see?"`
  - Clinic sub-header: `"Sunrise Health Clinic"`

#### A6. Choose Slot (Date and Time)
- **Purpose:** Pick an available date (within the rolling 14-day window) and time slot for the chosen doctor.
- **Single Primary Action:** Select one time slot pill and tap sticky bottom `Continue` (navigates to A7 Confirm Booking).
- **Content & Data Shown (`RULES.md`):**
  - `GET /api/v1/doctors/:doctorId/slots?from=YYYY-MM-DD&to=YYYY-MM-DD` (clinic-local dates, max 14 days).
  - Top horizontal scrollable date chips (`Today · 2 Dec`, `Thu · 3 Dec`, etc.) showing count or dot for days with available slots.
  - Time pills grouped cleanly into `Morning`, `Afternoon`, `Evening` in clinic timezone (`startAt` – `endAt`, e.g., `10:30 AM`).
  - Only `status: 'available'` future slots are returned by the backend.
- **Secondary Actions (Progressive Disclosure):** `"Switch doctor"` link in Top App Bar.
- **States:**
  - *Loading:* Date chips + 9 pill placeholders.
  - *Empty (no slots on selected day):* `"No open slots on this day."` + quick button `"Jump to next available day"` (jumps to earliest returned slot date) or `"Try another doctor"` if all 14 days empty.
  - *Error:* `VALIDATION_ERROR` / network failure -> inline retry.
  - *Offline:* `"Reconnect to view live slot availability."`
- **Sample Warm Copy:**
  - Header: `"Pick a time that works for you"`
  - Footer hint: `"Times are shown in Sunrise Clinic local time (IST)."`

#### A7. Confirm Booking
- **Purpose:** Capture minimal visit context (`visitCategory`, optional `reason`), confirm details, and atomically reserve the slot using an `Idempotency-Key`.
- **Single Primary Action:** `Confirm booking` (`POST /api/v1/appointments` with `Idempotency-Key` header + `{ slotId, visitCategory, reason? }`).
- **Content & Data Shown (`RULES.md`):**
  - Summary block (`HeroSurface`): Clinic `name`, Doctor `name` & `speciality`, formatted date & time (`startAt` – `endAt`).
  - `visitCategory` chip selector (`general` default, `pregnancy`, `child`, `follow_up`, `other`). *Note:* Selecting `pregnancy` immediately previews/applies the `maternity` theme warmth once confirmed (`GET /experience?appointmentId=...`).
  - Progressive disclosure toggle (`"+ Add a short note for the doctor (optional)"`) -> reveals `reason` textarea (`max 250 chars`, live counter).
- **Secondary Actions (Progressive Disclosure):** `"Change time"` text button in summary / back arrow.
- **States:**
  - *Loading:* Button locked with `"Reserving your slot..."` (reusing the same `Idempotency-Key` on retry if network drops).
  - *Empty:* N/A.
  - *Error:*
    - `409 SLOT_TAKEN`: Warm banner `"Someone just booked 10:30 AM a moment ago. Your card wasn't charged—let's pick another open time."` + Primary CTA shifts to `Pick another slot` (returns to A6 and refreshes slots).
    - `409 DUPLICATE_BOOKING`: `"You already have an active visit overlapping this time or with Dr. Mehta today."` + `View existing visit`.
    - `409 IDEMPOTENCY_CONFLICT`: Regenerates key if body changed and retries safely.
  - *Offline:* `"You're offline. Reconnect to confirm your booking."`
- **Sample Warm Copy:**
  - Header: `"Almost done"`
  - Privacy note under `reason`: `"Shared only with your care team at the clinic."`
  - CTA: `"Confirm booking"`

#### A8. Appointment Detail
- **Purpose:** View full details of a booked, checked-in, completed, cancelled, or no-show appointment and reach the right contextual next step.
- **Single Primary Action (contextual by `appointment.status`):**
  - `booked` (in check-in window): `Check in now` (A11)
  - `booked` (before check-in window): `View clinic & prep tips` (or `Book another` / none; keeps focus on visit info)
  - `checked_in` / `in_consultation`: `Open live queue` (A13)
  - `completed` (if not rated): `Rate your visit` (A14)
  - `cancelled` / `no_show`: `Book a new time` (A5)
- **Content & Data Shown (`RULES.md`):**
  - `GET /api/v1/appointments/:id`: `status` badge, `startAt`–`endAt`, `clinicLocalDate`, `visitCategory`, `reason?`, `lateNoticeMinutes?`, `checkedInAt?`, `startedAt?`, `completedAt?`, `cancelledAt?`, `rescheduleHistory` (count/timestamps if rescheduled).
  - Clinic address + contact phone (`tel:` link).
- **Secondary Actions (Progressive Disclosure):** `"Manage visit"` drawer/menu containing only valid actions for current status:
  - When `booked`: `Running 10 min late` (only if `lateNoticeMinutes == null` and before `startAt`), `Reschedule` (A10), `Cancel visit` (A9).
  - When `checked_in`: `Cancel visit` (only if staff/within policy; patient self-cancel is `booked` only per `RULES.md` line 61—so `Cancel` is hidden for patient once `checked_in`!).
- **States:**
  - *Loading:* Skeleton summary lines.
  - *Empty / Not found:* `NOT_FOUND` -> `"We couldn't find that appointment."` + `Back to Home`.
  - *Error:* Inline retry banner.
  - *Offline:* Cached appointment shown with `"Offline · Status may have updated"` pill.
- **Sample Warm Copy:**
  - `booked` helper: `"Check-in opens 60 minutes before your 10:30 AM visit."`
  - `lateNoticeMinutes === 10` badge: `"10-min late notice sent — we've noted you're on your way."`

#### A9. Cancel Appointment (Sheet / Confirmation View)
- **Purpose:** Confirm cancellation clearly and show whether the patient is inside or outside the 30-minute self-cancel cutoff.
- **Single Primary Action:** `Yes, cancel visit` (`POST /api/v1/appointments/:id/cancel` with `{ reason? }`).
- **Content & Data Shown (`RULES.md`):**
  - Appointment date/time + doctor name.
  - Optional short cancellation `reason` input (revealed behind `"Add a note (optional)"` for patients; required for staff).
  - Clear policy notice: *"Free to cancel up to 30 minutes before your start time."*
- **Secondary Actions (Progressive Disclosure):** `Keep my appointment` (closes sheet) or `Reschedule instead` text link (routes to A10).
- **States:**
  - *Loading:* `"Cancelling..."` spinner.
  - *Error:* `403 CUTOFF_PASSED` -> `"Your visit starts in under 30 minutes, so online cancellation has closed. Please call the clinic desk so they can help."` + `Call clinic` (`tel:`) button; `409 ILLEGAL_TRANSITION` -> refreshes appointment state.
  - *Offline:* Disabled with `"Reconnect to cancel."`
- **Sample Warm Copy:**
  - Title: `"Need to cancel this visit?"`
  - Post-cancel confirmation: `"Your 10:30 AM slot has been released. Take care, and rebook anytime."`

#### A10. Reschedule Appointment
- **Purpose:** Atomically move a `booked` appointment to a new slot without risking losing the existing booking if the target slot is taken.
- **Single Primary Action:** `Confirm new time` (`POST /api/v1/appointments/:id/reschedule` with `Idempotency-Key` + `{ newSlotId }`).
- **Content & Data Shown (`RULES.md`):**
  - Current slot banner at top (`"Current: Today, 10:30 AM"` — reassuring note: `"Your current time stays safe until your new one is confirmed."`).
  - Date & slot picker (`GET /api/v1/doctors/:doctorId/slots?from=...&to=...`).
  - Updated `rescheduleHistory` shown on completion.
- **Secondary Actions (Progressive Disclosure):** `Keep current time` (back).
- **States:**
  - *Loading:* Slot list skeleton; on submit `"Moving your booking..."`.
  - *Empty:* `"No other slots available in the next 14 days."`
  - *Error:* `409 SLOT_TAKEN` -> `"That new time was just taken. Good news: your original 10:30 AM booking is still intact."` + refreshes slots; `409 ILLEGAL_TRANSITION` -> `"Checked-in visits can't be rescheduled online."`
  - *Offline:* Reconnect message.
- **Sample Warm Copy:**
  - Header: `"Pick a new time"`
  - Sub-copy: `"Your current 10:30 AM slot stays reserved while you browse."`

#### A11. Check-in (Prompt / Confirmation View)
- **Purpose:** Confirm arrival at (or near) the clinic and obtain a live queue token atomically.
- **Single Primary Action:** `Check in now` (`POST /api/v1/appointments/:id/check-in`).
- **Content & Data Shown (`RULES.md`):**
  - Doctor name, scheduled `startAt`, clinic name.
  - Pre-check-in note: `"You'll receive your live token number and estimated wait right away."`
  - On success (`200 { queueEntry: { id, tokenNumber, status: 'waiting' }, queueVersion }`): transitions immediately into A13 Live Queue.
- **Secondary Actions (Progressive Disclosure):** `"Running 10 min late?"` link (opens A12) if before `startAt` and not yet checked in.
- **States:**
  - *Loading:* `"Assigning your token..."`.
  - *Error:* `409 ILLEGAL_TRANSITION` -> either `"Check-in opens 60 minutes before your visit (at 9:30 AM)."` or `"The self check-in grace window has passed—please speak with reception and they can still check you in if possible."` `409 ALREADY_CHECKED_IN` -> opens Live Queue seamlessly.
  - *Offline:* `"Reconnect to check in."`
- **Sample Warm Copy:**
  - Title: `"Ready to check in?"`
  - Helper: `"Only tap when you've arrived or are just stepping inside."`

#### A12. Running Late (`+10 min` Sheet)
- **Purpose:** Let a patient running slightly behind send a one-tap 10-minute notice before check-in so their later queue entry accounts for it gracefully.
- **Single Primary Action:** `Let clinic know (+10 min)` (`POST /api/v1/appointments/:id/running-late` with `{ minutes: 10 }`).
- **Content & Data Shown (`RULES.md`):**
  - Scheduled `startAt` and honest explanation: *"This lets reception know you're on your way and adjusts your queue timing once you check in. Please still arrive within the clinic's grace window."*
  - Shows `{ appointmentId, lateNoticeMinutes: 10, queued: false }` confirmation.
- **Secondary Actions (Progressive Disclosure):** `"Need a different day? Reschedule"` link, `"Never mind"` close.
- **States:**
  - *Loading:* `"Sending note..."`.
  - *Error:* `409 ILLEGAL_TRANSITION` -> `"Late notice can only be sent once before your appointment start time."`
  - *Offline:* `"Reconnect to send your late notice."`
- **Sample Warm Copy:**
  - Title: `"Running a few minutes behind?"`
  - Confirmation: `"Got it — we've shared a 10-minute heads-up with the clinic. Travel safely."`

#### A13. LIVE QUEUE Screen
- **Purpose:** Give the checked-in patient an honest, flicker-free, zero-refresh view of their token, queue position, estimated wait range, doctor delays, and turn-called alert.
- **Single Primary Action (by state):**
  - *Waiting:* `View calming tips` (scrolls/opens A16 Tips) or subtle `Check-in` if opened early from `booked` state.
  - *Called (`status === 'called'`):* `I'm heading in` (acknowledges alert locally / clears chime) + prominent instruction.
  - *In consultation:* Passive status view (no competing CTA).
  - *Done / Completed:* `Share quick feedback` (routes to A14).
- **Content & Data Shown (`RULES.md`):**
  - `GET /api/v1/me/queue?appointmentId=...` + Socket events (`queue:position`, `patient:called`, `doctor:delay`, `appointment:updated`):
    - **Token Pill:** `#08` (`tokenNumber`, `tabular-nums`)
    - **Waiting State:** Position (`"2nd in line"` / `"1 person ahead of you"` from `position`), honest range (`estimate.label`, e.g., `"about 15–20 min"`, never a single-minute countdown promise), `"Updated just now"` (`asOf`).
    - **Pre-check-in (`booked`) State:** `position: null`, `estimate: null` -> shows `"Check in when you arrive to see your live position"` + `Check in now` CTA (honesty rule: never show position before check-in).
    - **Doctor Delay State (`doctor:delay`):** Warm `warnBg` `AlertBanner` at top: `message` (e.g., `"Dr. Mehta is running about 15 min behind schedule. Thank you for your patience."`) + updated `estimate.label`.
    - **Called State (`patient:called` or `status === 'called'`):** High-contrast `successBg` HeroSurface: `"It's your turn, Aarav!"`, Token `#08`, `patient:called.message` (`"Please head to Dr. Mehta's room now."`), `0 min` wait.
    - **Calm Waiting Strip (below HeroSurface):** 1 contextual tip from `GET /api/v1/tips?context=waiting&appointmentId=...` + `"Try a 30s breathing pause"` toggle.
    - *Privacy strictly enforced:* Shows **only** the patient's own token, status, position, and wait estimate—never other patients' names or tokens.
- **Secondary Actions (Progressive Disclosure):** `"Appointment details"` link in header; `"Next tip"` / `"Breathing guide"` inside Calm Waiting strip.
- **States:**
  - *Loading:* Fixed-height HeroSurface skeleton (`220px`) + Tip strip skeleton so layout doesn't jump.
  - *Empty (no active checked-in visit):* `"You're not in a live queue right now."` + `View upcoming visits` / `Book a visit`.
  - *Error:* Non-destructive banner `"Trouble refreshing live updates."` + `Refresh now`.
  - *Offline / Reconnecting:* Top amber pill `"Reconnecting..."` while preserving last known `queueVersion` data; on reconnect fetches `GET /api/v1/me/queue` snapshot first.
- **Sample Warm Copy:**
  - Waiting sub-line: `"Updates automatically — no need to refresh."`
  - Estimate disclaimer: `"Estimated wait is a guide and may shift slightly if a visit takes longer."`

#### A14. Post-Visit Thank-You with 1–5 Rating
- **Purpose:** Thank the patient warmly after consultation completion, surface an after-visit care tip, and collect a one-tap 1–5 rating.
- **Single Primary Action:** `Submit rating` (or tapping a 1–5 emoji face + `Send feedback` -> `POST /api/v1/appointments/:id/feedback` with `{ rating: 1..5 }`).
- **Content & Data Shown (`RULES.md`):**
  - Warm spot illustration (`96×96px`), `"Thank you for visiting today, Aarav"`
  - 5 accessible emoji rating buttons (`1` Very rough → `5` Felt really cared for)
  - 1 `after_visit` tip from `GET /api/v1/tips?context=after_visit&appointmentId=...`
  - Zero free-text clinical input (matches `feedback` schema `{ rating: 1..5 }` only).
- **Secondary Actions (Progressive Disclosure):** `"Skip for now"` / `"Back to Home"` text link.
- **States:**
  - *Loading:* Rating buttons disabled while submitting.
  - *Empty / Already rated:* `409 ILLEGAL_TRANSITION` -> `"Thanks! Your feedback for this visit was already saved."` + `Back to Home`.
  - *Error:* Inline retry `"Couldn't save your rating. Tap to try again."`
  - *Offline:* `"Reconnect to send your rating."`
- **Sample Warm Copy:**
  - Title: `"Wishing you a smooth recovery"`
  - Prompt: `"How did your visit feel today?"`
  - Saved state: `"Thank you! Your feedback helps our clinic care even better."`

#### A15. Notifications
- **Purpose:** Show chronological reminders, leave-now alerts, doctor delay messages, and turn-called notifications, with read tracking.
- **Single Primary Action:** Tap an unread notification to mark read (`POST /api/v1/notifications/:id/read`) and navigate to the relevant visit/queue *(see Backend Gap #4 regarding `appointmentId` in list response)*.
- **Content & Data Shown (`RULES.md`):**
  - `GET /api/v1/notifications?cursor=...&limit=20`: `items: [{ id, kind, message, createdAt, readAt? }]`
  - Unread items show a small `primary` dot and `600` weight; `kind` maps to a friendly icon (`reminder_24h`, `reminder_1h`, `leave_now`, `doctor_delay`, `patient_called`, `post_visit`).
  - Pagination button `"Load older alerts"` (`nextCursor`).
- **Secondary Actions (Progressive Disclosure):** `"Mark as read"` button on individual rows without navigating.
- **States:**
  - *Loading:* 5 notification row skeletons.
  - *Empty:* Warm illustration + `"You're all caught up. We'll notify you before your next visit or if the queue moves."`
  - *Error:* Inline retry.
  - *Offline:* Cached notifications shown with `"Offline"` badge.
- **Sample Warm Copy:**
  - `leave_now` sample: `"Time to head toward Sunrise Clinic — allowing 15 min travel, Dr. Mehta should be ready around 10:30 AM."`

#### A16. Tips (Calm Waiting & Care Tips)
- **Purpose:** Provide calming tips, guided breathing prompts, and `"what to expect"` info in the patient's preferred language (`en`, `hi`, `hinglish`).
- **Single Primary Action:** Filter context pill (`Waiting`, `What to expect`, `Breathing`, `After visit`) or `"Next tip"` (`GET /api/v1/tips?context=...&appointmentId=...`).
- **Content & Data Shown (`RULES.md`):**
  - `items: [{ id, text, category }]`, `nextCursor?`.
  - When `Breathing` context is active, displays an optional simple `4s in · 4s hold · 4s out` soft circle visualizer (`Start calming breath` / `Pause`, disabled under `prefers-reduced-motion`).
  - Small honest footer: `"General wellness & visit tips — ask your doctor for medical advice."`
- **Secondary Actions (Progressive Disclosure):** `"Change language"` link -> jumps to A17 Profile & Preferences.
- **States:**
  - *Loading:* 3 tip skeletons.
  - *Empty:* `"No tips in this topic yet — try 'Waiting' or 'General'."`
  - *Error:* Inline retry.
  - *Offline:* Shows last fetched tips if cached.
- **Sample Warm Copy:**
  - Header: `"A calm pause while you wait"`
  - Sample `what_to_expect` tip: `"Your doctor reviews your short note before calling your token, so you won't have to repeat everything twice."`

#### A17. Profile & Preferences
- **Purpose:** Manage basic account contact details and personalisation settings (`themePreference`, `preferredLanguage`, `travelMinutes`, optional `dateOfBirth`, `gender`, `accessibilityNeeds`).
- **Single Primary Action:** `Save preferences` (`PATCH /api/v1/me`).
- **Content & Data Shown (`RULES.md`):**
  - `GET /api/v1/me`:
    - *Visible immediately:* `name`, `email?`, `phone?`
    - *Personalisation:* `themePreference` radio pills (`Auto (recommended)`, `Soft`, `Calm`, `Bright`, `Maternity`), `preferredLanguage` (`English`, `Hindi`, `Hinglish`), `travelMinutes` stepper (`5`–`90` min, default `10`, used for `leave_now` alerts).
    - *Sign out* button at bottom (`POST /api/v1/auth/logout`).
- **Secondary Actions (Progressive Disclosure):** Collapsible `"Optional details (skip anytime)"` accordion containing:
  - `dateOfBirth` (date input)
  - `gender` (free/self-described text or optional quick chips + clear button, explicit note `"Optional — never used to force a theme or queue order"`)
  - `accessibilityNeeds` (multi-select tags, e.g., `Wheelchair access`, `Large text`, `Hearing support`, with clear note `"Saved to your profile for future clinic support"`).
- **States:**
  - *Loading:* Form skeleton; save button shows `"Saving..."`.
  - *Empty:* Optional fields blank with friendly placeholders.
  - *Error:* `409 CONTACT_TAKEN` -> `"That email or phone is already linked to another account."`; `VALIDATION_ERROR` -> field message.
  - *Offline:* `"Reconnect to update your profile."`
- **Sample Warm Copy:**
  - Theme helper: `"Auto adapts gently to your visit (for example, baby-friendly colours for pregnancy visits). Pick any look anytime."`
  - Travel time helper: `"Used only to send a friendly 'time to leave' reminder."`

---

### B. Reception Screens

*Design note: Zero illustrations, zero personal themes, high-contrast operational clarity. Staff never see patient `gender` or `dateOfBirth` (`RULES.md` §9).*

#### B1. Queue by Doctor (Reception Dashboard)
- **Purpose:** Give front-desk staff an instant, real-time view of every doctor's queue for today (`clinicLocalDate`) and rapid access to row actions and walk-ins.
- **Single Primary Action:** `+ Add walk-in` button (opens B2) or select a queue row to act (`ActionSheet` for B4–B8).
- **Content & Data Shown (`RULES.md`):**
  - `GET /api/v1/clinics/:clinicId/reception/queue?date=...&doctorId=...` + Socket room `clinic:{clinicId}:reception` (`queue:updated`, `doctor:delay`).
  - Horizontal Doctor tabs (`Dr. Mehta (6)`, `Dr. Rao (3)`).
  - Ordered rows per doctor: `position` (for `waiting`), `tokenNumber` (`#08`), `displayName`, `type` (`Scheduled` / `Walk-in`), `status` badge (`waiting`, `called`, `in_consultation`, `skipped`), `priority` badge if true, `appointmentId?`. *(Note: `staffQueueProjection` includes operational details; see Backend Gap #6).*
  - Pinned top row if a patient is `called` or `in_consultation`.
  - Segmented top toggle to switch to **Arrivals / Booked Check-in** (`B3`) on mobile (side-by-side at `>= 768px`).
- **Secondary Actions (Progressive Disclosure):** Tap any row (or `...` `44×44px` button) to open the **Queue Entry ActionSheet** containing valid actions (`Priority`, `Skip`, `Reorder`, `No-show`, `Cancel`).
- **States:**
  - *Loading:* 6 operational row skeletons.
  - *Empty:* `"No patients in Dr. Mehta's queue yet today."` + `Add walk-in` / `View booked arrivals`.
  - *Error:* `"Could not sync queue."` + `Retry`.
  - *Offline / Reconnecting:* Top red/amber status chip `"Reconnecting · Actions paused"` + disable mutating actions until synced.
- **Sample Copy:**
  - Header: `"Front Desk · Sunrise Clinic"`
  - Order caption: `"Server order: Priority → On-time / Check-in → Token"`

#### B2. Add Walk-in (Sheet / View)
- **Purpose:** Register a walk-in patient into a doctor's today queue and assign an atomic token immediately.
- **Single Primary Action:** `Issue token & add to queue` (`POST /api/v1/clinics/:clinicId/walk-ins` with `{ doctorId, name, phone?, patientId?, priority? }`).
- **Content & Data Shown (`RULES.md`):**
  - `doctorId` selector (pre-filled from active doctor tab)
  - `name` (required)
  - `phone` (optional)
  - `priority` toggle (`false` default; label `"Urgent / Priority"`)
- **Secondary Actions (Progressive Disclosure):** `"Link registered patient ID (optional)"` expandable field (`patientId`) *(see Backend Gap #7 regarding patient search)*.
- **States:**
  - *Loading:* `"Generating token..."`.
  - *Error:* `409 DUPLICATE_BOOKING` -> `"This registered patient already has an active entry in Dr. Mehta's queue today."`; `VALIDATION_ERROR` -> field highlight.
  - *Offline:* Disabled (`"Reconnect to issue a walk-in token"`).
- **Sample Copy:**
  - Sheet title: `"Add walk-in patient"`
  - Toast on success: `"Token #12 added to Dr. Mehta's queue."`

#### B3. Check-in a Patient (Booked Arrivals View)
- **Purpose:** Let reception quickly find today's `booked` scheduled appointments and check patients in at the desk.
- **Single Primary Action:** `Check in` button per row (`POST /api/v1/appointments/:id/check-in`).
- **Content & Data Shown (`RULES.md`):**
  - `GET /api/v1/appointments?from=TODAY&to=TODAY&status=booked` (clinic-scoped).
  - Row data: Scheduled `startAt`, patient name/contact (`appointmentProjection`), doctor name/ID, `visitCategory`, `reason?`, `lateNoticeMinutes?` (`"+10m late note"` pill).
  - Client-side quick filter input (until server search exists—see Backend Gap #7).
- **Secondary Actions (Progressive Disclosure):** Row `"More"` -> `Cancel appointment` (`POST /api/v1/appointments/:id/cancel` with required `reason`).
- **States:**
  - *Loading:* 5 arrival row skeletons.
  - *Empty:* `"All scheduled patients for today have checked in or completed."`
  - *Error:* `409 ILLEGAL_TRANSITION` -> `"Past the late check-in grace window or already closed."` `409 ALREADY_CHECKED_IN` -> updates row cleanly.
  - *Offline:* Check-in buttons disabled.
- **Sample Copy:**
  - Tab label: `"Booked arrivals"`
  - Success toast: `"Checked in · Assigned Token #14."`

#### B4. Priority (Action Sheet)
- **Purpose:** Promote an urgent patient to the priority band (or clear priority) with a mandatory audit reason.
- **Single Primary Action:** `Confirm priority` / `Remove priority` (`POST /api/v1/queue-entries/:id/priority` with `{ priority: boolean, reason: string }`).
- **Content & Data Shown (`RULES.md`):**
  - Entry `tokenNumber`, `displayName`, current `priority` state.
  - Quick reason chips (`"Clinical urgency"`, `"Distressed patient"`, `"Correction"`) + required `reason` text input.
- **Secondary Actions (Progressive Disclosure):** `Cancel` (close sheet).
- **States:**
  - *Loading / Error:* `409 ILLEGAL_TRANSITION` -> `"Only waiting entries can change priority."`; `VALIDATION_ERROR` -> `"Please enter a brief operational reason."`
- **Sample Copy:**
  - Title: `"Set priority for Token #08"`

#### B5. Skip (Action Sheet)
- **Purpose:** Temporarily step aside a patient who isn't ready when called (1–60 minutes) and automatically return them at `skipUntil`.
- **Single Primary Action:** `Skip for X min` (`POST /api/v1/queue-entries/:id/skip` with `{ minutes: 1..60, reason: string }`).
- **Content & Data Shown (`RULES.md`):**
  - Entry `tokenNumber`, `displayName`.
  - Duration preset chips (`5 min`, `10 min`, `15 min`, `30 min`) + custom `1..60` stepper.
  - Required `reason` input (quick chips: `"Stepped out"`, `"Lab/report pending"`, `"Not at desk"`).
- **Secondary Actions (Progressive Disclosure):** `Keep in queue` (close).
- **States:**
  - *Loading / Error:* `409 ILLEGAL_TRANSITION` -> refreshes entry status.
- **Sample Copy:**
  - Helper: `"Entry returns automatically after the selected time without losing their token."`

#### B6. Reorder (Sheet / Mode)
- **Purpose:** Move a waiting entry to a specific position **within its own priority band** with an audit reason and optimistic version check (`expectedVersion`).
- **Single Primary Action:** `Save new position` (`POST /api/v1/queue-entries/:id/reorder` with `{ position: int>=1, reason: string, expectedVersion: int }`).
- **Content & Data Shown (`RULES.md`):**
  - Entry `tokenNumber`, `displayName`, current position & band (`Priority band` or `Standard band`).
  - Target `position` picker constrained strictly to valid indices inside that same priority band (e.g., `Move to position: 2` among standard entries).
  - Required `reason` input.
- **Secondary Actions (Progressive Disclosure):** `Cancel` (exits reorder).
- **States:**
  - *Error:* `409 QUEUE_CHANGED` -> `"The queue updated while you were editing (v12 → v13). Refreshing latest order now."` + `Reload & try again`. `409 ILLEGAL_TRANSITION` -> explains priority-band constraint.
- **Sample Copy:**
  - Constraint helper: `"Entries can only be reordered within the same priority group."`

#### B7. No-Show (Action Sheet)
- **Purpose:** Mark an absent `waiting`, `called`, or `skipped` patient as `no_show` with a mandatory audit reason.
- **Single Primary Action:** `Mark no-show` (destructive `BtnDanger` -> `POST /api/v1/queue-entries/:id/no-show` with `{ reason: string }`).
- **Content & Data Shown (`RULES.md`):**
  - Entry `tokenNumber`, `displayName`, `type` (`scheduled` / `walk_in`), wait time elapsed.
  - Required `reason` input (quick chips: `"No response after 3 calls"`, `"Patient left clinic"`).
- **Secondary Actions (Progressive Disclosure):** `"Skip instead"` link (switches to B5), `Cancel`.
- **States:**
  - *Error:* `409 ILLEGAL_TRANSITION` -> `"Cannot mark no-show once consultation has started."`
- **Sample Copy:**
  - Warning note: `"This closes the queue entry and releases their active spot."`

#### B8. Cancel Queue Entry (Action Sheet)
- **Purpose:** Remove a queue entry (and if scheduled, cancel the underlying appointment under staff rules) with a required audit reason.
- **Single Primary Action:** `Cancel entry` (`BtnDanger` -> `POST /api/v1/queue-entries/:id/cancel` with `{ reason: string }`).
- **Content & Data Shown (`RULES.md`):**
  - Entry `tokenNumber`, `displayName`, explicit impact note if `type === 'scheduled'` (`"This will also cancel their appointment."`).
  - Required `reason` input (quick chips: `"Patient requested cancel"`, `"Duplicate entry"`, `"Schedule change"`).
- **Secondary Actions (Progressive Disclosure):** `Keep entry`.
- **States:**
  - *Error:* `409 ILLEGAL_TRANSITION` -> `"Active consultations must be completed, not cancelled."`

---

### C. Doctor Screens

*Design note: Zero personalisation themes/illustrations. Strictly `doctor:{doctorId}:queue` scoped; never displays patient `gender` or `dateOfBirth`.*

#### C1. Own Queue (Doctor Today View)
- **Purpose:** Show the doctor their single active/called patient at the top, today's ordered waiting queue below, and current delay/break status.
- **Single Primary Action (contextual sticky bottom / hero CTA):**
  - No `called` or `in_consultation` patient & queue non-empty: `Call next patient` (C2)
  - `called` patient waiting to enter: `Start consultation` (C3)
  - `in_consultation` patient active: `Complete consultation` (C4)
- **Content & Data Shown (`RULES.md`):**
  - `GET /api/v1/doctors/:doctorId/queue?date=TODAY` + Socket `doctor:{doctorId}:queue` (`queue:updated`, `doctor:delay`):
    - `queueVersion`, `localDate`, `orderPolicy`, `asOf`
    - `current` (if `called` or `in_consultation`): `tokenNumber`, `displayName`, `status`, `visitCategory` / `reason` *(via appointment projection if `appointmentId` present; never DOB/gender)*
    - `entries`: ordered waiting / skipped list (`tokenNumber`, `displayName`, `type`, `status`, `position`, `priority`)
    - Header status chip: `On time` or `Delayed +15m` / `On break until 11:15 AM` *(see Backend Gap #5 on GET hydration)*.
- **Secondary Actions (Progressive Disclosure):** Header button `Delay / Break` (opens C5); row `...` menu on waiting/called rows for `Skip` / `No-show` / `Priority` (reusing B4, B5, B7 actions authorized for Doctor).
- **States:**
  - *Loading:* Top Hero skeleton + 4 queue rows.
  - *Empty:* `"No patients waiting right now."` + `"Delay / Break"` secondary button.
  - *Error:* `"Unable to load today's queue."` + `Retry`.
  - *Offline / Reconnecting:* `"Reconnecting..."` pill; `Call next` locked until live version syncs.
- **Sample Copy:**
  - Header: `"Dr. Priya Mehta · Tue, 2 Dec"`
  - Waiting count: `"5 patients waiting"`

#### C2. Call Next (Action / Summoned State)
- **Purpose:** Atomically summon the top waiting patient using `expectedVersion` so no two concurrent requests can call the same person.
- **Single Primary Action:** `Call next patient` (`POST /api/v1/doctors/:doctorId/call-next` with `{ expectedVersion: currentQueueVersion }`).
- **Content & Data Shown (`RULES.md`):**
  - Preview label inside button or sub-text: `"Next up: Token #08 · Aarav Sharma"`.
  - On `200`: Transitions top HeroSurface to `Called` state (`Token #08 · Aarav Sharma`, `"Summoned — patient notified"`), and changes primary CTA to `Start consultation`.
- **Secondary Actions (Progressive Disclosure):** While `called`, secondary row options `"Skip (not here)"` or `"Mark no-show"` if patient hasn't entered after a few minutes.
- **States:**
  - *Loading:* `"Calling #08..."`.
  - *Error:* `409 QUEUE_CHANGED` -> `"Queue updated just before you tapped—refreshing latest order."` (auto-fetches `GET /doctors/:doctorId/queue` and updates `expectedVersion`). `409 ILLEGAL_TRANSITION` -> `"Finish or resolve the current patient first"` or `"Queue is empty."`

#### C3. Start Consultation
- **Purpose:** Move the `called` patient into `in_consultation` and begin tracking actual consultation duration on the server (`startedAt`).
- **Single Primary Action:** `Start consultation` (`POST /api/v1/queue-entries/:id/start`).
- **Content & Data Shown (`RULES.md`):**
  - Active HeroSurface: `tokenNumber`, `displayName`, `visitCategory` badge, `reason?` (if scheduled and provided; max 250 chars).
  - On `200 { queueEntry: { id, status: 'in_consultation', startedAt }, queueVersion }`: HeroSurface turns solid `primary` border, displays live elapsed timer (`"Elapsed: 4 min"` computed client-side from `startedAt` as a neutral reference).
- **Secondary Actions (Progressive Disclosure):** `"View appointment"` if `appointmentId` exists; `"Patient didn't enter? Skip / No-show"` before starting.
- **States:**
  - *Loading:* `"Starting..."`.
  - *Error:* `409 ILLEGAL_TRANSITION` -> refreshes queue snapshot.

#### C4. Complete Consultation
- **Purpose:** Close the active consultation, record `actualDurationMinutes` to sharpen rolling wait estimates, and ready the queue for the next patient.
- **Single Primary Action:** `Complete consultation` (`POST /api/v1/queue-entries/:id/complete`).
- **Content & Data Shown (`RULES.md`):**
  - Active HeroSurface: `tokenNumber`, `displayName`, `startedAt` elapsed reference.
  - On `200 { queueEntry: { id, status: 'done', actualDurationMinutes }, queueVersion }`: Brief non-blocking confirmation toast (`"Completed Token #08 (12 min) · Wait estimates updated"`), immediately showing the next waiting patient ready for `Call next patient`.
- **Secondary Actions (Progressive Disclosure):** None during active consultation (cannot silently cancel an `in_consultation` entry per `RULES.md` line 61).
- **States:**
  - *Loading:* `"Completing..."`.
  - *Error:* `409 ILLEGAL_TRANSITION` -> syncs queue snapshot.

#### C5. Set Delay or Break (Sheet / View)
- **Purpose:** Announce running late (`delayMinutes: 0..120`) or a scheduled break (`breakUntil` ISO timestamp or `null` to clear), recalculating estimates and sending warm `doctor:delay` alerts to waiting patients.
- **Single Primary Action:** `Update status` (`PATCH /api/v1/doctors/:doctorId/status` with `{ delayMinutes?, breakUntil? }`).
- **Content & Data Shown (`RULES.md`):**
  - Delay quick chips (`On time (0m)`, `+10 min`, `+15 min`, `+30 min`, `+45 min`, or custom `0..120`).
  - Optional break toggle (`None`, `15 min break`, `30 min break`, or custom time) -> converts to future ISO timestamp `breakUntil` (or `null` to end break early).
  - Preview of patient message impact: `"Waiting patients will receive an automatic delay update with refreshed wait ranges."`
- **Secondary Actions (Progressive Disclosure):** `"Resume on-time (clear delay & break)"` one-tap reset (`{ delayMinutes: 0, breakUntil: null }`).
- **States:**
  - *Loading:* `"Updating & notifying queue..."`.
  - *Error:* `409 ILLEGAL_TRANSITION` -> `"Break end time must be in the future."`

---

### D. Clinic Admin Screens (Lowest Priority — List Only)

*Do not design in detail for MVP hackathon build; functional list only mapped to `RULES.md`:*
1. **Clinic Settings** (`PATCH /api/v1/clinics/:id` — name, address, opening hours, contact, active; timezone immutable once slots exist)
2. **Staff Directory & Provisioning** (`POST /api/v1/clinics/:id/staff` — create receptionist, doctor, or clinic_admin user)
3. **Doctor Profiles** (`POST /api/v1/clinics/:id/doctors`, `PATCH /api/v1/doctors/:doctorId`)
4. **Weekly Availability Templates** (`PUT /api/v1/doctors/:doctorId/availability/templates`)
5. **Date Availability Overrides** (`PUT /api/v1/doctors/:doctorId/availability/overrides/:date` — closed / extra_hours)
6. **Manual Slot Generation** (`POST /api/v1/doctors/:doctorId/slots/generate`)
7. **Clinic Queue & Appointments Overview** (`GET /api/v1/clinics/:clinicId/reception/queue`, `GET /api/v1/appointments`)

---

## 8. Error & Edge-Case UX Matrix

Every backend `error.code` from `RULES.md` maps to kind, specific, non-blaming copy and a concrete recovery action:

| Error Code (HTTP) | Trigger Context | Kind, Non-Blaming UI Copy | Clear Next Step / CTA |
|---|---|---|---|
| `SLOT_TAKEN` (`409`) | Booking or rescheduling a slot claimed concurrently | *"Someone else just booked that time a second ago. Your original schedule wasn't changed—let's pick another open slot."* | Primary CTA: **Pick another time** (refreshes `GET /doctors/:id/slots` immediately) |
| `DUPLICATE_BOOKING` (`409`) | Overlapping active visit, same doctor/day visit, or walk-in already active | *"You already have an active visit overlapping this time or with this doctor today."* (Staff: *"This patient is already active in this queue today."*) | **View existing visit** / **Choose another day** |
| `CUTOFF_PASSED` (`403`) | Patient cancels `< 30 min` before `startAt` | *"Your visit starts within 30 minutes, so online cancellation has closed. Please call the clinic desk—they'll help you directly."* | **Call clinic** (`tel:`) or **Keep visit** |
| `ILLEGAL_TRANSITION` (`409`) | Check-in too early/late, repeat running-late, reschedule after check-in, double-rating, call-next when busy/empty | Context-specific:<br>- Check-in early: *"Check-in opens 60 minutes before your scheduled time."*<br>- Late check-in: *"The self check-in window has closed. Please check with reception."*<br>- Feedback: *"Feedback has already been recorded for this visit."* | Refresh latest state automatically + single contextual action (`Speak to reception` / `Back to Home`) |
| `QUEUE_CHANGED` (`409`) | Staff `call-next` or `reorder` with stale `expectedVersion` | *"The queue updated right before your tap. Refreshing the latest order so nothing is missed."* | Auto-refresh REST snapshot, update `expectedVersion`, highlight `"Try again"` |
| `IDEMPOTENCY_CONFLICT` (`409`) | Same `Idempotency-Key` reused with altered body | *"We noticed your booking details changed while retrying. Let's submit cleanly with your updated selection."* | Client generates fresh `Idempotency-Key` and enables `Confirm` |
| `ALREADY_CHECKED_IN` (`409`) | Conflicting duplicate check-in state | *"You're already checked in! Taking you to your live token now."* | Redirect immediately to **Live Queue (A13)** |
| `CONTACT_TAKEN` (`409`) | Register or profile update with existing phone/email | *"An account with that phone or email already exists. Would you like to sign in instead?"* | **Sign in** link / edit contact field |
| `VALIDATION_ERROR` (`400`) | Invalid email/phone, password `<10` chars, reason `>250` chars | *"Please check the highlighted field below."* + specific field rule (e.g., `"Password needs at least 10 characters."`) | Focus first invalid input |
| `UNAUTHORIZED` (`401`) / `TOKEN_REUSED` (`401`) | Bad login credentials or expired/reused refresh token | - Login: *"That contact or password didn't match. Please try again."*<br>- Session: *"For your security, please sign in again to continue."* | **Sign in again** (clears local state cleanly) |
| `FORBIDDEN` (`403`) | Cross-tenant/role access attempt | *"This view isn't available for your account."* | **Return to my home** |
| `NOT_FOUND` (`404`) | Missing or cross-tenant resource ID | *"We couldn't find that record—it may have moved or expired."* | **Back to Home** |
| `RATE_LIMITED` (`429`) | `>5` auth attempts in 15m or `>20` refreshes | *"Too many quick attempts. Please wait a couple of minutes before trying again."* | Disable submit briefly + calm wait hint |
| `DEPENDENCY_UNAVAILABLE` (`503`) | Transaction retry exhausted or DB/service unavailable | *"Our booking service is taking a brief breath. Please try again in a few seconds—no duplicate booking was made."* | **Try again** button (retains form input & idempotency key) |
| `INTERNAL_ERROR` (`500`) | Unexpected server fault | *"Something went wrong on our end. Please try again in a moment."* | **Try again** + display short `requestId` in subtle footer for support |

---

## 9. Live Behaviour, Reconnect & Anti-Flicker

### Event Handling & Version Monotonicity (`RULES.md` §7)
- **Socket Auth:** Connect to `/` with `auth: { token: accessToken }`. Refresh token rotation triggers silent socket reconnect with the new `accessToken`.
- **Per-Queue Version Map:** Client stores `heldVersions[`${doctorId}:${localDate}`] = number`.
- **Strict Version Guard:** Every incoming `queue:position`, `queue:updated`, `patient:called`, and `doctor:delay` event carries `queueVersion`.
  - If `event.queueVersion < heldVersion`: **discard immediately**.
  - If `event.queueVersion === heldVersion`: process only if that specific event type hasn't been applied for that version (multiple event types like `queue:position` + `patient:called` share the same `queueVersion`!).
  - If `event.queueVersion > heldVersion`: apply projection update and set `heldVersion = event.queueVersion`.
- **Event Mapping on Patient Live Queue (A13):**
  - `queue:position`: Updates `tokenNumber`, `status`, `position`, `estimate` (`label`, `rangeMinutes`, `asOf`).
  - `patient:called`: Transitions hero to high-contrast `called` state, displays `message`, triggers optional gentle audio/haptic chime (respecting mute/browser autoplay rules), and sets `aria-live="assertive"` announcement.
  - `doctor:delay`: Displays/updates `AlertBanner` with `message` and updates `estimate` if included.
  - `appointment:updated`: Updates appointment status across Home (`A3`), Detail (`A8`), and Live Queue (`A13`) (`booked` → `checked_in` → `in_consultation` → `completed` / `cancelled` / `no_show`).
- **Event Mapping on Staff Views (`B1`, `C1`):**
  - `queue:updated`: Replaces ordered `entries` and `current` atomically; updates `expectedVersion` for `call-next` and `reorder`.
  - `doctor:delay`: Updates header delay/break badge (`delayMinutes`, `breakUntil`).

### Reconnect Flow (Zero Data Drift)
1. On Socket.IO `disconnect`, display non-blocking `"Reconnecting..."` pill in the `AppBar` while keeping the last known screen state visible.
2. On Socket.IO `connect` / `reconnect` (or tab `visibilitychange` back to visible):
   - **Step 1:** Immediately call REST snapshot (`GET /api/v1/me/queue?appointmentId=...` for Patient, `GET /api/v1/doctors/:doctorId/queue` or `GET /api/v1/clinics/:clinicId/reception/queue` for Staff).
   - **Step 2:** Buffer any socket events arriving during the REST in-flight request; once REST resolves, set `heldVersion = snapshot.queueVersion` and apply **only** buffered events with `queueVersion > snapshot.queueVersion`.
   - **Step 3:** Clear `"Reconnecting..."` pill.

### How the UI Avoids Flicker
- **No full-screen spinners on live updates or reconnect:** Skeletons appear **only** on initial cold mount when no data exists in memory. Background syncs and reconnects update values in place.
- **Reserved geometry for dynamic zones:** The HeroSurface reserves fixed minimum height (`200px`) and uses `tabular-nums` so changing `#08` or `"3rd"` → `"2nd"` or `"15–20 min"` → `"10–15 min"` never causes layout shift (CLS = 0).
- **Stable list keys:** Staff queue rows key strictly by `queueEntry.id` (never array index), allowing smooth in-place CSS reorder/status transitions without unmounting DOM nodes.
- **Toast/Banner spacing:** `doctor:delay` banner animates smoothly into a dedicated slot above the HeroSurface (`220ms`) rather than covering buttons.

---

## 10. Honesty & Privacy Rules

The UI **must** enforce these backend honesty and privacy boundaries without exception:

1. **Wait time is a guide, never a promise:** Always display `estimate.label` (`"about 15–20 min"` or `"now"`) accompanied by a subtle helper (`"Estimated guide — not a guaranteed time"`). Never render a live ticking second-by-second countdown timer for waiting position.
2. **No position or wait before check-in:** When `appointment.status === 'booked'`, `GET /me/queue` returns `position: null, estimate: null`. Never fabricate `"#?"` or `"~10 min"` before check-in; show `"Check in at the clinic to see your queue position."`
3. **Patient sees only their own queue data:** Never render other patients' names, token numbers, reasons, or clinic-wide waiting counts on any patient screen.
4. **Staff screens never show `gender` or `dateOfBirth`:** Reception (`B1–B8`) and Doctor (`C1–C5`) views display only operational identity (`displayName`, `phone?` if provided), `tokenNumber`, `type`, `status`, `priority`, and `visitCategory`/`reason` (where permitted). `gender` and `dateOfBirth` are strictly patient-profile-only (`A17`).
5. **Sensitive `reason` text stays scoped:** Never surface `reason` in patient push/in-app notification messages (`notifications` data), clinic-wide audit tables, or bulk clinic-admin lists.
6. **Running-late (`+10 min`) is a heads-up, not a guarantee:** Copy explicitly states that tapping `+10 min` adjusts effective queue insertion once checked in, but does not waive the clinic's no-show grace window.
7. **Leave-now alert is approximate:** Copy states it uses the patient's profile `travelMinutes` (default `10`) plus projected start—not GPS tracking.

---

## 11. Demo Scenario Flow

Matches `PROJECT.md` §12 and `BUILD.md` Final Demo Acceptance end-to-end:

1. **Setup:** Two separate browser sessions logged in as **Patient A** (`Aarav`) and **Patient B** (`Meera`), both browsing **Dr. Priya Mehta** on **Choose Slot (`A6`)** and viewing the **same `10:30 AM` slot**, advancing to **Confirm Booking (`A7`)**.
2. **Race for the Slot:** Both patients tap **Confirm booking** nearly simultaneously (`POST /api/v1/appointments` with distinct `Idempotency-Key` headers).
   - **Winner (Patient A):** Receives `201` -> transitions to **Home (`A3`)** / **Appointment Detail (`A8`)** showing `10:30 AM` `Booked`.
   - **Loser (Patient B):** Receives `409 SLOT_TAKEN` -> sees the non-blaming inline banner (*"Someone else just booked that time a second ago..."*) and taps **Pick another time** to return cleanly to `A6` with `10:30 AM` removed.
3. **Winner Checks In:** Patient A taps **Check in now** on `A3`/`A8` (`POST /api/v1/appointments/:id/check-in`) -> receives Token `#01` (`status: 'waiting'`) and lands automatically on **Live Queue (`A13`)** showing position and `"about X–Y min"`. *(With 1–2 seeded patients or walk-in ahead of/behind them to demonstrate live movement.)*
4. **Doctor Advances Queue:** In the **Doctor (`C1`)** session, Dr. Mehta taps **Call next patient** (`C2`) for the patient ahead, then **Start consultation** (`C3`), then **Complete consultation** (`C4`), and then **Call next patient** for Patient A.
5. **Zero-Refresh Live Update:** On Patient A's **Live Queue (`A13`)** screen:
   - `queue:position` updates position (`2nd` → `1st`) and wait range live without refreshing.
   - `patient:called` transitions Patient A's HeroSurface to the green `"It's your turn, Aarav! · Token #01"` state without refreshing.

---

## 12. Assumptions & Backend Gaps

### Explicit Assumptions Made Where Specs Were Open
1. **Login hydration:** Because `POST /auth/login` returns `{ id, name, role, clinicId? }` without `doctorId` or `themePreference`, the frontend calls `GET /api/v1/me` immediately after login/refresh to obtain `doctorId` (for doctors) and profile preferences (for patients).
2. **Active check-in window UI guard:** Check-in button visibility on Home (`A3`) uses `startAt - 60m <= now <= startAt + 15m` (`NO_SHOW_GRACE_MINUTES` default), while still allowing server validation as the source of truth.
3. **Single-tap Running Late:** Because `POST /appointments/:id/running-late` strictly validates `{ minutes: 10 }` once before check-in and `startAt`, the UI presents a single `+10 min` confirmation sheet rather than a multi-value duration picker.
4. **Tips & Breathing:** `"Breathing"` and `"What to expect"` are queried via `GET /api/v1/tips?context=breathing|what_to_expect`; the client supplies the simple animated breath pacing timer around the returned tip text.
5. **Doctor display name on patient screens:** In the booking flow (`A4 → A5 → A6 → A7`), the client caches the selected clinic and doctor objects in navigation state so `Confirm Booking (A7)` can render their names cleanly.

### Backend Gaps (Missing Endpoints / Fields / Events in `RULES.md`)

| # | Gap in `RULES.md` | Affected Screens | Suggested Minimal Fix |
|---|---|---|---|
| **G1** | **`appointmentProjection` and `staffQueueProjection` field lists are not explicitly enumerated.** On `GET /appointments` and `GET /appointments/:id`, only `clinicId` and `doctorId` are guaranteed on `POST /appointments`, and there are **no `GET /clinics/:id` or `GET /doctors/:id`** single-resource endpoints. Returning to Home (`A3`) or Detail (`A8`) after reload lacks clinic name, clinic address/phone, clinic timezone, doctor name, doctor speciality, and `hasFeedback`. | `A3`, `A8`, `A9`, `A10`, `A13`, `B3`, `C1` | Explicitly include `clinic: { id, name, address, timezone, contactPhone? }`, `doctor: { id, name, speciality, photoUrl? }`, and `feedbackRating?: number` in `appointmentProjection`; include `visitCategory`, `reason?`, `lateNoticeMinutes?`, `skipUntil?`, `phone?` (per visibility matrix) in `staffQueueProjection`. |
| **G2** | **`GET /api/v1/me/queue` requires `appointmentId`, leaving linked registered walk-ins without a REST reconnect snapshot.** `RULES.md` §10 states linked walk-ins (`appointmentId: null`) receive `queue:position` socket updates, so they need a REST snapshot on page load or reconnect. | `A3`, `A13` | Allow `GET /api/v1/me/queue` to accept `queueEntryId?` or omit query param to return the patient's active queue entry (`booked`/`checked_in`/`walk_in`), plus `doctor: { id, name, speciality }`. |
| **G3** | **`GET /api/v1/me/queue` omits current doctor delay/break status.** `doctor:delay` socket event sends `{ message, estimate? }`, but if a patient loads or reconnects to `A13` *after* the delay was emitted, `GET /me/queue` has no `delayMinutes`, `breakUntil`, or `delayMessage` field. | `A13` | Include `doctorStatus: { delayMinutes, breakUntil?, message? }` in `GET /api/v1/me/queue` response. |
| **G4** | **`GET /api/v1/notifications` omits `appointmentId` and unread count / read-all.** `notifications` schema stores `appointmentId`, but the `GET /notifications` response projection lists `{ id, kind, message, createdAt, readAt? }` only, preventing deep-linking to the visit/queue on tap. | `A3`, `A15` | Include `appointmentId?` in `GET /notifications` items and optional `unreadCount` (or add `POST /api/v1/notifications/read-all`). |
| **G5** | **Doctor screen (`C1`, `C5`) cannot hydrate its own `delayMinutes` / `breakUntil` on load.** `GET /doctors/:doctorId/queue` returns `{ queueVersion, doctorId, localDate, orderPolicy, entries, current?, asOf }` without `delayMinutes` or `breakUntil`, and `GET /clinics/:id/doctors` omits them too. | `C1`, `C5`, `B1` | Include `doctorStatus: { delayMinutes, breakUntil? }` and `averageDurationMinutes` in `GET /doctors/:doctorId/queue` and `GET /clinics/:clinicId/reception/queue`. |
| **G6** | **Reception dashboard (`GET /clinics/:clinicId/reception/queue`) omits `doctorName`, `current`, `orderPolicy`, and `asOf`** compared to `GET /doctors/:doctorId/queue`. | `B1` | Align each item in `GET /clinics/:clinicId/reception/queue` to return `{ doctorId, doctorName, delayMinutes, breakUntil?, queueVersion, orderPolicy, current?, asOf, entries }`. |
| **G7** | **No patient lookup or `search` filter for Reception check-in (`B3`) and walk-in linking (`B2`).** `GET /appointments` lacks a `q` (name/phone) filter, and there is no `GET /clinics/:clinicId/patients?q=...` endpoint to find a `patientId` when adding a walk-in. | `B2`, `B3` | Add optional `q` (name/phone prefix) to `GET /appointments` for staff roles, and a clinic-scoped minimal lookup `GET /clinics/:clinicId/patients?q=...` returning `{ id, name, phoneMasked? }`. |
| **G8** | **`GET /api/v1/experience` summary omits `suggestedThemeKey` and multi-clinic timezone fallback.** Line 179 prose describes returning a separate changeable `suggestedThemeKey`, which is omitted from line 129's response table. Also, if `appointmentId` is omitted and the user has never booked, clinic timezone fallback is unspecified. | `A3`, `A17` | Add `suggestedThemeKey?` to `GET /experience` response schema and default `clinicLocalTime` to `Asia/Kolkata` when `appointmentId` is omitted. |
| **G9** | **Reception early `no_show` on unchecked-in `booked` appointments.** `POST /queue-entries/:id/no-show` requires a queue entry, while unchecked-in `booked` appointments wait for the `staleCleanup` background job (`NO_SHOW_GRACE_MINUTES`). Reception cannot manually mark a `booked` patient `no_show` early from `B3` (only `cancel`). | `B3` | Either document that Reception uses `Cancel` (`reason: 'no_show'`) before `staleCleanup` runs, or add `POST /api/v1/appointments/:id/no-show` (staff-only with `reason`) after `startAt`. |
