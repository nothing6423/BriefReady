# BriefReady

**Agree on what “done” means before work starts.** Paste a client’s website request and get a review (Confirmed / Unclear / Missing), questions for the client, and an editable brief with a Done-When checklist.

## How a developer uses it
1. Paste the request and press **Review request**.
2. Send the questions through Gmail.
3. Enter the client’s answers, one by one or from a numbered reply.
4. Check the brief, then send it to the client for final confirmation.
5. Save the client’s approval as a snapshot.
6. Export the tasks, and check later messages for scope changes.

## New features
| Feature | What it does |
|---|---|
| Send buttons | Opens a prefilled Gmail draft, for both the questions and the brief with checklist. You choose the recipient and press send. |
| Read the client’s reply | Fills answers from a reply such as `1a, 2c` or `3) 15 March 2027`, after a preview. |
| Scope-change check | Compares a new message with the current review and answers: New, Changed or Contradicts. |
| Change request | Drafts a Gmail message listing the changes and the extra cost, asking for approval. |
| Multiple projects | Create, name, switch and delete projects. |
| Approval snapshots | Keeps a dated copy of the brief with the client’s approval words. |
| Developer exports | Markdown checklist, and prefilled GitHub issue links (`owner/name`). |
| Custom questions | Add your own question in Review; it joins the client message, and the answer goes into the brief. |
| Quote helper | Fixed fee + pages × page rate + features × feature rate. Only confirmed or answered items count. |

## Privacy
Projects are saved in your browser (localStorage). The rules run in the browser with no AI model. Text goes to Gmail or GitHub only when you press a Gmail or issue link.

## Develop
    npm install
    npm run dev      # local development
    npm test         # tests
    npm run build    # writes docs/index.html
    npm run smoke    # browser test of the built file (needs Playwright)

`src/engine.ts` analysis rules, `src/brief.ts` brief and questions, `src/extras.ts` reply reading, scope check, links and quote, `src/Tools.tsx` the new panels, `src/App.tsx` main interface.

## Put it online with GitHub Pages
Push the project to a GitHub repository, open **Settings → Pages**, choose **Deploy from a branch**, then select your branch and the `/docs` folder.

## Known limitations
- Website requests in English; rules can miss or misread unusual wording. Read every point before sending.
- Client replies are pasted in by the developer; nothing is received automatically.
- Dates typed as answers are not checked.
- A page-list answer should name the pages with commas, or the quote counts it wrongly.
- Long prefilled messages can be cut off by some apps; use **Copy** instead.
- The quote is a rough draft that prices every feature the same.
- Not yet tested with real users.

## Libraries and AI disclosure
React, chrono-node, Vite, vite-plugin-singlefile, TypeScript, Vitest, Playwright. Claude (Anthropic) wrote the code, tests and README, working from the Round 1 plan; the plan and deck were prepared with help from Claude and Gemini. No AI runs inside the product. Participant: Joy Dias (solo).
