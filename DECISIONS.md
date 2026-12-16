# Decisions

Why this project is built the way it is, in the owner's own words. Each
`<!-- OWNER: ... -->` block is for you to replace with your answer.

## Dependencies
Chosen: package.json and package-lock.json stay as they are

"npm audit" output showed 6 vulnerabilities (2 low, 4 high):
```
@graphql-tools/utils  10.10.1 - 12.0.1
Severity: high
GraphQL Tools: Prototype pollution in mergeIncrementalResult via non-primitive path segments - https://github.com/advisories/GHSA-c4qx-w738-7hr3
fix available via `npm audit fix`
node_modules/@graphql-tools/utils

effect  <=3.22.0
Severity: high
Effect: ReDoS in Schema.TemplateLiteral compiled regex - https://github.com/advisories/GHSA-7589-6fvf-x4pw
fix available via `npm audit fix --force`
Will install prisma@6.12.0, which is a breaking change
node_modules/effect
  @prisma/config  >=6.13.0-dev.1
  Depends on vulnerable versions of effect
  node_modules/@prisma/config
    prisma  >=6.13.0-dev.1
    Depends on vulnerable versions of @prisma/config
    node_modules/prisma

minimatch  11.0.6 - 11.0.9
minimatch: Proto Key Bypasses Cache-Key Weighting in minimatch's Shared Matcher Cache - https://github.com/advisories/GHSA-3924-r96c-gp9w
fix available via `npm audit fix --force`
Will install @nestjs/cli@12.0.13, which is a breaking change
node_modules/@nestjs/cli/node_modules/minimatch
  @nestjs/cli  >=12.0.14
  Depends on vulnerable versions of minimatch
  node_modules/@nestjs/cli
```

Decided to keep all versions as they are, reasons:

1. @graphql-tools/utils 12.0.1, high. "npm audit fix" does not help. Prototype pollution in mergeIncrementalResult, fixed in 12.0.2. But Apollo Server 5.5.3 requires <12.0.2, and Apollo Server 6 is under two weeks old, @nestjs/apollo does not support it yet. Neither Apollo Server nor NestJS calls the function.
Decision: keep current version.

2. effect 3.20.0, high. ReDoS in a schema regex. Used only by Prisma CLI to read our own prisma.config.ts, never on a request.
Decision: keep current version.

3. @prisma/config - caused by p2, no issue on its own.
Decision: keep current version.

4. prisma, high - caused by p3, no issue on its own.
Decision: keep current version.

5. minimatch 11.0.9, low. Used only by Nest CLI at build time, never in runtime.
Decision: keep current version.

6. @nestjs/cli - caused by p5, no issues on its own.
Decision: keep current version.

## Money type

Chosen: `amount` is `Float` / `DOUBLE PRECISION`.

<!-- OWNER: which type you store and return amounts as, and why; what the
README output would look like with the other option -->


## Primary keys and seed data

Chosen: `SERIAL` ids.

<!-- OWNER: what happens on the first insert after the seed, and how you
handled it -->


## Balance and available

Chosen: _not decided yet_

<!-- OWNER: which transactions count towards balance and towards available
(statuses, holds, parent_id), with an example from the data -->


## Monthly stats

Chosen: _not decided yet_

<!-- OWNER: how months are cut (time zone), what counts as income and
expense (own-account transfers, refunds, chargebacks), and what you do about
accounts in different currencies -->


## Mutations and concurrency

Chosen: _not decided yet_

<!-- OWNER: what stops two concurrent withdrawals or transfers from
overdrawing an account when the app runs in two replicas -->


## Nested data in GraphQL

Chosen: _not decided yet_

<!-- OWNER: how user -> accounts -> transactions / monthlyStats are loaded,
and what queries hit the database for the README query (without
transactions) -->


## Database initialization

Chosen: _not decided yet_

<!-- OWNER: how and where migrations run, what happens when two replicas
start at the same time, and how you would make them run exactly once -->


## Dockerfile

Chosen: _not decided yet_

<!-- OWNER: what ends up in the final image and why; its size and start
time -->


## Template conventions

Chosen: _not decided yet_

<!-- OWNER: which conventions from .claude/skills you kept, changed or
removed, and why -->


## What I delegated

Chosen: _not decided yet_

<!-- OWNER: what you wrote or decided yourself, what you delegated to a
tool, and how you checked the result -->
