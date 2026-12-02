# fix.md - UI Fix Brief

> Read `PROJECT.md`, `RULES.md` and `UI.md` first. This file lists what is wrong with the current UI and exactly what to change.
> Do not change API contracts, business rules or `RULES.md`. If a fix needs a backend change, stop and list it instead of changing it silently.

## 0. Working rules

1. **Audit first.** Before changing anything, read the frontend code and write a short audit (what exists, where the auth tokens are stored, which screens exist, which breakpoints exist). Then work in the order in section 2.
2. **Mobile is approved.** Layouts at 767px and below stay as they are. On mobile only these change: illustrations (section 4), the bottom-nav overlap bug and the copy clean-ups (section 6).
3. **Colours are intentional. Do not change them.** Keep the current palette, theme colours and tokens exactly as they are. New elements (illustrations, avatars, desktop panels) use the existing colours. If you notice a contrast problem, list it in your report; do not fix it by changing a colour.
4. **The screenshots are samples, not the full list.** Apply every fix to all screens of all roles (patient, reception, doctor), including booking, check-in, notifications, tips, and the maternity theme.
5. Keep the product rules: one primary action per screen, no cards inside cards, progressive disclosure, accessible (44px touch targets, visible focus, keyboard navigation).
6. Prefer no new dependencies. Commit in small chunks, one per numbered section.
7. Update `UI.md` for any layout or component changes you make.

## 1. What is wrong (from the current screenshots)

**Images**
- There are no illustrations or images anywhere. Screens are text and small icons only, and some have a large empty lower half (Live Queue).

**Desktop**
- Desktop is the mobile layout stretched: one narrow column, a bottom tab bar, full-width buttons, wasted space on both sides.

**Bugs**
- The user is logged out on page refresh.
- On the Profile screen the fixed bottom nav covers the last content (the Language chips are cut off).

**Copy and jargon visible to users**
- Reception shows a "v1" badge and the caption "Priority -> Effective time -> Token". These are internal details and must not be shown.
- The phone label says "E.164, e.g. +919876543210".
- The wait shows just "now" and "Est. now".
- A decorative "PATIENT CONTACT" tag sits on the profile card.

## 2. Order of work

1. Bug: logged out on refresh (section 3)
2. Illustrations (section 4)
3. Desktop layouts: patient, then reception, then doctor (section 5)
4. Copy and small UI clean-ups (section 6)
5. QA and report (sections 7 and 8)

## 3. P0 - Logged out on refresh

Find the root cause first, fix it, and say what it was. Check these in order:

1. **Where are the tokens stored?** Target design: access token in memory only, refresh token in an httpOnly cookie (preferred), or localStorage as a hackathon fallback if cookies cannot work across the deployment.
2. **Session restore on app start.** On every full page load, before any route guard decides, call the refresh endpoint and then `GET /me`. Auth state must be one of `loading | authenticated | unauthenticated`. The guard must never redirect to login while the state is `loading`; show a short calm splash instead.
3. **Refresh rotation race.** `RULES.md` uses refresh-token rotation. If two refresh calls run at once with the same token (React StrictMode double effects in dev, two tabs, several requests getting 401 together), the second one can be treated as token reuse and kill the session. Fix with a **single-flight refresh**: one shared in-flight promise for the whole app, and one lock across tabs (BroadcastChannel or the `storage` event). If the server has no short grace window for reuse, propose one in your report.
4. **Cross-site cookies.** If the frontend (for example on Vercel) and the API are on different domains, the refresh cookie needs `SameSite=None; Secure`, the API needs CORS with the exact origin and `credentials: true`, and the client needs `credentials: 'include'`. Verify this against the deployed environment, not just localhost.
5. **Deep links.** Hard-refreshing a route such as `/queue` or `/profile` must not 404. Add the SPA rewrite to `index.html` for the host (for example `vercel.json`).
6. **Request interceptor.** On a 401, refresh once through the single-flight call, retry the original request once, and only then log out.
7. **Sockets.** After restore, connect Socket.IO with the fresh access token. When the token is refreshed, update the handshake auth so the next reconnect works. After a reconnect, fetch the REST queue snapshot and then apply newer events (see `RULES.md`).
8. **Clean logout.** When refresh truly fails, clear everything, show "Your session ended. Please sign in again.", and return the user to the page they were on after they sign in. Logout must clear tokens, cached data and sockets.

**Acceptance**
- Reload on every protected route, for each role, keeps the user signed in.
- Closing the tab and reopening within the refresh lifetime keeps the user signed in.
- Access-token expiry while using the app is handled silently.
- Two tabs open at once do not log each other out.
- Logout works and a reload afterwards shows the login screen.

## 4. Illustrations and images

The app has none. Add a small, consistent set as **inline SVG React components** in `src/assets/illustrations/` (no network requests, no stock photos of people).

**Style:** flat, soft rounded shapes, 2 to 3 colours, no faces (inclusive and avoids stereotyping). Colours come from the app's existing theme variables so the same illustration recolours per theme (read the current palette; do not add or change any colour): map `--ill-1` to the existing primary colour, `--ill-2` to the existing secondary or accent colour, `--ill-3` to the existing light tint, plus the surface colour. Each file is under about 6KB, `aria-hidden="true"`, responsive width `clamp(160px, 40vw, 320px)`. If an illustration carries meaning that text does not, give it a short accessible label instead.

| Illustration | Where it appears |
|---|---|
| Welcome: a calm reception desk, plant, window | Login, register (above the form on mobile; large side panel on desktop) |
| Home hero: soft shapes with a sprout and heart | Top band of Home (right side on desktop) |
| Empty appointments: calendar with a sprout | Home with no booking |
| Empty alerts: bell with soft stars | Alerts with no items |
| Check-in: open doorway with a welcome mat | Check-in screen |
| Called: open door with light | Live Queue, called state |
| Calm waiting: concentric breathing circles with a leaf | Live Queue lower area, Tips |
| Thank you: heart and leaf with small dots | Post-visit screen |
| Maternity set: sprout, cradle, moon and stars | Home, booking confirmation, Live Queue in the maternity theme |
| Quiet queue (line style, staff colours) | Reception and doctor empty queue |

**Other images**
- **Doctor avatars:** use the doctor's `photoUrl` from the API when it exists; otherwise a round initials avatar. Avatar background cycles through the app's existing tint colours deterministically from the doctor's id.
- **Clinic header:** no photo needed; use a tinted band with the clinic name and a small pattern.
- **App icon, favicon and share image:** the sprout mark on the existing primary colour, in 32, 180, 192 and 512px sizes.
- If you prefer ready-made art, use only an open-licence set (for example unDraw), download the files into the repo, recolour them to the tokens, and note the licence. Do not hotlink images.

**Placement rule:** an illustration never pushes the primary action below the fold on a 360x640 screen. On Live Queue, use the illustration and calm tip to fill the empty lower area instead of leaving it blank.

## 5. Desktop responsive layouts

**Breakpoints:** mobile up to 767px (unchanged), tablet 768 to 1023px, desktop 1024px and up, wide 1440px and up. Use CSS grid and container max widths. No horizontal scroll at any width from 320px to 1920px.

**Global desktop rules**
- Replace the bottom tab bar with a **top navigation bar** from 768px up: logo on the left, nav links (Home, Queue, Alerts, Profile), avatar menu on the right. Keep the bottom bar below 768px.
- Page content sits in a centered container, max width 1120px (staff screens 1280px), with 24 to 32px side padding.
- Buttons are not full-width on desktop. Inside a card or panel the primary button is auto width (min 160px, max 360px); a mobile-style full-width sticky bottom bar becomes an inline button in the panel.
- Keep line length under about 70 characters. Titles can step up to 28 to 32px; body stays at 16px.
- Bottom sheets become **centered modals** (420 to 440px) from 768px up. The walk-in form becomes a right-side drawer (400px) on desktop.
- Hover, focus-visible and keyboard states for everything clickable; rows that open a "..." menu on mobile show their main actions inline on desktop.

**Patient screens**
- **Login and register:** two-column split, 50/50. Left: tinted panel with the welcome illustration and a one-line welcome. Right: the form, max width 400px, vertically centered.
- **Home:** greeting band across the top with the hero illustration on the right. Below, two columns: left (about 7/12) the appointment container; right (about 5/12) a quiet side panel with the tip, "Book another visit", and past visits as a simple list.
- **Booking flow (clinic, doctor, slot, confirm):** two panes. Left: a sticky summary that fills in as the user chooses (clinic, doctor, date and time). Right: the current step. Slot picker uses a 4 to 5 column time grid and a wrapped date strip, not stretched chips.
- **Appointment detail:** details on the left, actions (check in, reschedule, cancel) on the right.
- **Live Queue:** two columns. Left: the token container (token, position, wait range, status). Right: calm waiting tip, breathing pause, visit info. In the called state, a full-width highlighted banner across the top.
- **Profile:** left column is a short section list (Details, App look, Language, Optional details) that scrolls to anchors; right column holds the forms, max width 560px. Theme choices show a small colour preview on each chip.
- **Alerts and Tips:** a centered column, max width 720px.

**Reception (desktop)**
- Two-column workspace. Left, 360 to 400px: doctor list with waiting counts, and the Booked Arrivals list with a search field. Right: the selected doctor's queue.
- Right panel top: a highlighted "In the room" container. Below it, a proper queue table with columns: position, token, name, type (scheduled or walk-in), status, arrival time, actions. Actions (Priority, Skip, Reorder, No-show, Cancel) appear inline on hover and keyboard focus, with a "..." menu as fallback.
- "+ Walk-in" is a button in the header; it opens the right-side drawer.

**Doctor (desktop)**
- Two columns. Left, about 420px: the next or active patient container, the visit note, and the single primary action (Call next, Start, or Complete) as an inline button; delay and break control above it. Right: the waiting list, and a collapsed list of completed consultations for today.

**Tablet (768 to 1023px):** the top navigation and centered modals apply; screens stay single column except Reception and Doctor, which become two columns from 900px.

## 6. Copy and small UI clean-ups

- **Remove from the UI:** the "v1" badge, the caption "Priority -> Effective time -> Token", and the "PATIENT CONTACT" tag. Version numbers are used internally for ordering socket events only.
- **Phone field:** label "Mobile number", fixed "+91" prefix, placeholder "98765 43210". Format as the user types and convert to E.164 before sending. No "E.164" text anywhere.
- **Wait text:** never show a bare "now". Use "Any moment now" when the estimate is 0, otherwise the range from the API (for example "about 15-20 min"). Reception rows say "Next up" instead of "Est. now".
- **Reception labels:** "SELECT PHYSICIAN" becomes "Doctors"; keep "3 on duty" as a quiet caption.
- **Home:** remove the "Upcoming Care" pill; the greeting is enough. Keep one secondary link ("Book another visit"); make the appointment container tappable instead of a separate "Manage visit" link.
- **Bottom nav overlap:** every scrollable page gets bottom padding equal to the nav height plus the safe-area inset, so the last content is never hidden.
- **Spacing:** use one spacing scale (4, 8, 12, 16, 24, 32, 48) everywhere; remove one-off pixel values.
- **Loading states:** use calm skeleton placeholders in the layout shape, not spinners on a blank page.

## 7. Acceptance criteria and QA

Test at widths 360, 390, 768, 1024, 1280 and 1536, in Chrome and one mobile browser or emulator.

1. All items in section 3 pass (refresh and session).
2. Every illustration in the section 4 table exists and appears in the listed place; none pushes the primary action below the fold at 360x640.
3. Desktop layouts match section 5 for all three roles; no stretched full-width buttons; no horizontal scroll from 320px to 1920px.
4. Mobile layouts at 767px and below are unchanged except for illustrations, the overlap fix and copy.
5. Keyboard: every action reachable by Tab, visible focus ring, modals trap focus and close with Escape.
6. Demo flow still works end to end: two patients race for one slot, check-in, the doctor advances the queue, and the patient's position updates live.
7. Accessibility scan (axe or Lighthouse) shows no serious or critical issues other than colour contrast; report contrast findings but do not change any colour.

## 8. Report back

When finished, reply with:
- The root cause of the refresh logout and the fix.
- Any colour contrast problems you noticed (reported only; colours are not to be changed).
- A list of changed files by section.
- Screenshots at 390px and 1280px for Login, Home, Live Queue, Profile, Reception and Doctor, in the default and maternity themes.
- Any backend changes you recommend (do not implement them).