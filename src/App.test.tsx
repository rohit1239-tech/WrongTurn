import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { loadProject, useEditor } from './editor/store'
import { example } from './editor/examples'
import { storageKey, decode } from './editor/files'
import App from '@/App'

vi.mock('./editor/Canvas', () => ({ default: () => null }))
beforeEach(() => {
  localStorage.clear()
  loadProject(example('campus'))
})

it('presents actual metrics and validation for the loaded campus', async () => {
  const user = userEvent.setup()
  render(<App />)
  const workspace = within(screen.getByRole('main', { name: 'Navigation workspace' }))
  expect(workspace.getByLabelText('Project name')).toHaveValue('University Campus')
  expect(workspace.getByText('Arrived')).toBeVisible()
  expect(workspace.getByText('84')).toBeVisible()
  expect(workspace.getByText('104')).toBeVisible()
  await user.click(workspace.getByRole('button', { name: 'Validate map' }))
  expect(screen.getByText('No navigation issues')).toBeVisible()
})
it('edits a physical corridor, rejects a negative length and diagnoses a signed closure', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.selectOptions(screen.getByLabelText('Find element'), 'egate')
  const length = screen.getByLabelText('Distance (m)')
  await user.clear(length)
  await user.type(length, '-5{Enter}')
  expect(length).toHaveValue('12')
  expect(screen.getByRole('alert')).toHaveTextContent('above zero')
  await user.clear(length)
  await user.type(length, '20{Enter}')
  expect(screen.getByText('112')).toBeVisible()
  await user.click(screen.getByRole('switch', { name: 'Blocked' }))
  expect(screen.getByText('Blocked corridor')).toBeVisible()
  expect(screen.getAllByLabelText('Unavailable')).toHaveLength(3)
  await user.click(screen.getByLabelText('Undo'))
  expect(screen.getByText('Arrived')).toBeVisible()
})
it('can inspect, change and remove a sign through labelled controls', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.selectOptions(screen.getByLabelText('Demo map'), 'loop')
  await user.click(screen.getByRole('button', { name: 'Validate map' }))
  await user.click(screen.getAllByRole('button', { name: /Loop detected/ })[0]!)
  expect(screen.getByLabelText('Node name')).toHaveValue('Canteen')
  await user.selectOptions(screen.getByLabelText('Outgoing corridor'), 'walk')
  expect(screen.getByText('Arrived')).toBeVisible()
  await user.click(screen.getByText('Remove sign'))
  expect(screen.getByText('Missing sign')).toBeVisible()
})
it('debounces local saving and ignores delete while renaming', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.selectOptions(screen.getByLabelText('Find element'), 'nlibrary')
  const field = screen.getByLabelText('Node name')
  await user.clear(field)
  await user.type(field, 'Stacks{Delete}{Enter}')
  expect(useEditor.getState().project.map.nodes).toHaveLength(9)
  await waitFor(() => expect(screen.getByText('Saved locally')).toBeVisible())
  expect(
    decode(localStorage.getItem(storageKey)!).map.nodes.find((n) => n.id === 'library')?.label,
  ).toBe('Stacks')
})
