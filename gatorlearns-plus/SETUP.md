# GatorLearns PLUS+ setup guide (for teammates)

Follow these steps in order. Where Windows and Mac differ, both are shown, so use the one for your computer. Expect about 30 minutes the first time, most of it waiting for installs.

---

## 1. Install the tools (one time)

1. **Python:** go to https://www.python.org/downloads and install it.
   - **Windows:** on the first installer screen, **tick "Add python.exe to PATH"**, then click Install Now.
2. **Node.js:** go to https://nodejs.org and install the **LTS** version with the default settings.
3. **Git:**
   - **Windows:** download it from https://git-scm.com/download/win and click Next through the installer with the default settings.
   - **Mac:** open Terminal and run `git --version`. If it isn't installed, macOS offers to install it. Click Install.

Then open a **new** terminal window:
- **Windows:** press the Windows key, type `PowerShell`, and press Enter.
- **Mac:** press Cmd+Space, type `Terminal`, and press Enter.

Check that everything installed. Each command should print a version number:

```
python --version      (Mac: python3 --version)
node --version
git --version
```

**Windows only:** run this once so PowerShell is allowed to run npm and Python environments. Type `Y` if it asks.

```
Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
```

## 2. Get your own free Gemini API key

1. Go to https://aistudio.google.com/apikey and sign in with a Google account.
2. Click **Create API key** and copy the key.
3. Keep it private. **Never commit it to GitHub or paste it in group chats.** Each teammate uses their own key.

## 3. Get the code

1. Accept the GitHub invite. Check your email, or go to https://github.com/notifications.
2. In your terminal, go to your Desktop:
   ```
   cd ~/Desktop
   ```
3. Download the repo. Replace `USERNAME` with the repo owner's GitHub username:
   ```
   git clone https://github.com/USERNAME/gatorlearns-plus.git
   ```
   If a sign-in window pops up, sign in to GitHub.
4. You now have a `gatorlearns-plus` folder on your Desktop.

## 4. Set up the backend

In the same terminal:

```
cd ~/Desktop/gatorlearns-plus/backend
```

Create and turn on a Python environment:

| Windows | Mac |
|---|---|
| `python -m venv .venv` | `python3 -m venv .venv` |
| `.venv\Scripts\activate` | `source .venv/bin/activate` |

Your terminal line should now start with `(.venv)`.

Install the packages. This takes 5–15 minutes:

```
pip install -r requirements.txt
```

Create your key file:

| Windows | Mac |
|---|---|
| `copy .env.example .env` | `cp .env.example .env` |
| `notepad .env` | `open -e .env` |

In the editor, change `GEMINI_API_KEY=paste-your-key-here` to your real key, with no spaces or quotes. Save and close.

Start the backend:

```
uvicorn app:app --reload --port 8000
```

It's ready when it prints `Application startup complete.` **Leave this window open.**

Check it: open http://localhost:8000/api/courses in your browser. You should see `"Sample - Intro to Programming"`.

## 5. Set up the frontend

Open a **second** terminal window and run:

```
cd ~/Desktop/gatorlearns-plus/frontend
npm install
npm run dev
```

When it shows `Local: http://localhost:5173/`, open **http://localhost:5173** in your browser. The header should have a green dot and say "Tutor connected".

---

## Every time after this

**Get your teammates' latest changes first.** In any terminal, run:

```
cd ~/Desktop/gatorlearns-plus
git pull
```

If `requirements.txt` or `package.json` changed, rerun `pip install -r requirements.txt` (with the venv on) or `npm install`.

**Start the backend (terminal 1):**

| Windows | Mac |
|---|---|
| `cd ~/Desktop/gatorlearns-plus/backend` | `cd ~/Desktop/gatorlearns-plus/backend` |
| `.venv\Scripts\activate` | `source .venv/bin/activate` |
| `uvicorn app:app --reload --port 8000` | `uvicorn app:app --reload --port 8000` |

**Start the frontend (terminal 2):**

```
cd ~/Desktop/gatorlearns-plus/frontend
npm run dev
```

Then open http://localhost:5173. Press **Ctrl+C** in a terminal to stop that part.

## Sharing your changes

```
cd ~/Desktop/gatorlearns-plus
git pull
git add .
git commit -m "Short description of what you changed"
git push
```

Always `git pull` before you start working and before you push. That way you don't overwrite each other's work.

---

## If something goes wrong

| What you see | What to do |
|---|---|
| "running scripts is disabled on this system" (Windows) | Run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` and type `Y`. |
| `pip` or `uvicorn` is "not recognized" | The Python environment isn't on, so `(.venv)` isn't showing. Run the activate command from step 4. |
| `python` opens the Microsoft Store (Windows) | Reinstall Python with "Add python.exe to PATH" ticked, then open a new terminal. |
| Red dot, "Can't reach the backend" | The backend terminal isn't running or crashed. Check that window. |
| "Gemini rejected the API key" | Fix the key in `backend/.env`, save, then stop the backend (Ctrl+C) and start it again. |
| "Hit the Gemini free-tier limit" | Wait a minute and try again. |
| Your study sessions disappeared | Sessions are saved in your browser, so they don't sync between computers. That's expected. |
