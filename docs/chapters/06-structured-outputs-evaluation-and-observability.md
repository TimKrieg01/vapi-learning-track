# Chapter 6: Structured outputs, evaluation, and observability

Jordan hangs up. Did the call reach intake? Did the intake succeed? Now you need to be able to answer those questions from the call record and check that future changes still work. Start with one outcome you can observe, then use it to put together your first set of tests.

## Capture an outcome you can report

A structured output defines the shape of the result Vapi extracts from a completed call. Choose a Boolean for a yes-or-no outcome, a string with an enum for a short list of statuses, or an object when several fields belong together. In Avenford’s case, a useful first signal is whether the assistant actually reached the intake stage.

Create the following definition with the [Create Structured Output API](https://docs.vapi.ai/api-reference/structured-outputs/structured-output-controller-create). The description gives the extraction model evidence to look for.

```json
{
  "name": "claimIntakeStage",
  "description": "Return reached only if the assistant starts collecting accident or property damage details for this claim. Return not_reached if the call clearly ends before intake starts. If there is not enough evidence, return unknown.",
  "schema": {
    "type": "string",
    "enum": ["reached", "not_reached", "unknown"]
  }
}
```

Copy the returned ID into `artifactPlan.structuredOutputIds`. For a squad, follow the [handoff artifact setup](./04-squads.md#evaluate-calls-after-handoffs) so the assistant active at the end can produce the result. Make a call that reaches intake and one that ends early. After processing, open **Structured Outputs** on each call or read `artifact.structuredOutputs[outputId].result` from Get Call. Missing results and `unknown` both deserve a look before you count the call as a failure. Compare the output with what people actually said. [Structured outputs quickstart](https://docs.vapi.ai/assistants/structured-outputs-quickstart) · [Get Call](https://docs.vapi.ai/api-reference/calls/get)

## Test one decision, then test the whole call

Suppose a prompt change makes the assistant start intake before it checks verification. That’s a specific decision you can test without recreating the whole call. Create an Eval with a mock conversation that stops at the decision. Give Jordan a claim request and include the relevant state up to that point. Check that the next turn calls the verification tool instead of the intake tool. Use exact matching for a concrete tool call and arguments, or a judge when the same good spoken answer can be worded several ways. Evals exercise the text and model layer. [Evals quickstart](https://docs.vapi.ai/observability/evals-quickstart)

Then use a Simulation to play a conversation from start to finish. Give the tester a scenario, a caller personality, and a measurable outcome. For example, have Jordan report a fictional accident and give a valid test reference when asked. Check whether verification completes and intake begins. Add a second scenario with failed verification and check that intake stays closed. Use test tools or configured mocks so a practice conversation can’t write to your live claims system. [Simulations quickstart](https://docs.vapi.ai/observability/simulations-quickstart)

Finish with a real test call on the channel you’ll launch. Say the policy number with a pause and cut in once during a reply. This is where you can hear the microphone, phone path, turn-taking, and voice working together.

## Watch what happens after launch

Pick a signal you can act on. Say three claims lookups start timing out in a short period. Open **Logs → Calls**, inspect the tool call and response, and check the matching request in Avenford’s backend. Look at **Latency Summary** when callers report slow replies. It helps you see where the wait occurred before you change a timer or swap a model. [Call logs](https://docs.vapi.ai/observability/logs/call-logs) · [Voice-to-voice latency](https://docs.vapi.ai/assistants/model-intelligence/understanding-latency)

Use Boards to review trends, such as how often calls reach intake, and Monitoring to alert you when selected call data crosses a threshold. Choose the assistant, metric, time window, and notifier that fit the issue. Monitoring needs retained data, so check what’s available under your organization’s data settings. When you confirm a failure, add it to your test set before you publish the fix. [Boards](https://docs.vapi.ai/observability/boards-quickstart) · [Monitoring quickstart](https://docs.vapi.ai/observability/monitoring-quickstart)

## Try the whole flow

For your first use case, take one request from hello to outcome. Pick a caller and a job, configure the assistant, and test it on a browser call. Add one tool and prove that your backend handles both success and failure. Add a squad when you have a clear reason to bring in another assistant. If callers need a phone number, test the real route with a number you control. Finish by checking that you can tell what happened from the call record and rerun the tests before your next release.

## Check your understanding

<ChapterQuiz :chapter="6" />
