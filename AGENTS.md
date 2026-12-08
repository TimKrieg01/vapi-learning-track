# Vapi Learning Track

## Project overview

We are collaboratively developing a Vapi learning track for implementation partners, consultancies, and customer developers. The user owns the outline and core ideas. Do not invent or draft the learning-track structure on the user's behalf; help challenge their proposals, surface tradeoffs, and offer ideas when invited.

## Chapter navigation

Add subchapters where they help readers scan or jump through a chapter. Link the main subchapters in the sidebar to headings on the same page. Prefer fewer links and use at most 10 per chapter.

## Writing voice and examples

Write like a teammate walking a reader through their first build. Use plain language, short paragraphs, and concrete details the reader can picture or try. Keep API field names precise and explain what they change in the conversation.

Write as a teammate at Vapi guiding the reader. State offers and instructions directly, as in “You’ll get $5 in starter credits when you sign up.” Name Vapi as the platform when describing what it does, as in “Vapi uses Krisp for smart denoising” or “With ZDR, Vapi retains the call record and limited operational metrics.” Use “we” for shared walkthrough steps, such as “We’ll build on that call in the next chapter.”

Ease into examples with a natural setup that fits the moment. “Imagine the assistant asks for a policy number” can set the scene by itself. When comparing two approaches, carry the same scene forward with a transition like “Now replay that call with a detector that can use context.” Vary the phrasing so each setup serves the story. A brief note is enough when a diagram simplifies timing or an outcome depends on the call.

Assume the reader is new to Vapi and may open a page directly. Introduce a character, configuration, control, or term before you refer to it or ask the reader to use it. Give the shortest setup that explains what it is and why it matters here. Before the first use of an interactive control, show what the reader will see, where the action takes effect, and how to tell it worked.

Teach the first implementation through Jordan’s call at Avenford. When you introduce a capability, show why the call needs it, which options matter, what configuration to start with, and what to check on a test call. Verify API shapes and behavior against Vapi’s guides and API reference. Use links for provider-specific options and deeper reference material.

For foundational concepts, lead with what the component does and how it fits into the system. Keep Jordan’s call as the thread through the build. Use a scene when it makes a decision or a behavior easier to understand.

The full track prepares people to build on Vapi professionally. Expect learners to work through every chapter and encounter all the main capabilities before treating the track as complete. Put **Check your understanding** after the teaching content and before **Further documentation**.

## Planned learning-track content

The project owner will draft the caller identity verification subchapter in Chapter 3 before Squads builds on it. Keep the TODO in place until the owner defines the flow. It should show how a backend can verify a caller using account details or a separate authentication factor, how Vapi receives the result, and how the decision gates access to protected tools and handoffs.

## Vapi information sources

- The `mcp__vapi_for_dev` server provides `ask_vapi_docs` for searching/reading Vapi documentation and `get_api_schema` for looking up public API schemas. It also exposes Vapi development operations such as assistants, calls, tools, phone numbers, and simulations.
- The `mcp__vapi_cx` server provides organization-scoped Vapi CX agent, call, configuration, Composer, and workflow tools. Use `ask_composer` for Composer questions.
- For Composer through Vapi CX, use assistant ID `9f7ac5b4-e280-453c-8f37-ac9f94f62dff` (Avenford Policy Advisor) when needed. Ask general Vapi/product questions, not questions about this assistant. Interpret Composer's answers as general Vapi guidance, not as claims about this assistant or its configuration, and verify technical specifics against official documentation where useful.
- The Vapi docs search/read tool and public documentation are available as general sources; do not treat Composer's assistant-scoped tool as the only way to research the platform.

Official references:

- Vapi documentation: https://docs.vapi.ai/
- Vapi API reference: https://docs.vapi.ai/api-reference
- Vapi server events reference: https://docs.vapi.ai/server-url/events
- Vapi Composer reference: https://docs.vapi.ai/composer

Inspect these official docs and the relevant API routes freely when researching or validating learning-track content.

## Walkthrough implementation decisions

- Keep the private API key, optional public API key, and Vapi region in `sessionStorage` only. Do not persist credentials in `localStorage`, cookies, source files, or a backend. Keep the settings explanation brief: they are stored on the user's device for the browser session and cleared when it ends.
- Before any walkthrough action that needs Vapi credentials, check that the private API key is configured. If it is missing, show a clear warning with a link to API Settings; the user can save settings and return to the action.
- Persist resource IDs in `localStorage`, scoped by Vapi region and organization, and map stable walkthrough resource keys to Vapi IDs. Use those IDs for later GET, PATCH, and related operations.
- If an operation expects an existing resource but has no saved ID (or the saved ID no longer resolves), look for an exact name match. Ask the user to confirm before applying the target configuration to a match. If they decline, create a new resource and replace that walkthrough key's mapping. If there is no match, stop with an actionable error instead of silently creating during an update.
- Keep public desired-state payloads as JSON under `docs/public/resources/`, grouped by resource type and walkthrough step. UI actions should reference these files by stable action key; one action may apply multiple related resources. Do not put credentials or organization-specific IDs in these files.
- Treat each apply as resource reconciliation, not a blind merge. GET the current resource, compare it with the target config within the action's declared `managedPaths`, then set every managed path to its target value and clear stale values only inside those managed paths. Choose ownership broad enough to cover every setting that could conflict with the lesson. Normalize read-only fields and known defaults before comparing; treat arrays as whole values, not index-by-index patches. Leave paths outside the action's ownership untouched.
- Vapi's [assistant update route](https://docs.vapi.ai/api-reference/assistants/update) is `PATCH /assistant/:id` and documents updating specified fields. Its public reference does not define recursive nested-object merge or field-deletion semantics. Keep a verified behavior table for fields that need clearing; do not assume `null`, `{}`, `[]`, or omission means the same thing for every field. Verify in a disposable organization that each clear operation works.
- After PATCH, GET the resource again and compare managed paths to the target. Report any mismatch and do not show success. If a conflicting managed value cannot be cleared with verified PATCH semantics, stop before claiming the walkthrough applied cleanly. Delete-and-recreate is an alternative only for isolated resources where dependent IDs can also be rebuilt.
