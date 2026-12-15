<script setup lang="ts">
const props = withDefaults(defineProps<{
  id: string
  modelValue: number
  min?: number
  max?: number
  step?: number
  label: string
}>(), { min: 1, max: 99, step: 1 })

const emit = defineEmits<{ 'update:modelValue': [value: number] }>()

function set(value: number) {
  if (!Number.isFinite(value)) return
  const snapped = Math.round(value / props.step) * props.step
  emit('update:modelValue', Math.min(props.max, Math.max(props.min, snapped)))
}

function onChange(event: Event) {
  const input = event.target as HTMLInputElement
  const value = parseFloat(input.value)
  if (Number.isNaN(value)) {
    input.value = String(props.modelValue)
  } else {
    set(value)
  }
}
</script>

<template>
  <div class="stepper">
    <button
      type="button"
      class="step-btn"
      :disabled="modelValue <= min"
      :aria-label="`Fewer ${label}`"
      @click="set(modelValue - step)"
    >−</button>
    <input
      :id="id"
      type="number"
      inputmode="decimal"
      :value="modelValue"
      :min="min"
      :max="max"
      :step="step"
      @change="onChange"
    />
    <button
      type="button"
      class="step-btn"
      :disabled="modelValue >= max"
      :aria-label="`More ${label}`"
      @click="set(modelValue + step)"
    >+</button>
  </div>
</template>

<style scoped>
.stepper {
  display: grid;
  grid-template-columns: 3rem 1fr 3rem;
  height: 3.25rem;
  background: var(--bg);
  border: 1px solid var(--line);
  border-radius: var(--r-md);
  overflow: hidden;
}

.stepper:focus-within {
  border-color: var(--accent);
}

.step-btn {
  font: inherit;
  font-size: 1.35rem;
  line-height: 1;
  color: var(--text-dim);
  background: transparent;
  border: none;
  cursor: pointer;
}

.step-btn:hover:not(:disabled) {
  color: var(--text);
  background: var(--raised);
}

.step-btn:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

.step-btn:focus-visible {
  outline-offset: -2px;
}

input {
  min-width: 0;
  font: inherit;
  font-size: 1.5rem;
  font-weight: 800;
  font-stretch: 75%;
  font-variant-numeric: tabular-nums;
  text-align: center;
  color: var(--text);
  background: transparent;
  border: none;
  border-inline: 1px solid var(--line);
  -moz-appearance: textfield;
  appearance: textfield;
}

input::-webkit-outer-spin-button,
input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

input:focus {
  outline: none;
}
</style>
