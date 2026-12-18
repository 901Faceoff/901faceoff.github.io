/* =====================================================================
   901 FACE OFF — SITE SETTINGS
   ---------------------------------------------------------------------
   This is the ONLY file you need to edit to change times, location,
   price, spots, waiver text or payment instructions.

   Editing tips:
   - Keep the quotes "..." around text, and the comma at the end of lines.
   - "TBD" (or leaving a value empty "") shows as "TBA" on the site.
   - After editing, re-upload the whole folder to Netlify (see README).
   ===================================================================== */

window.FACEOFF_CONFIG = {

  /* ---- Connection to your Google Sheet ----------------------------
     Paste your Apps Script "Web app URL" here (step 1 in the README).
     While this is empty the site runs in PREVIEW MODE: nothing is saved,
     and a yellow banner says so. */
  appsScriptUrl: "https://script.google.com/macros/s/AKfycbyJ-B_If3ap3RN7RbgW47X3o0bAeKq-j7cWolnSrlg4y5mPO7zx2jq06H--FaRoubuG/exec",

  /* Turn all sign-ups off (for example, when you're done) with false. */
  signupsOpen: true,

  /* ---- Branding --------------------------------------------------- */
  businessName: "901 Face Off",
  tagline: "Specialized faceoff and all around skills training in Memphis. One-hour hands-on sessions",
  logo: "images/logo.webp",       // To use a different logo: upload it to /images and change this, e.g. "images/new-logo.png"
  instagram: "901faceoff",        // No @ sign
  coaches: "Asa Nischwitz and Burke Wade",   // Footer shows "Coached by ..."
  contactEmail: "",               // Optional. Shown in the footer if filled in.

  /* ---- Defaults for every session ---------------------------------
     A session uses these unless it has its own value below. */
  defaults: {
    location: "MUS at “The Wall”",
    price: "$40",                 // e.g. "$40" or "$40 per session"
    capacity: "TBD",              // Number of spots, e.g. 12. "TBD" = no limit yet (shows "Open").
    lengthMinutes: 60
  },

  /* ---- Sessions ---------------------------------------------------
     One line per session. To add one, copy a line and give it a NEW id.
     - id:    never change an id once people have signed up for it.
     - date:  YYYY-MM-DD
     - start: e.g. "2:00 PM". The end time is worked out from lengthMinutes.
     - title: the kind of session. Shown on the site, in emails and in the sheet.
     - You can also add location, price or capacity to any one line to
       override the defaults, e.g.
       { id: "dec29-shoot", date: "2026-12-29", start: "12:30 PM", title: "Shooting and Stick Skills Session", capacity: 8 },
  */
  sessions: [
    { id: "dec21-shoot", date: "2026-12-21", start: "12:30 PM", title: "Shooting and Stick Skills Session" },
    { id: "dec21-a",     date: "2026-12-21", start: "2:00 PM",  title: "Face Off Session" },
    { id: "dec22-shoot", date: "2026-12-22", start: "12:30 PM", title: "Shooting and Stick Skills Session" },
    { id: "dec22-a",     date: "2026-12-22", start: "2:00 PM",  title: "Face Off Session" },
    { id: "dec23-a",     date: "2026-12-23", start: "2:00 PM",  title: "Face Off Session" },
    { id: "dec28-shoot", date: "2026-12-28", start: "12:30 PM", title: "Shooting and Stick Skills Session" },
    { id: "dec28-a",     date: "2026-12-28", start: "2:00 PM",  title: "Face Off Session" },
    { id: "dec29-a",     date: "2026-12-29", start: "2:00 PM",  title: "Face Off Session" }
  ],

  /* ---- Form choices ----------------------------------------------- */
  grades: ["4th", "5th", "6th", "7th", "8th", "9th", "10th", "11th", "12th"],
  schools: [
    { value: "PDS", label: "Presbyterian Day School (PDS)" },
    { value: "Houston", label: "Houston High School" },
    { value: "CBHS", label: "Christian Brothers High School (CBHS)" },
    { value: "MUS", label: "Memphis University School (MUS)" }
    // "Other" with a text box is always added at the end automatically.
  ],
  experienceLevels: ["New", "Some experience", "Experienced"],

  /* ---- Waiver / consent (REQUIRED checkbox) -----------------------
     Use \n\n for a new paragraph. */
  waiverText: "I give permission for my child to take part in 901 Face Off training at Memphis University School (MUS). I understand that lacrosse is a physical contact activity. It can cause injuries, and I accept those risks. To the fullest extent the law allows, I release 901 Face Off coaches, and Memphis University School and its staff from all claims connected to my child's participation.",
  waiverCheckboxLabel: "I am the player's parent or guardian and I agree to the statement above.",

  /* ---- Payment (no payments are taken on the site) ----------------
     Shown on the confirmation screen and in the confirmation email. */
  paymentInstructions: "We accept Venmo or cash.",
  // The button under the payment text. To hide it, leave the url empty: url: ""
  paymentLink: { label: "Pay with Venmo", url: "https://venmo.com/code?user_id=3199282769297408548" }
};
