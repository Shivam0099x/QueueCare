# STITCH_PROMPTS.md - Google Stitch Screen Prompts (compact)

Each fenced block is a complete prompt. Copy one block into Google Stitch as is.

## Contents

- A. Patient Prompts (build first)
  - A1. Register
  - A2. Login
  - A3. Home
  - A4. Choose Clinic
  - A5. Choose Doctor
  - A6. Choose Slot
  - A7. Confirm Booking
  - A8. Appointment Detail
  - A9. Cancel Appointment (sheet)
  - A10. Reschedule
  - A11. Check-in
  - A12. Running Late (sheet)
  - A13. Live Queue
  - A14. Post-Visit Thank-You
  - A15. Notifications
  - A16. Tips
  - A17. Profile & Preferences
- B. Reception Prompts
  - B1. Queue by Doctor
  - B2. Add Walk-in (sheet)
  - B3. Check-in a Patient
  - B4. Priority (sheet)
  - B5. Skip (sheet)
  - B6. Reorder (sheet)
  - B7. No-show (sheet)
  - B8. Cancel Queue Entry (sheet)
- C. Doctor Prompts
  - C1. Own Queue
  - C2. Call Next (called state)
  - C3. Start Consultation
  - C4. Complete Consultation
  - C5. Set Delay or Break (sheet)
- Maternity Theme Variants
  - M1. Home (maternity)
  - M2. Confirm Booking (maternity)
  - M3. Live Queue (maternity)

## How to use

1. Create a new Stitch project and choose **mobile app**.
2. Generate **A3 Home** first and fix the look before anything else. Change only one or two things per prompt.
3. Generate the other screens in batches of 2 to 4, in the order below. Each prompt already contains its style block.
4. After each batch, select all screens (Shift + click) and paste the consistency prompt below.
5. Add each screen's states with its **follow-up prompts**, which are short and run on the generated screen.
6. Build the staff screens (B, C) in their own batches, and the maternity screens (M) after the patient look is locked.
7. Prompts say "sheet" for bottom sheets. Stitch makes them as separate screens; that is fine.

## Consistency prompt (for multi-select)

```text
Apply a consistent visual theme across all selected screens: same background colour, text colours, font, spacing, button style (full-width, 48px, 12px radius), thin row dividers, and the same 4-tab bottom bar (Home, Queue, Alerts, Profile) where it appears. Keep each screen's content and layout unchanged.
```

## Style blocks (reference)

These are already inside every prompt. They are listed here so you can edit one and update the prompts.

**Patient (P)**

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.
```

**Staff, reception and doctor (S)**

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.
```

**Maternity (M)**

```text
Mobile app UI, 390x844. A warm, gentle, baby-friendly clinic appointment app for expectant mothers in India. Style: soft, spacious, tender, uncluttered, gently rounded shapes; same layout as the standard patient app, only the colours and small illustrations change. Colours: background #FDF8F6, white surfaces #FFFFFF, primary rose #9B3D57 (white text on it), soft rose tint #FBE9EE with dark rose text #74293E, text #2B2123, secondary text #645256, dividers #E8D5D9, input borders #8A7A7E. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.
```

---

## A. Patient Prompts (build first)

### A1. Register

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Patient registration. Goal: create an account asking only name, one contact and a password.
Top to bottom:
1. Small leaf logo mark, then the title "Welcome! Let's get you set up" with "Just your name, a way to reach you, and a password." below it.
2. Form directly on the background: "Full name" field (sample "Aarav Sharma"); a two-option toggle "Phone | Email" with Phone selected; phone field with a +91 prefix (sample "98765 43210"); "Password" field with a show/hide control and the helper "At least 10 characters".
3. Full-width green button "Create account".
4. Centered link "Already have an account? Sign in".
```

**Follow-up prompts**

```text
Show an inline note under the phone field in the danger colour: "An account with this number already exists. Sign in instead."
```

### A2. Login

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Sign in. Goal: sign in with phone or email and a password.
Top to bottom:
1. Small leaf logo mark, then the title "Welcome back" with "Sign in to check your appointment or live queue." below it.
2. Form directly on the background: "Phone or email" field (sample "aarav.sharma@example.com") and "Password" field with a show/hide control.
3. Full-width green button "Sign in".
4. Centered link "New here? Create a patient account".
```

**Follow-up prompts**

```text
Show a gentle danger-tint banner above the fields: "That contact or password didn't match. Please try again."
```

### A3. Home

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Patient home. Goal: greet the patient and show their next appointment with one clear action.
Top to bottom:
1. Greeting title "Good morning, Aarav" with "Your visit is today at 10:30 AM." below it.
2. One white rounded container: small blue pill "Booked"; "Dr. Priya Mehta" in bold; "General Physician · Sunrise Health Clinic" in secondary text; "Today, 2 Dec · 10:30 - 10:45 AM"; note "Check-in is open now."; full-width green button "Check in now". The whole container is tappable and opens the visit details.
3. Below it, directly on the background after a thin divider: a small leaf icon with the tip "Bring any recent lab reports or prescriptions."
4. One text link: "Book another visit".
5. Bottom tab bar with 4 tabs: Home (active, green), Queue, Alerts (with a small dot), Profile.
```

**Follow-up prompts**

```text
Make a variant of this Home screen with no appointment: replace the white container with a small calm illustration, the text "No visits scheduled right now. Ready whenever you need care.", and a green button "Book a visit".
```

```text
Make a variant of this Home screen after check-in: same container, but the pill says "Checked in", show a large "Token #08", and the button says "Open live queue".
```

### A4. Choose Clinic

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Choose clinic, booking step 1 of 4. Goal: pick a clinic.
Top to bottom:
1. Top bar: back arrow, "Book a visit", and the small caption "Step 1 of 4" on the right.
2. Title "Where would you like to visit?" with "Select a clinic to see doctors and open slots." below it.
3. Three tappable rows directly on the background, thin dividers, a chevron on the right of each:
   - "Sunrise Health Clinic", "14 MG Road, Indiranagar, Bengaluru", "Open today 09:00 - 18:00" in green
   - "Campus Care Centre", "North Gate Block B", "Open today 08:30 - 20:00" in green
   - "Koramangala Family Clinic", "3rd Block, 80 Feet Road", "Open today 09:30 - 17:30" in green
No bottom tab bar on this screen.
```

### A5. Choose Doctor

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Choose doctor, booking step 2 of 4. Goal: pick a doctor at the clinic.
Top to bottom:
1. Top bar: back arrow, "Sunrise Health Clinic", and "Step 2 of 4" on the right.
2. Title "Who would you like to see?"
3. Three tappable rows directly on the background, thin dividers, a chevron on the right. Each has a round initials avatar in the soft green tint, the doctor's name, speciality and visit length, and a one-line bio:
   - "PM", "Dr. Priya Mehta", "General Physician · about 15 min", "Warm primary care for adults, fevers and routine check-ups."
   - "AK", "Dr. Ananya Kapoor", "Obstetrics & Maternity · about 20 min", "Prenatal check-ups and maternal guidance."
   - "RR", "Dr. Rohan Rao", "Paediatrics · about 15 min", "Childhood check-ups and immunisations."
No bottom tab bar on this screen.
```

### A6. Choose Slot

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Choose date and time, booking step 3 of 4. Goal: pick one available slot.
Top to bottom:
1. Top bar: back arrow, "Dr. Priya Mehta", and "Step 3 of 4" on the right.
2. Title "Pick a time that works for you".
3. A horizontally scrolling row of date chips: "Today · 2 Dec" (selected, green fill), "Wed · 3 Dec", "Thu · 4 Dec", "Fri · 5 Dec".
4. Time slots as a 3-column grid of chips, grouped under small labels. "Morning": 09:30 AM, 10:00 AM, 10:30 AM (selected, green fill), 11:00 AM, 11:30 AM. "Afternoon": 02:15 PM, 02:45 PM, 03:30 PM.
5. Small note "Times shown in clinic time (IST)."
6. Sticky bottom bar with the full-width green button "Continue · 10:30 AM".
No bottom tab bar on this screen.
```

**Follow-up prompts**

```text
Make a variant of this screen for a day with no open slots: replace the time grid with "No open slots on this day" and a secondary button "Jump to next available day".
```

### A7. Confirm Booking

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Confirm booking, step 4 of 4. Goal: choose the visit type and confirm.
Top to bottom:
1. Top bar: back arrow, "Confirm booking", and "Step 4 of 4" on the right.
2. One white rounded container: "Dr. Priya Mehta · General Physician", "Sunrise Health Clinic", "Today, 2 Dec · 10:30 - 10:45 AM", and a "Change" link.
3. Directly on the background: "What kind of visit is this?" with chips "General" (selected, green fill), "Pregnancy", "Child", "Follow-up", "Other".
4. A collapsed row "+ Add a short note for the doctor (optional)".
5. Sticky bottom bar with the full-width green button "Confirm booking".
No bottom tab bar on this screen.
```

**Follow-up prompts**

```text
Make a variant with the note row expanded: a text box with the counter "0/250" and the helper "Shared only with your clinic care team."
```

```text
Make a variant where the slot was just taken: a danger-tint banner at the top, "Someone just booked 10:30 AM. Let's pick another open time.", and the button now says "Pick another time".
```

### A8. Appointment Detail

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Visit details. Goal: show one appointment and the next valid step.
Top to bottom:
1. Top bar: back arrow, "Visit details", and a "..." menu on the right that holds "Running 10 min late", "Reschedule" and "Cancel visit".
2. One white rounded container: blue pill "Booked"; "Today, 2 Dec · 10:30 - 10:45 AM" in semibold; "Dr. Priya Mehta · General Physician"; helper "Check-in opens 60 minutes before your visit, at 9:30 AM."
3. Detail rows directly on the background, thin dividers: "Clinic" with "Sunrise Health Clinic · 14 MG Road" and a "Call clinic" link; "Visit type" with "General"; "Your note" with "Mild fever since yesterday".
4. Sticky bottom bar with the full-width green button "Check in now".
```

### A9. Cancel Appointment (sheet)

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Cancel visit, a bottom sheet over the Visit details screen (dimmed behind). Goal: confirm cancellation clearly.
Sheet, top to bottom:
1. Drag handle, title "Need to cancel this visit?" and a close X.
2. Line "Dr. Priya Mehta · Today, 2 Dec at 10:30 AM".
3. Muted box: "Free to cancel up to 30 minutes before your start time."
4. A collapsed link "+ Add a reason (optional)".
5. Full-width danger-red button "Yes, cancel visit".
6. Two text links under it: "Reschedule instead" and "Keep my appointment".
```

**Follow-up prompts**

```text
Make a variant for when cancelling is no longer allowed: replace the red button with a warning-tint note "Your visit starts in under 30 minutes, so online cancellation has closed. Please call the clinic." and a green button "Call Sunrise Clinic".
```

### A10. Reschedule

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Pick a new time. Goal: move an existing visit to a new slot.
Top to bottom:
1. Top bar: back arrow and "Pick a new time".
2. Soft green note: "Current: Today, 2 Dec · 10:30 AM. Your current slot stays safe until your new time is confirmed."
3. Date chips: "Today · 2 Dec", "Wed · 3 Dec" (selected), "Thu · 4 Dec".
4. Time grid, 3 columns: 09:30 AM, 10:00 AM, 11:15 AM (selected), 02:30 PM.
5. Sticky bottom bar with the full-width green button "Confirm new time · Wed 11:15 AM".
No bottom tab bar on this screen.
```

**Follow-up prompts**

```text
Show a banner at the top of this screen: "That time was just taken. Good news: your original 10:30 AM booking is still safe."
```

### A11. Check-in

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Check in. Goal: confirm arrival to get a queue token.
Top to bottom:
1. Top bar: back arrow and "Check in".
2. Centered small calm illustration of a welcoming clinic doorway in the green tints.
3. Centered title "Ready to check in?"
4. One white rounded container: "Dr. Priya Mehta", "Sunrise Health Clinic · 10:30 AM visit", and "You'll see your token number and estimated wait right away."
5. Small note "Only tap when you've arrived or are stepping inside."
6. Sticky bottom bar with the full-width green button "Check in now", and a small text link above it, "Running 10 min late?".
```

### A12. Running Late (sheet)

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Running late, a bottom sheet (dimmed background). Goal: send a one-tap 10-minute heads-up.
Sheet, top to bottom:
1. Drag handle, title "Running a few minutes behind?" and a close X.
2. Amber pill "+10 min heads-up for your 10:30 AM visit".
3. Body text: "We'll let Sunrise Clinic know you're on your way and adjust your place in the queue once you check in. Please still arrive within the clinic's grace time."
4. Full-width green button "Let clinic know (+10 min)".
5. Two text links: "Reschedule to a later time" and "Cancel".
```

### A13. Live Queue

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Live queue, waiting state. Goal: show the patient's own token, position and an honest wait range.
Top to bottom:
1. Top bar: "Live Queue" with a small green "Live" pill on the right.
2. One white rounded container: caption "YOUR TOKEN" with a large "#08" in green and a soft green pill "Waiting"; two columns below: "2nd in line" with "1 person ahead", and "about 15-20 min" with "Estimated wait" (both large and bold); caption "Updated just now · A guide only, it may shift slightly".
3. Directly on the background after a thin divider: small tag "Calm waiting" and the text "Take three slow breaths while you wait. We'll alert you here as soon as it's your turn." with a soft green outlined button "Open calm waiting tips".
4. Bottom tab bar, Queue active. Never show other patients' names or tokens.
```

**Follow-up prompts**

```text
Make a variant with a warning-tint banner under the top bar: "Dr. Priya Mehta is running about 15 min behind. Thank you for your patience." Everything else unchanged.
```

```text
Make a variant for when the patient is called: the white container gets a 2px success-green border; title "It's your turn, Aarav!", large "#08", text "Please head to Dr. Priya Mehta's room now.", wait shows "Now". No button; remove the calm waiting section.
```

```text
Make a variant for a booked patient who has not checked in: no token or numbers, the text "Check in at the clinic to see your place in the queue", and a green button "Check in now".
```

### A14. Post-Visit Thank-You

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Visit complete. Goal: thank the patient and collect a 1-5 rating.
Top to bottom:
1. Top bar: "Visit complete" with a "Done" link on the right.
2. Centered small warm illustration of a heart and leaf in the green tints.
3. Centered title "Thank you for visiting today, Aarav" with "Dr. Priya Mehta · Sunrise Health Clinic" below it.
4. One white rounded container: "How did your visit feel today?"; five round buttons numbered 1 to 5, each with a simple friendly face, 4 selected with a soft green fill and green border; full-width green button "Send rating". No text box.
5. Directly on the background after a thin divider: "After your visit: Stay hydrated and rest well today. Follow any advice your doctor shared."
```

### A15. Notifications

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Alerts. Goal: show warm reminders and updates, newest first.
Top to bottom:
1. Title "Alerts".
2. Rows directly on the background, thin dividers, a small icon on the left and a time on the right:
   - Unread (green dot, soft green left accent): "Time to head toward Sunrise Clinic. Allowing 15 min travel, Dr. Mehta should be ready around 10:30 AM." "Just now"
   - Unread: "Dr. Priya Mehta is running about 15 min behind schedule. Thank you for your patience." "12m ago"
   - Read (lighter text): "Reminder: Your visit with Dr. Priya Mehta is in 1 hour (10:30 AM)." "1h ago"
   - Read: "Reminder: Appointment tomorrow at 10:30 AM at Sunrise Health Clinic." "Yesterday"
3. Bottom tab bar, Alerts active.
```

**Follow-up prompts**

```text
Make a variant with no alerts: a small warm illustration and "You're all caught up. We'll alert you before your visit or if the queue moves."
```

### A16. Tips

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Calm waiting. Goal: offer soothing tips and an optional breathing pause.
Top to bottom:
1. Top bar: back arrow and "Calm waiting".
2. Filter chips: "Waiting" (selected), "Breathing", "What to expect", "After visit".
3. One white rounded container: a soft concentric circle in the green tints with "Breathe in · 4s" inside, and a button "Start 30s breathing pause".
4. Tips directly on the background, thin dividers: "Your doctor sees your short visit note before calling you, so you won't have to repeat everything." and "Jot down your top 1-2 questions on your phone so your visit feels unhurried."
5. Small caption: "General comfort tips. Ask your doctor for medical advice."
```

### A17. Profile & Preferences

```text
Mobile app UI, 390x844. A warm, calm, reassuring clinic appointment app for patients in India. Style: soft, spacious, friendly, uncluttered, gently rounded shapes. Colours: background #FAF8F5, white surfaces #FFFFFF, primary green #1E6B52 (white text on it), soft green tint #E6F2ED with dark green text #144D3B, text #1F2421, secondary text #555E58, dividers #D8D3CA, input borders #7A827C. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Profile and preferences. Goal: edit contact details and app preferences.
Top to bottom:
1. Title "Profile & preferences".
2. Sections directly on the background, thin dividers:
   - Basic details: "Aarav Sharma", "+91 98765 43210", optional email.
   - "App look" with the helper "Auto adapts to your visit (for example baby-friendly for pregnancy). Change anytime." and chips "Auto" (selected), "Soft", "Calm", "Bright", "Maternity".
   - Language chips: "English" (selected), "Hindi", "Hinglish".
   - Travel time stepper "15 min" with the helper "Only used for friendly 'time to leave' alerts."
3. A collapsed row "Optional details (skip anytime)" that holds date of birth, gender and accessibility needs.
4. Full-width green button "Save preferences", and a small "Sign out" text link under it.
5. Bottom tab bar, Profile active.
```

---

## B. Reception Prompts

*Staff style block. Mobile-first, with a tablet layout in each prompt.*

### B1. Queue by Doctor

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Reception queue. Goal: see today's live queue per doctor and add walk-ins.
Top to bottom:
1. Header: "Front Desk · Sunrise Clinic" with a small green "Live" dot, and a compact blue button "+ Walk-in" on the right.
2. Two-tab switch: "Live Queue" (active) | "Booked Arrivals (4)".
3. Doctor filter chips: "Dr. Mehta (5)" (active), "Dr. Kapoor (3)", "Dr. Rao (2)".
4. One white rounded container: caption "IN THE ROOM", "#07 · Rohan Verma", blue pill "In consultation".
5. Queue rows directly on the background, thin dividers. Each shows position, token, name and a small tag, with a "..." menu on the right (Priority, Skip, Reorder, No-show, Cancel):
   - 1 · #05 · Neha Gupta · red pill "Priority" and tag "Walk-in"
   - 2 · #08 · Aarav Sharma · "Scheduled 10:30 AM"
   - 3 · #09 · Kabir Sen · "Walk-in"
   - "-" · #06 · Pooja Nair · amber pill "Skipped until 11:05 AM" (dimmed)
Tablet (768px and up): two columns, a 380px left panel with the doctor list and Booked Arrivals, and the selected doctor's live queue on the right.
```

### B2. Add Walk-in (sheet)

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Add walk-in, a bottom sheet over the reception queue (dimmed behind). Goal: add a walk-in patient and give them a token.
Sheet, top to bottom:
1. Drag handle, title "Add walk-in patient" and a close X.
2. Doctor chips: "Dr. Mehta" (selected), "Dr. Kapoor", "Dr. Rao".
3. "Patient name" field (required, sample "Vikram Joshi").
4. "Phone (optional)" field (sample "+91 98111 22334").
5. Switch row "Mark as urgent" (off).
6. A collapsed link "+ Link an existing patient (optional)".
7. Full-width blue button "Add to queue".
Tablet: a centered 440px dialog instead of a bottom sheet.
```

### B3. Check-in a Patient

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Reception booked arrivals. Goal: find today's booked patients and check them in.
Top to bottom:
1. Header: "Front Desk · Sunrise Clinic" and the blue "+ Walk-in" button.
2. Two-tab switch: "Live Queue" | "Booked Arrivals (4)" (active).
3. Search field "Filter by name or phone".
4. Rows directly on the background, thin dividers, each with a time, name, doctor and visit type, a blue "Check in" button, and a "..." menu (Cancel):
   - 10:30 AM · Aarav Sharma · "Dr. Mehta · General"
   - 10:45 AM · Meera Iyer · "Dr. Kapoor · Pregnancy" · amber pill "+10m late note"
   - 11:00 AM · Suresh Patel · "Dr. Mehta · Follow-up"
Tablet: this list sits permanently in the 380px left panel beside the live queue.
```

### B4. Priority (sheet)

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Set priority, a bottom sheet over the reception queue (dimmed behind). Goal: move a patient to or from the priority group, with a reason.
Sheet, top to bottom:
1. Drag handle, title "Set priority · Token #08" and a close X.
2. Line "Aarav Sharma · Standard queue, position 2".
3. Reason chips: "Clinical urgency", "Distressed patient", "Desk correction".
4. Required reason field (sample "High fever, doctor asked to see next").
5. Full-width blue button "Move to priority".
Tablet: a centered 420px dialog.
```

### B5. Skip (sheet)

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Skip patient, a bottom sheet over the reception queue (dimmed behind). Goal: hold a patient for a few minutes, then return them automatically.
Sheet, top to bottom:
1. Drag handle, title "Skip Token #09 · Kabir Sen" and a close X.
2. Duration chips: "5 min", "10 min" (selected), "15 min", "30 min".
3. Helper: "Returns to the queue at 10:52 AM and keeps token #09."
4. Reason chips "Stepped out", "Lab report pending", "Not at desk" and a reason field.
5. Full-width blue button "Skip for 10 min".
Tablet: a centered 420px dialog.
```

### B6. Reorder (sheet)

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Move patient, a bottom sheet over the reception queue (dimmed behind). Goal: move a waiting patient within their own priority group.
Sheet, top to bottom:
1. Drag handle, title "Move Token #09 · Kabir Sen" and a close X.
2. Info note: "Standard group, position 3 of 4. Moves stay inside this group."
3. Position chips: "Pos 2" (selected), "Pos 3 (current)", "Pos 4".
4. Required reason field (sample "Arrived earlier at front desk").
5. Full-width blue button "Save position".
Tablet: a centered 440px dialog.
```

**Follow-up prompts**

```text
Show a warning-tint banner at the top of the sheet: "The queue just changed. Refreshing the order."
```

### B7. No-show (sheet)

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Mark no-show, a bottom sheet over the reception queue (dimmed behind). Goal: close an absent patient's spot with a reason.
Sheet, top to bottom:
1. Drag handle, title "Mark Token #08 as no-show?" and a close X.
2. Line "Aarav Sharma · Scheduled 10:30 AM · Checked in 10:25 AM".
3. Danger-tint note: "This closes the queue spot and marks the visit as a no-show."
4. Reason chips "No response after 3 calls", "Left clinic" and a reason field.
5. Full-width danger-red button "Confirm no-show".
6. Text link "Skip for 10 min instead".
Tablet: a centered 420px dialog.
```

### B8. Cancel Queue Entry (sheet)

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Cancel queue entry, a bottom sheet over the reception queue (dimmed behind). Goal: cancel a queue spot with a reason.
Sheet, top to bottom:
1. Drag handle, title "Cancel Token #08?" and a close X.
2. Warning-tint note: "Aarav Sharma is a scheduled patient. Cancelling here also cancels their 10:30 AM appointment."
3. Reason chips "Patient requested cancel", "Duplicate entry", "Doctor unavailable" and a reason field.
4. Full-width danger-red button "Cancel queue entry".
5. Text link "Keep in queue".
Tablet: a centered 420px dialog.
```

---

## C. Doctor Prompts

*Staff style block. Mobile-first, with a tablet layout in each prompt.*

### C1. Own Queue

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Doctor queue, ready state. Goal: see today's waiting patients and call the next one.
Top to bottom:
1. Header: "Dr. Priya Mehta · Tue, 2 Dec" with a small green "Live" dot, and a compact outlined button "On time" on the right (opens delay or break).
2. One white rounded container: caption "NEXT UP", "Token #08 · Aarav Sharma", "Scheduled 10:30 AM · General", and "Note: Mild fever since yesterday".
3. Small heading "Waiting queue (4)".
4. Rows directly on the background, thin dividers, each with position, token, name, a tag, and a "..." menu (Skip, Priority, No-show):
   - 1 · #08 · Aarav Sharma · "Scheduled 10:30 AM"
   - 2 · #09 · Neha Gupta · red pill "Priority" and tag "Walk-in"
   - 3 · #10 · Kabir Sen · "Scheduled 10:45 AM"
5. Sticky bottom bar with the full-width blue button "Call next patient (#08)".
Tablet: two columns, a 420px left panel with the next patient and delay controls, the waiting list on the right.
```

### C2. Call Next (called state)

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Doctor queue, patient called. Goal: start the consultation once the patient is in the room.
Top to bottom:
1. Header as on the queue screen.
2. One white rounded container with a 2px success-green border: green pill "Called · Patient notified" and a "..." menu (Skip, No-show); "Token #08 · Aarav Sharma" large and bold; "Scheduled 10:30 AM · General"; a light box "Visit note: Mild fever since yesterday".
3. Heading "Waiting next (3)" with rows "#09 Neha Gupta" and "#10 Kabir Sen" directly on the background.
4. Sticky bottom bar with the full-width blue button "Start consultation".
Tablet: the container fills the 420px left panel, the waiting list stays on the right.
```

### C3. Start Consultation

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Doctor queue, consultation in progress. Goal: complete the consultation with one tap.
Top to bottom:
1. Header as on the queue screen.
2. One white rounded container with a 2px blue border: solid blue pill "In consultation" and "Elapsed: 06 min" on the right; "Token #08 · Aarav Sharma" large and bold; "General · Scheduled 10:30 AM"; a light box "Visit note: Mild fever since yesterday".
3. Heading "Waiting next (3)" with rows "#09 Neha Gupta" and "#10 Kabir Sen".
4. Sticky bottom bar with the full-width green button "Complete consultation".
Tablet: the consultation sits in the left panel, the waiting list on the right.
```

### C4. Complete Consultation

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Doctor queue after completing a consultation. Goal: confirm completion and show who is next.
Top to bottom:
1. Header as on the queue screen.
2. A short success-tint toast under the header: "Completed Token #08 (12 min). Wait estimates updated."
3. One white rounded container: caption "NEXT UP", "Token #09 · Neha Gupta" with a red "Priority" pill and tag "Walk-in".
4. Heading "Waiting (2)" with rows "#10 Kabir Sen" and "#11 Anjali Rao".
5. Sticky bottom bar with the full-width blue button "Call next patient (#09)".
Tablet: the toast sits above the left panel, the right panel stays unchanged.
```

### C5. Set Delay or Break (sheet)

```text
Mobile app UI, 390x844, with a wider tablet layout noted per screen. A calm, efficient, professional clinic operations tool for front-desk staff and doctors. Style: clear, uncluttered, scannable, no decorative illustrations. Colours: background #F4F7FA, white surfaces #FFFFFF, primary blue #1B5E8A (white text on it), text #1B2733, secondary text #4E5D6C, dividers #CED9E5, input borders #6F7F8F. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #124364 on #E3EFF8. Font: Plus Jakarta Sans, tabular numbers for tokens and times, 24px bold titles, 16px body, 14px secondary text. Layout: queue rows sit directly on the background with thin dividers, no card per row; use one white rounded container only for the single highlighted patient, or for a bottom sheet. Buttons: 48px tall for the main action, 12px radius, tap targets at least 44px. Never show gender or date of birth.

Screen: Delay or break, a bottom sheet over the doctor queue (dimmed behind). Goal: announce a delay or a break so waiting patients get a kind update.
Sheet, top to bottom:
1. Drag handle, title "Delay or break" and a close X.
2. "Running behind by" with chips "On time", "+10 min", "+15 min" (selected), "+30 min", "+45 min".
3. "Taking a break" with chips "No break" (selected), "15 min (until 11:15 AM)", "30 min (until 11:30 AM)".
4. Warning-tint note: "4 waiting patients will get a kind delay update with refreshed wait times."
5. Full-width blue button "Update and notify patients".
6. Text link "Reset to on time".
Tablet: a centered 440px dialog.
```

---

## Maternity Theme Variants

*Maternity style block. Same layouts as the patient screens; only colours and small illustrations change.*

### M1. Home (maternity)

```text
Mobile app UI, 390x844. A warm, gentle, baby-friendly clinic appointment app for expectant mothers in India. Style: soft, spacious, tender, uncluttered, gently rounded shapes; same layout as the standard patient app, only the colours and small illustrations change. Colours: background #FDF8F6, white surfaces #FFFFFF, primary rose #9B3D57 (white text on it), soft rose tint #FBE9EE with dark rose text #74293E, text #2B2123, secondary text #645256, dividers #E8D5D9, input borders #8A7A7E. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Patient home, maternity theme. Goal: greet an expectant mother and show her next prenatal visit with one clear action.
Top to bottom:
1. A tiny soft heart-and-sprout mark, then the title "Good morning, Ananya" with "Your prenatal visit is today at 11:00 AM." below it.
2. One white rounded container: rose-tint pill "Booked · Maternity"; "Dr. Ananya Kapoor" in bold; "Obstetrics & Maternity · Sunrise Health Clinic" in secondary text; "Today, 2 Dec · 11:00 - 11:20 AM"; full-width rose button "Check in now". The whole container is tappable.
3. Below it, directly on the background after a thin divider: a small leaf icon with the tip "Keep your maternity file and recent scan handy. Let the desk know if you need a seat."
4. One text link: "Book another visit".
5. Bottom tab bar with 4 tabs: Home (active, rose), Queue, Alerts, Profile.
```

### M2. Confirm Booking (maternity)

```text
Mobile app UI, 390x844. A warm, gentle, baby-friendly clinic appointment app for expectant mothers in India. Style: soft, spacious, tender, uncluttered, gently rounded shapes; same layout as the standard patient app, only the colours and small illustrations change. Colours: background #FDF8F6, white surfaces #FFFFFF, primary rose #9B3D57 (white text on it), soft rose tint #FBE9EE with dark rose text #74293E, text #2B2123, secondary text #645256, dividers #E8D5D9, input borders #8A7A7E. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Confirm booking, maternity theme, step 4 of 4. Goal: confirm a pregnancy visit.
Top to bottom:
1. Top bar: back arrow, "Confirm booking", and "Step 4 of 4" on the right.
2. One white rounded container: "Dr. Ananya Kapoor · Obstetrics & Maternity", "Sunrise Health Clinic", "Today, 2 Dec · 11:00 - 11:20 AM", and a "Change" link.
3. Directly on the background: "What kind of visit is this?" with chips "General", "Pregnancy" (selected, rose fill), "Child", "Follow-up", "Other".
4. Under the chips, a small rose-tint note: "Baby-friendly look is on. You can switch it anytime in Profile."
5. A collapsed row "+ Add a short note for Dr. Kapoor (optional)".
6. Sticky bottom bar with the full-width rose button "Confirm booking".
No bottom tab bar on this screen.
```

### M3. Live Queue (maternity)

```text
Mobile app UI, 390x844. A warm, gentle, baby-friendly clinic appointment app for expectant mothers in India. Style: soft, spacious, tender, uncluttered, gently rounded shapes; same layout as the standard patient app, only the colours and small illustrations change. Colours: background #FDF8F6, white surfaces #FFFFFF, primary rose #9B3D57 (white text on it), soft rose tint #FBE9EE with dark rose text #74293E, text #2B2123, secondary text #645256, dividers #E8D5D9, input borders #8A7A7E. Status colours: success #17603A on #E6F5EC, warning #7C4A03 on #FEF4E2, danger #A61B2B on #FDEBED, info #184E77 on #E6F1FA. Font: Plus Jakarta Sans, 24px bold titles, 16px body, 14px secondary text, tabular numbers for times and tokens. Layout: content sits directly on the background with thin dividers between rows; use one white rounded container only for the single main block on a screen. Buttons: full-width, 48px tall, 12px radius, one primary button per screen, tap targets at least 44px.

Screen: Live queue, maternity theme, waiting state. Goal: calm, honest token tracking for an expectant mother.
Top to bottom:
1. Top bar: "Live Queue" with a small green "Live" pill on the right.
2. One white rounded container: caption "YOUR TOKEN" with a large "#04" in rose and a rose-tint pill "Waiting · Maternity"; two columns below: "1st in line" with "You're next up", and "about 10-15 min" with "Estimated wait"; caption "Updated just now · A guide only, it updates automatically".
3. Directly on the background after a thin divider: a small soft cradle-and-leaf icon, the text "Take a comfortable seat and sip some water. We'll alert you here as soon as Dr. Kapoor is ready.", and a rose-tint outlined button "Open pregnancy and breathing tips".
4. Bottom tab bar, Queue active in rose. Never show other patients' names or tokens.
```

---

## Notes

- **Staff screens now use the staff palette.** The previous version said staff screens use a slate-blue palette but pasted the green patient block into them.
- **Live Queue, called state has no button.** `RULES.md` has no endpoint for an "I'm heading in" acknowledgement, so the screen only shows the message.
- **Queue version labels (v14 and so on) were removed from the screens.** Clients use the version internally; staff don't need to see it.
- **Home no longer has a "Manage" button or a "View past visits" link.** Tapping the appointment opens its details, and past visits belong in the appointments list.