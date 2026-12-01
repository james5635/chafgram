import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import UploadProgress from './UploadProgress'

describe('UploadProgress', () => {
  it('shows the reported percentage for a determinate upload', () => {
    render(<UploadProgress label="Uploading photo.png" percentage={42} />)

    expect(screen.getByRole('progressbar', { name: 'Uploading photo.png' })).toHaveAttribute('aria-valuenow', '42')
    expect(screen.getByText('42%')).toBeInTheDocument()
  })

  it('omits a number when the browser cannot calculate progress', () => {
    const { container } = render(<UploadProgress label="Uploading photo.png" percentage={null} />)

    expect(screen.getByRole('progressbar', { name: 'Uploading photo.png' })).not.toHaveAttribute('aria-valuenow')
    expect(screen.queryByText(/%/)).not.toBeInTheDocument()
    expect(container.querySelector('[aria-hidden="true"]')).toHaveClass('motion-reduce:animate-none')
  })
})
