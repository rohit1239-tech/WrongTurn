import { render, screen, within } from '@testing-library/react'
import { it, expect } from 'vitest'
import App from '@/App'

it('identifies the development workspace and its sample route', () => {
  render(<App />)
  expect(screen.getByText('WrongTurn')).toBeVisible()
  expect(screen.getByText('In development')).toBeVisible()
  const workspace = within(screen.getByRole('main', { name: 'Navigation workspace' }))
  expect(workspace.getByRole('heading', { level: 1 })).toHaveTextContent(
    'Unit test the real world.',
  )
  expect(workspace.getByRole('img', { name: /West gate.*hall.*closed/i })).toBeVisible()
})

it('groups future tools under planned capabilities', () => {
  render(<App />)
  const planned = within(screen.getByRole('region', { name: 'Planned capabilities' }))
  for (const name of [
    'Map Editor',
    'Crowd Simulation',
    'Navigation Validation',
    'Automatic Repair',
    'Chaos Mode',
  ]) {
    expect(planned.getByRole('heading', { name })).toBeVisible()
  }
})
