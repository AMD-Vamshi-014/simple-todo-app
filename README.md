# Simple Todo

A calm, fast, zero-dependency todo app built with vanilla HTML, CSS, and JavaScript.

## Features

- Add, complete, edit (double-click or edit button), and delete tasks
- Priority flag toggle for important items
- Filter between **All**, **Active**, and **Completed** views with live counts
- Drag-and-drop reordering
- Undo toast after removing tasks or clearing completed items
- Progress bar and daily date header
- Automatic persistence via `localStorage`
- Light & dark themes respecting system preference
- Keyboard shortcut: press `/` to focus the task input

## Run Locally

No build step required. Open `index.html` directly in your browser, or serve the directory with any static server:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deployment

Live app: [https://simple-todo-app-sand.vercel.app](https://simple-todo-app-sand.vercel.app)

Hosted as a static site on [Vercel](https://vercel.com).
