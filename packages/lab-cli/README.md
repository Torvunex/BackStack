# backstack-lab

Check your [BackStack](https://back-stack.vercel.app) challenge solutions against your own running server. You write the server, `backstack-lab` starts it, tries it out like a real client would, and tells you in plain words what worked and what didn't.

You need Node 20.3 or newer.

## Check a challenge

Open a terminal in your project folder and run:

```
npx backstack-lab check 01-health-check
```

Use the challenge's name from its page on BackStack. The command:

1. starts your server on a free port (it prints the command it chose),
2. runs the challenge's checks,
3. stops your server again.

Each line starts with the name of the check. A failed check says what it sent, what it expected and what came back, like `GET /nope should answer 404, got 200`.

### Which command starts my server?

It uses the first of these that fits:

1. `--start "<command>"`, if you give one
2. the `start` script in your `package.json`
3. `server.ts` (run with `npx tsx`)
4. `main.py` (run with your `.venv` Python if there is one)
5. `go.mod` (run with `go run .`; it waits up to 2 minutes for the first download)
6. `Cargo.toml` (run with `cargo run`; it waits up to 5 minutes for the first build)

If it picks wrongly, say so directly:

```
npx backstack-lab check 01-health-check --start "node server.js"
```

### Options

| Option | What it does |
|---|---|
| `--start "<command>"` | Start your server with this command instead of guessing |
| `--no-save` | Check only. Don't offer to save the pass to your account |
| `--dir <path>` | Check the project in another folder instead of the current one |

## See the challenges

```
npx backstack-lab list
```

## Save your passes

When every check passes, the command offers to save the pass to your BackStack account. The first time, it shows a short code like `ABCD-EFGH` and shows a link to a page where you sign in and approve this computer. The code works once and expires after 10 minutes. After that, passes save by themselves.

To forget this computer, run:

```
npx backstack-lab logout
```

You can also remove a computer from the Lab page on the site. The link is kept in `~/.backstack-lab/config.json` in your home folder.

## The Lab database (challenges 05 to 07)

Challenges 05, 06 and 07 use a database. They need a **separate, empty database just for the Lab**, and you tell the command where it is with `LAB_DATABASE_URL`. Put it in your environment or in your project's `.env` file:

```
LAB_DATABASE_URL=postgres://user:password@localhost:5432/backstack_lab
```

Be careful with this one:

- **Before every run, the command erases everything in that database.** Never point it at data you want to keep.
- It refuses to run if `LAB_DATABASE_URL` is the same database as your `DATABASE_URL`.
- The first time it erases a database, it shows the database's name and host and waits for you to type `yes`. It remembers your answer for that database only.
- While it checks, the command starts your server with `DATABASE_URL` set to the Lab database, so your server keeps reading `DATABASE_URL` as it always does. Don't read `LAB_DATABASE_URL` in your own code. If your server writes somewhere else, the command stops and tells you.

On Neon, a new branch or a new project works well. Locally, `createdb backstack_lab` is enough.

## What gets sent

Only when you save a pass, the command sends BackStack three things:

- the challenge name (for example `01-health-check`),
- that challenge's version,
- the name of this computer, so you can tell your computers apart.

Nothing else leaves your machine. Your code, your server's output, your files and your database addresses are never sent. Checks run against your server on your own computer. Use `--no-save` to send nothing at all.

## Exit codes

| Code | Meaning |
|---|---|
| 0 | Every check passed |
| 1 | A check failed |
| 2 | Something needs fixing before the checks can run (no start command, server didn't start, no Lab database) |
| 130 | You pressed Ctrl+C. Your server is stopped too |

## For development

`BACKSTACK_API_URL` and `BACKSTACK_WEB_URL` point the command at a local copy of BackStack. Learners never need them.
