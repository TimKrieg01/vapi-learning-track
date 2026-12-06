# Vapi Learning Track

## Project overview

We are collaboratively developing a Vapi learning track for implementation partners, consultancies, and customer developers. The user owns the outline and core ideas. Do not invent or draft the learning-track structure on the user's behalf; help challenge their proposals, surface tradeoffs, and offer ideas when invited.

## Chapter navigation

Add subchapters where they help readers scan or jump through a chapter. Link the main subchapters in the sidebar to headings on the same page. Prefer fewer links and use at most 10 per chapter.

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
