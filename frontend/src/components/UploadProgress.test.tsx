import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import UploadProgress from './UploadProgress'

describe('UploadProgress', () => {
  it('shows the reported percentage for a determinate upload', () => {
    render(<UploadProgress label="Uploading photo.png" percentage={42} />)

    const bar = screen.getByRole('progressbar', { name: 'Uploading photo.png' })
    expect(bar).toHaveAttribute('data-slot', 'progress')
    expect(bar).toHaveAttribute('aria-valuenow', '42')
    expect(screen.getByText('42%')).toBeInTheDocument()
  })

  it('omits a number when the browser cannot calculate progress', () => {
    render(<UploadProgress label="Uploading photo.png" percentage={null} />)

    const bar = screen.getByRole('progressbar', { name: 'Uploading photo.png' })
    expect(bar).toHaveAttribute('data-slot', 'progress')
    expect(bar).not.toHaveAttribute('aria-valuenow')
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
    const indicator = document.querySelector('[data-slot="progress-indicator"]')
    expect(indicator).toHaveAttribute('data-indeterminate')
    expect(indicator).toHaveClass('data-indeterminate:animate-pulse')
  })
})
