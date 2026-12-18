export const slots = {
  fasting: 'Morning (fasting)',
  breakfast: 'After breakfast',
  lunch: 'After lunch',
  dinner: 'After dinner'
}

export function today() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date())
}

export function dateError(date) {
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || date < '0001-01-01') {
    return 'Please select a valid date.'
  }
  const parsed = new Date(date)
  if (isNaN(parsed) || parsed.toISOString().slice(0, 10) !== date) return 'Please select a valid date.'
  if (date > today()) return 'Date cannot be in the future.'
}

export function readingError({ date, slot, value }) {
  const error = dateError(date)
  if (error) return error
  if (typeof slot !== 'string' || !Object.hasOwn(slots, slot)) return 'Please select a time slot.'
  if (value == null || (typeof value === 'string' && !value.trim())) return 'Please enter a glucose value.'
  if (typeof value === 'string' && /^\d+$/.test(value.trim())) value = Number(value)
  if (!Number.isInteger(value) || value < 40 || value > 600) {
    return 'Value must be a whole number between 40 and 600 mg/dl.'
  }
}
