import { afterEach, expect, test, vi } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { ReadingForm } from './ReadingForm'
import { api } from './api'

vi.mock('./api', () => ({ api: vi.fn() }))

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

const reading = { date: '2024-02-29', slot: 'lunch' }

test('missing and fractional values are caught before sending any request', async () => {
  const user = userEvent.setup()
  render(<ReadingForm reading={reading} />)
  const save = screen.getByText('Save reading')
  await user.click(save)
  expect(screen.getByRole('alert').textContent).toBe('Please enter a glucose value.')
  await user.type(screen.getByRole('textbox'), '102.5')
  await user.click(save)
  expect(screen.getByRole('alert').textContent).toMatch(/whole number between 40 and 600/)
  expect(api).not.toHaveBeenCalled()
})

test('a duplicate slot error keeps the entered value so the user can correct the slot', async () => {
  const user = userEvent.setup()
  const saved = vi.fn()
  api.mockRejectedValueOnce(new Error('This slot is already taken.'))
  render(<ReadingForm reading={reading} onSaved={saved} />)
  await user.type(screen.getByRole('textbox'), '122')
  await user.click(screen.getByText('Save reading'))
  expect(screen.getByRole('alert').textContent).toMatch(/already taken/)
  expect(screen.getByRole('textbox').value).toBe('122')
  expect(saved).not.toHaveBeenCalled()
})

test('editing keeps the date and sends the updated slot and value to the same id', async () => {
  const user = userEvent.setup()
  const saved = vi.fn()
  const update = { date: reading.date, slot: 'dinner', value: '104' }
  api.mockResolvedValueOnce({ ...update, id: 7, value: 104 })
  render(<ReadingForm reading={{ ...reading, id: 7, value: 114 }} onSaved={saved} />)
  await user.click(screen.getByText('After dinner'))
  await user.clear(screen.getByRole('textbox'))
  await user.type(screen.getByRole('textbox'), '104')
  await user.click(screen.getByText('Save changes'))
  expect(api).toHaveBeenCalledWith('/readings/7', 'PUT', update)
  expect(saved).toHaveBeenCalledWith({ ...update, id: 7, value: 104 })
})
