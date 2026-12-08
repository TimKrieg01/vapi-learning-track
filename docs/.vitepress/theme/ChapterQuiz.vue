<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { chapterQuestions } from './chapter-questions'

const props = defineProps<{ chapter: keyof typeof chapterQuestions }>()
const questions = computed(() => chapterQuestions[props.chapter])
const index = ref(0)
const selected = ref<number | null>(null)
const submitted = ref(false)
const question = computed(() => questions.value[index.value])
const feedback = ref<HTMLElement | null>(null)
const questionStart = ref<HTMLElement | null>(null)
const completion = ref<HTMLElement | null>(null)

async function submitAnswer() {
  if (selected.value === null || submitted.value) return
  submitted.value = true
  await nextTick()
  feedback.value?.focus()
}

async function nextQuestion() {
  index.value += 1
  selected.value = null
  submitted.value = false
  await nextTick()
  if (question.value) questionStart.value?.focus()
  else completion.value?.focus()
}
</script>

<template>
  <div class="chapter-quiz">
    <form v-if="question" @submit.prevent="submitAnswer">
      <p class="progress">Question {{ index + 1 }} of {{ questions.length }}</p>
      <fieldset :key="index" :disabled="submitted">
        <legend ref="questionStart" tabindex="-1">{{ question.prompt }}</legend>
        <label v-for="(choice, choiceIndex) in question.choices" :key="choice">
          <input v-model="selected" type="radio" name="answer" :value="choiceIndex" />
          <span>{{ choice }}</span>
        </label>
      </fieldset>
      <button v-if="!submitted" type="submit" :disabled="selected === null">Submit answer</button>
      <template v-else>
        <p ref="feedback" class="feedback" tabindex="-1">
          <strong :class="selected === question.answer ? 'correct' : 'incorrect'">
            {{ selected === question.answer ? 'Correct.' : 'Incorrect.' }}
          </strong>
          {{ question.explanation }}
        </p>
        <button type="button" @click="nextQuestion">
          {{ index + 1 < questions.length ? 'Next question' : 'Finish' }}
        </button>
      </template>
    </form>
    <p v-else ref="completion" tabindex="-1">Chapter check complete.</p>
  </div>
</template>

<style scoped>
.chapter-quiz {
  max-width: 42rem;
  padding: 1.25rem;
  border: 1px solid var(--vp-c-divider);
  border-radius: 12px;
  background: var(--vp-c-bg-soft);
  overflow-wrap: anywhere;
}

.chapter-quiz .progress {
  margin: 0 0 0.5rem;
  color: var(--vp-c-text-2);
  font-size: 0.875rem;
}

fieldset {
  min-width: 0;
  padding: 0;
}

legend {
  max-inline-size: 100%;
  margin-bottom: 0.75rem;
  font-weight: 600;
}

label {
  display: flex;
  align-items: baseline;
  gap: 0.625rem;
  padding: 0.5rem 0;
  cursor: pointer;
}

fieldset:disabled label {
  cursor: default;
}

input {
  appearance: auto;
  flex: none;
  accent-color: var(--vp-c-brand-1);
}

button {
  margin-top: 0.75rem;
  padding: 0.375rem 1rem;
  border: 1px solid var(--vp-c-brand-1);
  border-radius: 6px;
  color: var(--vp-button-brand-text);
  background: var(--vp-button-brand-bg);
  font-weight: 600;
}

button:hover:enabled {
  background: var(--vp-button-brand-hover-bg);
}

button:disabled {
  border-color: var(--vp-c-border);
  color: var(--vp-c-text-2);
  background: transparent;
  cursor: default;
}

.chapter-quiz .feedback {
  margin: 0.75rem 0 0;
}

.feedback .correct {
  color: var(--vp-c-green-1);
}

.feedback .incorrect {
  color: var(--vp-c-red-1);
}

.chapter-quiz > p {
  margin: 0;
}
</style>
