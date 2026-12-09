# Income & Expense Tracker

A responsive, browser-based tracker for money coming in and going out. Built with **HTML5, CSS3 and vanilla JavaScript (ES6+)** only. No frameworks.

**Live demo:** Run locally: [http://localhost:5500](http://localhost:5500)

<!-- Replace this line with your GitHub Pages URL after deployment. -->

## Screenshots

<!-- Optional: add screenshots here after testing at mobile, tablet, and desktop sizes. -->

## Features

**Core**
- Add a transaction: description, amount, type, category and date
- Summary cards: total income, total expenses and balance, updated instantly
- Transaction list with income (green) and expenses (red) clearly distinct
- Delete a transaction; the summary updates automatically
- Form validation with clear messages: no empty fields, amount must be a positive number
- Empty state when there are no transactions (or no filter matches)
- Data saved in `localStorage`, so it survives page reloads

**Also included**
- Edit a transaction
- Search and filter by type and category
- Dark / light mode toggle (remembers your choice)
- Spending-by-category bars built with plain CSS
- Export transactions as CSV
- Balance shown in a second currency using the free Frankfurter API (`fetch` + `async/await`)

## Project structure

```
income-expense-tracker/
├── index.html
├── style.css
├── script.js
├── README.md
├── .gitignore
└── screenshots/
```

## Run locally

Open `index.html` in any modern browser. No build step or installation needed.

## Push to GitHub and deploy

```bash
git init
git add .
git commit -m "Add project structure and HTML layout"
git branch -M main
git remote add origin https://github.com/<your-username>/income-expense-tracker.git
git push -u origin main
```

Then in the repo go to **Settings > Pages**, choose **Deploy from a branch**, select `main` and `/ (root)`, and save. Your live link will be `https://<your-username>.github.io/income-expense-tracker/`.

Suggested commit sequence: HTML structure, base CSS, responsive layout, add/delete logic, validation, localStorage, edit and filters, dark mode, chart, CSV export, currency API, README.

## Technical notes

- Semantic tags: `header`, `main`, `section`, `article`, `form`, `footer`; every input has a `<label>`
- Responsive with CSS Grid and Flexbox, using media queries at 600px and 900px
- ES6+: `const`/`let`, arrow functions, template literals, destructuring, spread, array methods (`map`, `filter`, `reduce`), `async/await`
- User text is escaped before it is inserted into the page

## Where AI helped

_Update this before submitting._ AI (Claude) was used for: the initial project structure, ideas for the validation flow, and explanations of the Frankfurter API call. I reviewed and understand all the code and can explain it in the viva.
