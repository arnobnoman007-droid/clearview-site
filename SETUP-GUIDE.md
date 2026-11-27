# ClearView website — setup guide

Follow these steps in order. It takes about **30 minutes**. You don't need to know how to code.

**What you need:** your Supabase, Resend, GitHub and Vercel accounts (already made ✅) and this folder, unzipped.

> **Keep your keys secret.** Never paste the *service_role* key or the Resend API key into `config.js`, a chat, or an email. They only go into Vercel (step 5).

---

## Step 1 — Create the database (Supabase)

1. Open **supabase.com/dashboard** → click your **clearview** project.
2. In the left menu click **SQL Editor** → **New query**.
3. Open the file `supabase/setup.sql` (in Notepad), select everything (Ctrl+A), copy, and paste it into Supabase.
4. Click **Run** (bottom right).
5. You should see **"ClearView database is ready ✔"**. 

This creates the tables for bookings, quotes, services and prices, settings, website photos, plus the security rules.

---

## Step 2 — Copy your Supabase keys

1. In Supabase, go to **Project Settings** (gear icon) → **API** (or **Data API** / **API Keys**).
2. Copy these three things into Notepad:
   - **Project URL** — looks like `https://abcdxyz.supabase.co`
   - **anon / public key** — a long code (this one is safe to be public)
   - **service_role key** — a long code marked *secret* (**keep this private**)

> If you see newer key names: use the **publishable** key in place of *anon*, and a **secret** key in place of *service_role*.

---

## Step 3 — Create your owner login (for the Admin page)

1. In Supabase: **Authentication** → **Users** → **Add user** → **Create new user**.
2. Enter **your email** and a **strong password**. Tick **Auto Confirm User**. Click **Create**.
3. Go back to **SQL Editor** → **New query**, paste this (change the email to yours), click **Run**:

```sql
insert into public.admins (user_id)
select id from auth.users where email = 'YOUR-EMAIL@gmail.com';
```

4. Also set where booking alerts go:

```sql
update public.settings set owner_email = 'YOUR-EMAIL@gmail.com' where id = 1;
```

---

## Step 4 — Put the public keys in `config.js`

1. Open `config.js` in Notepad.
2. Replace `https://YOUR-PROJECT-ID.supabase.co` with your **Project URL**.
3. Replace `YOUR-SUPABASE-ANON-PUBLIC-KEY` with your **anon / public** key.
4. While you're here, change the business name, phone, email, hours and banner text if you want.
5. Save the file.

(Only the *anon* key goes here. **Never** the service_role key.)

---

## Step 5 — Upload to GitHub, then Vercel

### 5a. GitHub
1. Go to **github.com** → **+** (top right) → **New repository**.
2. Name: `clearview-site` · choose **Private** · click **Create repository**.
3. On the next page click **uploading an existing file**.
4. Open the unzipped `clearview-site` folder, select **everything inside it** (Ctrl+A), and drag it into the GitHub page. Wait for all files to finish uploading.
5. Click **Commit changes**.

### 5b. Resend API key
1. Go to **resend.com** → **API Keys** → **Create API Key**.
2. Name: `clearview` · Permission: **Sending access** → **Add**.
3. Copy the key (starts with `re_`) into Notepad. Resend only shows it once.

### 5c. Vercel
1. Go to **vercel.com** → **Add New…** → **Project**.
2. Find `clearview-site` in the GitHub list → **Import**.
3. Framework preset: **Other**. Leave build settings empty.
4. Open **Environment Variables** and add these (Name → Value):

| Name | Value |
|---|---|
| `SUPABASE_URL` | your Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | your **service_role** (secret) key |
| `RESEND_API_KEY` | your Resend key (`re_…`) |
| `OWNER_EMAIL` | the email that receives new-booking alerts |
| `BUSINESS_NAME` | `ClearView Pressure Washing` |

5. Click **Deploy**. After about a minute you get a link like `clearview-site.vercel.app`. 🎉

---

## Step 6 — Allow password-reset links (optional but recommended)

In Supabase: **Authentication** → **URL Configuration**:
- **Site URL:** your Vercel link (e.g. `https://clearview-site.vercel.app`)
- **Redirect URLs:** add `https://clearview-site.vercel.app/admin`

---

## Step 7 — Test everything

1. Open your Vercel link → **Book Now** → make a test booking using **the same email you signed up to Resend with**.
2. You should get a confirmation email, and the owner email gets a "New booking" alert.
3. Open `your-link/admin` → log in with the owner email + password from Step 3. Your test booking is there.
4. Try **Website photos**, **Services & prices** and **Booking settings**.
5. Fill in the **Free Quote** form and check it appears under **Quote requests**.

### About emails during testing
Until you verify a domain in Resend, emails are sent from `onboarding@resend.dev` and can **only be delivered to the email you signed up to Resend with**. That's fine for testing.

To email real customers later:
1. Resend → **Domains** → **Add domain** (e.g. `clearviewwash.com`) and add the DNS records it shows at your domain provider.
2. In Vercel add one more variable: `FROM_EMAIL` = `ClearView Pressure Washing <bookings@clearviewwash.com>` → redeploy.

---

## Changing things later

| I want to… | Do this |
|---|---|
| Change prices or hide a service | Admin → **Services & prices** |
| Change working days, hours, slot length, instant vs. approval | Admin → **Booking settings** |
| Block a holiday | Admin → **Booking settings → Blocked dates** |
| Replace a photo | Admin → **Website photos** → Replace photo |
| Change phone, email, hours text, banner | Edit `config.js` on GitHub (pencil icon) → Commit. Vercel updates in ~1 minute. |

---

## If something doesn't work

| Problem | Fix |
|---|---|
| Booking page says "Online booking is not connected yet" | Check `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in Vercel, then **Redeploy** (Deployments → ⋯ → Redeploy). |
| Admin says "not connected to Supabase" | `config.js` still has the placeholder values (Step 4). |
| Admin says "This account is not an admin" | Run the `insert into public.admins …` query from Step 3 with the exact login email. |
| No emails arrive | Check `RESEND_API_KEY` in Vercel. During testing, book with your Resend sign-up email. Check spam. Resend → **Logs** shows every send. |
| Site stopped working after a quiet week | Supabase free projects pause after a week with no activity. Open the Supabase dashboard → **Resume project**. For a real business, upgrade Supabase to Pro. |

---

## Before using this for a real business
- Vercel's free **Hobby** plan is for **non-commercial** use only. A real business site needs **Vercel Pro**.
- Supabase **Free** projects pause after a week of low activity. A real business should use **Supabase Pro**.
- Replace the demo reviews, ratings, team names and stats with the business's **real** ones.
