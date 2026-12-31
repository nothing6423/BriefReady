BriefReady

Agree on what “done” means before work starts.

 Project overview and problem statement
Website requests are often vague: “Need a modern site, ASAP.” Developer and client can picture different things, which leads to rework, extra requests and disagreements. BriefReady turns a client’s request into points marked **Confirmed**, **Unclear** or **Missing**, questions to ask, and an editable brief with a Done-When checklist. It runs in the browser with rules, not an AI model.

 Key features
- Review of a request, with the client’s own words quoted for stated points
- Choices for vague words such as “modern”, and reading of common typos and some Hinglish
- Client questions, including your own custom questions
- Editable brief and Done-When checklist
- Gmail drafts for questions, brief and change requests
- Reading of numbered client replies
- Scope-change check on later messages
- Multiple projects and approval snapshots
- Markdown checklist export and GitHub issue links
- Quote helper based on your own rates

Tech stack
React, TypeScript, Vite, vite-plugin-singlefile, chrono-node, Vitest and Playwright.

Installation and setup
Requires Node.js (20.19+ or 22.12+) and npm. In the project folder:

    npm install

To only use the app, open `docs/index.html` in a browser; no installation is needed.

 How to run the project
    npm run dev       # local development server
    npm test          # unit tests
    npm run build     # type-check and write docs/index.html

The browser test needs Playwright, which is not a listed dependency:

    npm install --no-save playwright
    npx playwright install chromium
    npm run build
    npm run smoke

 Project structure
    src/
      App.tsx         main interface
      Tools.tsx       reply, scope, approval, export and quote panels
      engine.ts       analysis rules
      lexicon.ts      word lists
      normalise.ts    typo and Hinglish reading
      brief.ts        brief, checklist and questions
      extras.ts       reply reading, scope check, links, quote size
      *.test.ts       tests
    e2e/smoke.cjs     browser test
    docs/index.html   built app
    screenshots/      images used in this README

Privacy
Projects are saved in your browser’s localStorage. Text goes to Gmail or GitHub only when you press a Gmail or issue link.

Known limitations
- Website requests in English; unusual wording can be missed or misread. Read every point before sending.
- “Chatbot” is treated as live chat, and typed dates are not checked.
- Letter replies such as `1a` work only for questions with options.
- Not yet tested with real users.

Future improvements
- Client answer link
- Change history
- Revision limits and payment terms
- Tracker for content awaited from the client
- More project types and fuller Hindi/Hinglish support
  
Live demo: https://nothing6423.github.io/BriefReady/

 Contribution and license
Participant: Joy Dias (solo).The plan and deck were prepared with help from Claude and Gemini. No AI runs inside the product.

Suggestions and bug reports are welcome through GitHub Issues.

No license has been chosen yet, so the usual copyright restrictions apply.
