# Job Autofill — Chrome Extension

> Automatically fill Workday, Greenhouse, Lever & Ashby job application forms using AI-powered resume parsing.

---

##  Project Structure

```
workday/
├── client/          # React dashboard (Vite + Tailwind)
├── server/          # Node.js + Express backend
└── extension/       # Chrome Extension (Manifest V3)
```

---

##  Quick Start

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- Chrome browser

### 1. Install Dependencies

```bash
# From project root
npm install            # installs concurrently
npm run install:all    # installs server + client deps
```

### 2. Configure Server

```bash
cd server
cp .env.example .env
```

Edit `server/.env`:

```env
PORT=5000
MONGO_URI=mongodb://localhost:27017/workday_autofill
JWT_SECRET=your_super_secret_key_here
OPENAI_API_KEY=sk-...         # Optional — leave blank for rule-based mode
```

### 3. Start Development

```bash
# From project root — starts both server (5000) and client (5173)
npm run dev
```

Or start individually:
```bash
npm run dev:server    # Backend only
npm run dev:client    # Frontend only
```

---

### Install Chrome Extension

1. Open Chrome → `chrome://extensions`
2. Enable **Developer Mode** (top right toggle)
3. Click **Load unpacked**
4. Select the `extension/` folder

The extension icon (⚡) will appear in your toolbar.

---

##  How to Use

### Step 1 — Create Account
Navigate to `http://localhost:5173` → Register

### Step 2 — Upload Resume
- Drag & drop a **PDF or DOCX** file
- Wait for parsing to complete (~3–5 seconds)
- Review and edit extracted fields if needed

### Step 3 — Autofill a Job Application
1. Navigate to a Workday / Greenhouse / Lever job posting
2. Click "Apply" to open the application form
3. Click the  extension icon in Chrome toolbar
4. Click ** Autofill Application**
5. Review the preview modal — confirm or cancel
6. Fields are filled automatically with green highlights

---

## 🔧 API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login → JWT |
| GET  | `/api/auth/me` | Get current user |
| POST | `/api/resume/upload` | Upload PDF/DOCX |
| GET  | `/api/resume` | Get active resume |
| GET  | `/api/resume/:id/status` | Poll parse status |
| PATCH| `/api/resume/:id` | Update parsed data |
| POST | `/api/autofill/map` | AI field mapping |
| GET  | `/api/autofill/preview` | Get resume preview |
| GET  | `/health` | Health check |

---

##  AI Field Mapping

The system uses **OpenAI GPT-4o-mini** to intelligently map your resume fields to job application form fields.

**Without API key** → falls back to rule-based regex matching (still works great for standard fields).

To enable AI:
```env
OPENAI_API_KEY=sk-your-key-here
```

---

## 🧪 Supported Platforms

| Platform | Status |
|----------|--------|
| Workday (`myworkdayjobs.com`) 
| Greenhouse (`greenhouse.io`) 

### Workday Notes
- Uses `data-automation-id` attributes for reliable field detection
- Handles React-controlled inputs via native value setter
- MutationObserver re-scans on SPA page transitions

---

## 🗂️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19 + Vite + Tailwind CSS v4 |
| Backend | Node.js + Express + MongoDB |
| Auth | JWT + bcrypt |
| Resume Parsing | pdf-parse + mammoth + regex |
| AI Mapping | OpenAI GPT-4o-mini |
| Extension | Chrome MV3 + Vanilla JS |
| Validation | Joi |

---

##  Security

- JWT tokens stored in `chrome.storage.local` (isolated per extension)
- Resume files deleted from server after parsing
- CORS restricted to localhost + chrome-extension origins
- Rate limiting on API routes (especially AI endpoint)
- Input validation on all request bodies

---

##  Development Tips

### Reset Database
```bash
mongosh workday_autofill --eval "db.dropDatabase()"
```

### Build Extension for Production
No build step needed — the `extension/` folder is loaded directly into Chrome.

### Build Frontend for Production
```bash
npm run build:client
```
Output in `client/dist/`

---

##  Extension Files

| File | Purpose |
|------|---------|
| `manifest.json` | MV3 configuration |
| `background/service-worker.js` | Auth + API proxy |
| `content/content-script.js` | Main orchestrator |
| `content/field-detector.js` | DOM field scanning |
| `content/autofill-engine.js` | Field filling logic |
| `content/mutation-observer.js` | SPA re-scan |
| `content/overlay.css` | Preview modal styles |
| `popup/popup.html` | Extension popup |
| `popup/popup.js` | Popup controller |
| `utils/storage.js` | chrome.storage helpers |
| `utils/message-bus.js` | Message passing |
