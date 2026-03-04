# Weekly Pulse — Notion Integration Setup Guide

## What This Does

Employees fill in a weekly report form at your public URL. Each submission is saved automatically into a **Notion database**. The admin uses Notion to view, filter, and export reports — and can build CEO reports directly in Notion without any coding.

## Architecture

```
Employee (browser)
  → index.html  →  POST JSON  →  Netlify Function (server-side, secure)
                                      ↓  NOTION_API_KEY (env var, never exposed)
                                  Notion API
                                      ↓
                              Notion Database "Weekly Reports"
                                      ↓
                          Admin views / CEO Report page in Notion
```

---

## STEP 1 — Notion Setup (one-time, manual)

### 1a. Create a Notion Integration

1. Go to **https://www.notion.so/my-integrations**
2. Click **+ New integration**
3. Name it: `Weekly Pulse Reporter`
4. Under **Capabilities**, enable: **Insert content**
5. Click **Submit**
6. Copy the **Internal Integration Token** (starts with `secret_...`)
   → This is your `NOTION_API_KEY`

### 1b. Create the "Weekly Reports" Database

In your Notion workspace, create a **new full-page database** named `Weekly Reports`.

Add the following properties (rename/add from the default):

| Property Name    | Type      | Select Options (for Select type)                                                     |
|------------------|-----------|--------------------------------------------------------------------------------------|
| Submission       | Title     | —                                                                                    |
| Employee Name    | Text      | —                                                                                    |
| Email            | Email     | —                                                                                    |
| Department       | Select    | Engineering, Product, Design, Marketing, Sales, Operations, HR, Finance, Customer Success, Other |
| Manager          | Text      | —                                                                                    |
| Week Of          | Date      | —                                                                                    |
| Submitted At     | Date      | —                                                                                    |
| Accomplishments  | Text      | —                                                                                    |
| Next Week Plans  | Text      | —                                                                                    |
| Blockers         | Text      | —                                                                                    |
| Support Needed   | Text      | —                                                                                    |
| Blocker Priority | Select    | None, Low, Medium, High                                                              |
| Morale           | Select    | Great, Good, Okay, Stressed, Struggling                                              |
| Workload         | Text      | —                                                                                    |
| Feedback         | Text      | —                                                                                    |
| Anonymous        | Checkbox  | —                                                                                    |

### 1c. Share the Database with Your Integration

1. Open the `Weekly Reports` database page in Notion
2. Click **...** (three dots, top right) → **Add connections**
3. Search for `Weekly Pulse Reporter` and add it
4. Copy the **Database ID** from the URL:
   - URL looks like: `https://www.notion.so/YourWorkspace/[DATABASE_ID]?v=...`
   - The Database ID is the 32-character string before `?v=`
   → This is your `NOTION_DATABASE_ID`

### 1d. Create Admin Views (recommended)

In the `Weekly Reports` database, create these views:

| View Name              | Type   | Setup                                                          |
|------------------------|--------|----------------------------------------------------------------|
| All Submissions        | Table  | Sort by `Submitted At` descending                             |
| This Week              | Table  | Filter: `Week Of` = current Monday (update each Monday)       |
| High Priority Blockers | Table  | Filter: `Blocker Priority` = High OR Medium                   |
| Morale Tracker         | Table  | Show: Name, Morale, Workload, Week Of; sort by Week Of desc   |
| By Department          | Board  | Group by: `Department`                                        |

### 1e. Create CEO Report Page (optional)

In Notion, create a page called **CEO Weekly Reports** with this structure:

- **[Template] Weekly CEO Report** page containing:
  - A callout block: `Week of [DATE]`
  - A **Linked Database** view of `Weekly Reports` (filtered to current week)
  - Heading: `Highlights` + callout for admin to write bullet points
  - Heading: `Blockers Requiring Attention` + callout for action items
  - Heading: `Team Pulse` + note morale distribution
  - Heading: `Notes`

Each week, admin duplicates the template, renames it with the date, updates the filter, and fills in narrative sections.

---

## STEP 2 — Deploy to Netlify (one-time)

### 2a. Push to GitHub

```bash
git add .
git commit -m "Add Notion integration"
git push origin main
```

### 2b. Deploy on Netlify

1. Go to **https://app.netlify.com** → **Add new site** → **Import an existing project**
2. Connect GitHub and select this repository
3. Build settings:
   - **Build command**: *(leave blank)*
   - **Publish directory**: `.`
4. Click **Deploy site**

### 2c. Set Environment Variables in Netlify

1. Go to **Site configuration → Environment variables**
2. Add two variables:
   - `NOTION_API_KEY` = `secret_...` (your integration token from Step 1a)
   - `NOTION_DATABASE_ID` = the 32-char ID from Step 1c
3. Click **Save**
4. Go to **Deploys** → **Trigger deploy → Deploy site** to apply the new variables

Your form is now live at `https://[your-site-name].netlify.app`

### 2d. (Optional) Custom Domain

In Netlify → **Domain management** → **Add custom domain** to use your own URL.

---

## STEP 3 — Local Testing (optional)

To test locally before deploying:

```bash
# 1. Install Netlify CLI (one-time)
npm install -g netlify-cli

# 2. Fill in your real values in .env (copy from .env.example)
cp .env.example .env
# then edit .env with your real NOTION_API_KEY and NOTION_DATABASE_ID

# 3. Run local dev server
netlify dev
# Opens at http://localhost:8888
# The form will submit to your real Notion database
```

---

## Admin Export Workflow

### Export to CSV / Excel

From any Notion table view:
1. Click **...** (three dots) at the top right of the database
2. Click **Export** → **Export to CSV** (or **Export to Excel**)
3. Select **Current view** to export only the filtered data

Import the CSV into Excel or Google Sheets to create charts and pivot tables for CEO presentations.

### Filter by Week

1. Go to the **"This Week"** view
2. Update the `Week Of` filter to the current Monday
3. All submissions for that week are displayed

---

## File Structure

```
notion/
├── index.html                       ← Employee-facing form (no login required)
├── netlify.toml                     ← Netlify config (functions directory, headers)
├── .gitignore                       ← Excludes .env and .netlify/ from git
├── .env.example                     ← Template for environment variables
├── .env                             ← Your real secrets (never committed to git)
├── SETUP.md                         ← This guide
└── netlify/
    └── functions/
        └── submit-report.js         ← Serverless proxy to Notion API
```

---

## Security Notes

- The Notion API key is **never in any HTML or JavaScript** — it lives only in Netlify's encrypted environment variable store
- The serverless function is write-only: it can only create new records, not read or delete existing ones
- Anonymous submissions automatically strip the employee's name, email, and manager from the Notion record
- Text is truncated server-side to Notion's limits, preventing oversized payloads
