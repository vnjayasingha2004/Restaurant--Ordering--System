# Git workflow

`main` always holds working code. Nobody pushes to it directly: every change
comes in through a pull request that passes CI.

## Branches

Each member works on their own branch, named after them (first and last name,
lower case, joined with a hyphen) and their part of the project:

```
vinira-jayasingha/ui-reservations
firstname-lastname/your-area
...
```

Create yours from the latest `main`:

```bash
git checkout main
git pull
git checkout -b firstname-lastname/your-area
git push -u origin firstname-lastname/your-area
```

## Day to day

1. Commit small, working steps with a clear message (see below).
2. Push your branch often so the others can see progress.
3. Keep up to date with `main` so merges stay small:

   ```bash
   git fetch origin
   git merge origin/main
   ```

## Merging into main

1. Open a pull request from your branch into `main` and fill in the template.
2. Wait for CI (client and server checks) to go green.
3. Ask at least one other member to review it.
4. Merge it, then keep working on the same branch.

## Commit messages

Start with the type of change, then say what it does:

```
feat(server): add order status updates
fix(client): keep the header readable on the reserve page
test(server): cover cancelled reservations
docs: explain how to run the database
```

Common types: `feat`, `fix`, `refactor`, `test`, `docs`, `ci`, `chore`.

## Releases

When a version is ready to hand in or demo, tag it on `main`:

```bash
git tag v1.0.0
git push origin v1.0.0
```

The release workflow runs CI again and attaches the built client and server
to a GitHub release.
