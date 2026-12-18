# 901 Face Off: sign-up site

Your link (once you finish Part 1): **https://asagthoward.github.io/901faceoff**

Do the parts in order. Everything happens in your web browser (a computer is easier than a phone for Parts 1–3).
Total time: about 20 minutes.

---

## Part 1: Turn the website on (5 min)

1. Go to **https://github.com/asagthoward/901faceoff** and sign in.
2. Click **Settings** (top row of tabs, far right).
3. Scroll all the way down to **Danger Zone** → click **Change visibility** → **Change to public** → confirm.
   *(Free GitHub only hosts websites from public repos. Only the website code is in here. Sign-ups go to your
   private Google Sheet, never here.)*
4. Scroll back up. In the left menu click **Pages**.
5. Under **Branch**, change **None** to **main**, leave the folder as **/ (root)**, and click **Save**.
6. Wait 1–2 minutes, then open **https://asagthoward.github.io/901faceoff** on your phone.
   You should see the site with a yellow "Preview mode" banner. ✅ That's expected for now.

---

## Part 2: Make the Google Sheet (10 min)

1. Go to **https://sheets.new**. Name the sheet `901 Face Off Sign-ups`.
   *(Use the Google account you want parent emails to come from.)*
2. In the sheet's menu: **Extensions → Apps Script**. A code editor opens.
3. Back on GitHub, open the **apps-script** folder → **Code.gs** → click the **copy** icon (two squares,
   top right of the code).
4. In the Apps Script editor, **select everything and delete it**, then **paste**.
5. *(Optional)* On line 16, to send new-sign-up alerts to a different address (or to Burke too), put the
   email(s) between the quotes: `var NOTIFY_EMAIL = 'you@gmail.com,burke@gmail.com';`
6. Click the **💾 Save** icon.
7. Next to the ▶ Run button, make sure the dropdown says **setup**. Click **▶ Run**.
8. Google asks for permission:
   **Review permissions** → choose your account → "Google hasn't verified this app" → **Advanced** →
   **Go to Untitled project (unsafe)** → **Allow**.
   *(This is normal for a script you made yourself.)*
9. The log at the bottom should list your sessions. Your sheet now has a **Signups** tab. ✅
10. Click the blue **Deploy** button → **New deployment**.
    - Click the ⚙️ gear next to "Select type" → **Web app**
    - **Execute as:** Me
    - **Who has access:** Anyone *(lets parents' phones send sign-ups; nobody can see your sheet)*
    - Click **Deploy** → **Copy** the **Web app URL** (it ends in `/exec`). Keep this tab open.

---

## Part 3: Connect the site to the sheet (3 min)

1. On GitHub, go back to the main page of the repo and click **config.js**.
2. Click the **✏️ pencil** icon (top right of the file) to edit.
3. Find this line near the top:
   ```
   appsScriptUrl: "",
   ```
   Paste your Web app URL **between the two quotes**:
   ```
   appsScriptUrl: "https://script.google.com/macros/s/AKfy...long...code/exec",
   ```
4. Click the green **Commit changes…** button → **Commit changes**.
5. Wait about 2 minutes, then refresh the site. The yellow banner should be gone.
6. **Test it:** sign up a fake player using your own email. Check that:
   - ✅ you see "You're signed up!"
   - ✅ a row appears in your sheet's **Signups** tab
   - ✅ you get the emails (check spam the first time)
7. In the sheet, set the test row's **Status** to **Cancelled** (or delete the row).

---

## Part 4: Change sessions, price or details (whenever you need to)

Edit **config.js** on GitHub the same way (✏️ pencil → change → **Commit changes**). Changes show on the
site within about 10 minutes.

**Location, price and spots for every session** are under `defaults:`
```
location: "MUS at “The Wall”",
price: "$40",
capacity: "TBD",
```
To limit spots, change `"TBD"` to a plain number with no quotes, e.g. `capacity: 12,`

**Sessions** are listed under `sessions:`, one line each. The end time fills in automatically (1 hour):
```
{ id: "dec21-a", date: "2026-12-21", start: "2:00 PM", title: "Face Off Session" },
```

**Add a session:** copy a line, give it a new `id`, and change the date, time or title:
```
{ id: "dec29-shoot", date: "2026-12-29", start: "12:30 PM", title: "Shooting and Stick Skills Session" },
```

**Payment** (shown after sign-up and in the parent's email):
- `paymentInstructions`: the payment text, e.g. `"We accept Venmo or cash."`
- `paymentLink`: the **Pay with Venmo** button. Change `url` to use a different link, or set `url: ""` to hide the button.

**Changing the logo later:** your logo is `images/logo.webp`. To use a different one, open the **images**
folder → **Add file → Upload files** → drop the new file (e.g. `new-logo.png`) → **Commit changes**. Then in
config.js change `logo: "images/logo.webp"` to `logo: "images/new-logo.png"`.

⚠️ **Three rules**
1. Keep the quotes and the comma at the end of each line. If the site goes blank, a quote or comma is missing.
2. Never change a session's `id` after people sign up for it.
3. `"TBD"` shows as "TBA" on the site. `capacity: "TBD"` means no limit.

---

## Part 5: Put it in your Instagram bio (1 min)

Instagram → **Edit profile → Links → Add external link**
- URL: `https://asagthoward.github.io/901faceoff`
- Title: `Sign up: Christmas break faceoff sessions`

---

## Day to day

- **See sign-ups:** open your Google Sheet. One row per player per session.
  To see one day's roster: **Data → Create a filter**, then filter the **Session** column.
- **Someone cancels:** set that row's **Status** to **Cancelled**. The spot opens on the site right away.
- **Paid:** tick the **Paid** checkbox.
- **Close sign-ups:** in config.js set `signupsOpen: false`.
- **Emails:** free Gmail sends about 100 script emails a day, roughly 50 sign-ups.
  If that runs out, sign-ups still save; only the emails stop.
- **Code.gs changed on GitHub?** Copy it into Apps Script again:
  1. In your Google Sheet: **Extensions → Apps Script**.
  2. On GitHub, open **apps-script/Code.gs** and click the **copy** icon.
  3. In Apps Script, select everything, delete it, paste, and click **💾 Save**.
     (If you had put an email in `NOTIFY_EMAIL`, put it back in before saving.)
  4. **Deploy → Manage deployments** → ✏️ → Version: **New version** → **Deploy**.
     That keeps the same URL. Don't use "New deployment", which would give you a new URL.
