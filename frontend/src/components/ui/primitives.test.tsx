import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Alert, AlertDescription } from './alert'
import { Badge } from './badge'
import { Checkbox } from './checkbox'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from './dialog'
import { Empty, EmptyTitle } from './empty'
import { Field, FieldGroup, FieldLabel } from './field'
import { Progress } from './progress'
import { Skeleton } from './skeleton'
import { Spinner } from './spinner'
import { Tabs, TabsList, TabsTrigger } from './tabs'
import { ToggleGroup, ToggleGroupItem } from './toggle-group'
import { Input } from './input'
import { Button } from './button'

describe('shadcn primitives in this project', () => {
  it('keeps a 44px minimum touch target on the default button', () => {
    render(<Button>Continue</Button>)
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveClass('min-h-11')
  })

  it('renders a checkbox with its checkbox role', () => {
    render(<Checkbox aria-label="Enable notifications" />)
    expect(screen.getByRole('checkbox', { name: 'Enable notifications' })).toBeInTheDocument()
  })

  it('opens a dialog with an accessible title', () => {
    render(
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent>
          <DialogTitle>Edit profile</DialogTitle>
        </DialogContent>
      </Dialog>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Open' }))
    expect(screen.getByRole('dialog', { name: 'Edit profile' })).toBeInTheDocument()
  })

  it('renders badges, alerts and empty states with their text', () => {
    render(
      <>
        <Badge>Suspended</Badge>
        <Alert><AlertDescription>Could not load</AlertDescription></Alert>
        <Empty><EmptyTitle>No people found.</EmptyTitle></Empty>
      </>,
    )
    expect(screen.getByText('Suspended')).toBeInTheDocument()
    expect(screen.getByText('Could not load')).toBeInTheDocument()
    expect(screen.getByText('No people found.')).toBeInTheDocument()
  })

  it('renders skeleton and spinner placeholders', () => {
    render(
      <>
        <div data-testid="skeleton"><Skeleton className="h-16" /></div>
        <div data-testid="spinner"><Spinner /></div>
      </>,
    )
    expect(screen.getByTestId('skeleton')).toBeInTheDocument()
    expect(screen.getByTestId('spinner')).toBeInTheDocument()
  })

  it('exposes progress and tab semantics', () => {
    render(
      <>
        <Progress value={40} aria-label="Upload" />
        <Tabs defaultValue="a">
          <TabsList>
            <TabsTrigger value="a">Posts</TabsTrigger>
          </TabsList>
        </Tabs>
      </>,
    )
    expect(screen.getByRole('progressbar', { name: 'Upload' })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Posts' })).toBeInTheDocument()
  })

  it('renders toggle group items and labelled fields', () => {
    render(
      <>
        <ToggleGroup aria-label="Visibility">
          <ToggleGroupItem value="public">Public</ToggleGroupItem>
        </ToggleGroup>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="smoke-input">Username</FieldLabel>
            <Input id="smoke-input" />
          </Field>
        </FieldGroup>
      </>,
    )
    expect(screen.getByRole('button', { name: 'Public' })).toBeInTheDocument()
    expect(screen.getByLabelText('Username')).toBeInTheDocument()
  })
})
