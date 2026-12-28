import { fireEvent } from '@testing-library/react'

/** Presses a stepped lesson's Next button until every step is shown; does nothing on other lessons. */
export function showAllSteps(container: HTMLElement) {
  let next: HTMLElement | null
  while ((next = container.querySelector<HTMLElement>('.step-next button'))) fireEvent.click(next)
}
