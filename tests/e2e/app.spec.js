import { test, expect } from '@playwright/test'

/**
 * Core LearnLoop AI E2E suite (workflows 1–4 and 7–12).
 * Each test runs inside an isolated Playwright browser context (separate localStorage),
 * so existing user browser data and backend SQLite data are never altered.
 */

function attachErrorListeners(page) {
  const consoleErrors = []
  const pageErrors = []
  const failedRequests = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text())
    }
  })
  page.on('pageerror', (err) => {
    pageErrors.push(err.message)
  })
  page.on('response', (res) => {
    if (res.status() >= 400 && !res.url().includes('favicon')) {
      failedRequests.push(`${res.status()} ${res.url()}`)
    }
  })

  return { consoleErrors, pageErrors, failedRequests }
}

test.describe('LearnLoop AI Core Workflows', () => {
  test('1. Dashboard loads successfully with key metrics and no runtime errors', async ({ page }) => {
    const { consoleErrors, pageErrors, failedRequests } = attachErrorListeners(page)

    await page.goto('/')
    await expect(page.getByRole('heading', { name: 'Dashboard', level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Welcome back, Alex/i })).toBeVisible()
    await expect(page.getByText(/I remember that you struggled with array indexing/i)).toBeVisible()
    await expect(page.getByRole('button', { name: /Continue Learning/i })).toBeVisible()
    await expect(page.getByText('Total Study Hours')).toBeVisible()
    await expect(page.getByText('Completed Topics')).toBeVisible()
    await expect(page.getByText('Learning Streak')).toBeVisible()
    await expect(page.getByText('Latest Quiz Score')).toBeVisible()

    // Weekly Learning Activity Recharts SVG renders
    await expect(page.locator('.recharts-responsive-container svg').first()).toBeVisible()

    expect(pageErrors, `Page errors: ${pageErrors.join('; ')}`).toEqual([])
    expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([])
    expect(failedRequests, `Failed requests: ${failedRequests.join('; ')}`).toEqual([])
  })

  test('2. Live date and time display matches Asia/Kolkata (IST) and updates', async ({ page }) => {
    await page.goto('/')
    const clock = page.getByTestId('live-dashboard-clock')
    await expect(clock).toBeVisible()

    const expectedDate = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date())

    const firstReading = (await clock.innerText()).trim()
    expect(firstReading).toContain('IST')
    expect(firstReading).toContain(expectedDate)
    expect(firstReading).not.toContain('May 23, 2024')

    // Confirm the live clock actually ticks forward
    await expect.poll(async () => (await clock.innerText()).trim(), { timeout: 5_000 }).not.toBe(firstReading)
  })

  test('3. All sidebar navigation links work and update URL hash', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page)
    await page.goto('/')

    const navChecks = [
      { label: 'Study Materials', heading: 'Study Materials', hash: '#materials' },
      { label: 'Practice & Assessments', heading: 'Practice & Assessments', hash: '#assessments' },
      { label: 'AI Tutor', heading: 'AI Study Tutor', hash: '#tutor' },
      { label: 'My Learning Memory', heading: 'My Learning Memory', hash: '#memory' },
      { label: 'Weak Topic Analysis', heading: 'Weak Topic Analysis', hash: '#weak-topics' },
      { label: 'Study Recommendations', heading: 'Study Recommendations', hash: '#recommendations' },
      { label: 'Progress Tracking', heading: 'Progress Tracking', hash: '#progress' },
      { label: 'Settings', heading: 'Settings', hash: '#settings' },
      { label: 'Dashboard', heading: 'Dashboard', hash: '#dashboard' },
    ]

    for (const item of navChecks) {
      await page.locator('aside nav').getByRole('button', { name: item.label }).click()
      await expect(page.getByRole('heading', { name: item.heading, level: 1 })).toBeVisible()
      await expect(page).toHaveURL(new RegExp(`${item.hash}$`))
    }

    expect(pageErrors).toEqual([])
    expect(consoleErrors).toEqual([])
  })

  test('4. Study Materials page loads and rejects unsupported file types', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page)
    await page.goto('/#materials')

    await expect(page.getByRole('heading', { name: 'Study Materials', level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: /Upload Your Study Materials/i })).toBeVisible()
    await expect(page.getByText('Python_Arrays_and_Loops_Guide.pdf').first()).toBeVisible()

    // Upload an unsupported file to test client-side validation without touching backend
    const fileInput = page.locator('input[type="file"]')
    await fileInput.setInputFiles({
      name: 'invalid_notes.exe',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from('not a valid document'),
    })

    await expect(page.getByText(/Unsupported file type "\.exe"/i)).toBeVisible()
    expect(pageErrors).toEqual([])
    expect(consoleErrors).toEqual([])
  })

  test('7. Assessments page loads, runs quiz, evaluates submission, and updates memory', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page)
    await page.goto('/#assessments')

    await expect(page.getByRole('heading', { name: 'Practice & Assessments', level: 1 })).toBeVisible()
    await expect(page.getByText('Arrays — Indexing & Bounds Assessment')).toBeVisible()

    await page.getByRole('button', { name: /Start Assessment/i }).first().click()
    await expect(page.getByText('Question 1 of 4')).toBeVisible()

    // Answer Q1 (MCQ)
    await page.getByRole('button', { name: /B\s*92/i }).click()
    await page.getByRole('button', { name: 'Next', exact: true }).click()

    // Answer Q2 (True/False)
    await expect(page.getByText('Question 2 of 4')).toBeVisible()
    await page.getByRole('button', { name: /B\s*False/i }).click()
    await page.getByRole('button', { name: 'Next', exact: true }).click()

    // Answer Q3 (Short Answer)
    await expect(page.getByText('Question 3 of 4')).toBeVisible()
    await page.locator('textarea').fill(
      'Negative indexing lets arr[-1] safely access the last element from the end of a list without an IndexError.'
    )
    await page.getByRole('button', { name: 'Next', exact: true }).click()

    // Answer Q4 (Descriptive)
    await expect(page.getByText('Question 4 of 4')).toBeVisible()
    await page.locator('textarea').fill(
      'Off-by-one errors happen when a loop boundary stops one index early or goes past len(arr) - 1. Prevent them by using range(len(arr)) or enumerate().'
    )

    await page.getByRole('button', { name: /Submit Assessment/i }).click()

    // Memory Diff modal appears after evaluation
    await expect(page.getByText('Long-Term Memory Updated')).toBeVisible()
    await page.getByRole('button', { name: /Continue Learning/i }).click()

    // Evaluation Report tab renders score & explanations
    await expect(page.getByText('Question-by-Question Evaluation')).toBeVisible()
    await expect(page.getByText(/marks/i).first()).toBeVisible()

    expect(pageErrors).toEqual([])
    expect(consoleErrors).toEqual([])
  })

  test('8. Memory page displays 5-stage workflow, retrieval inspector, and learning sections', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page)
    await page.goto('/#memory')

    await expect(page.getByRole('heading', { name: 'My Learning Memory', level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'How LearnLoop AI Remembers & Adapts' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Memory Retrieval Inspector' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Automatic Memory Update Log' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'B. Weak Topic Memory' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'A. Previous Learning History' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'C. Learning Preferences' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Uploaded Material Topics' })).toBeVisible()

    expect(pageErrors).toEqual([])
    expect(consoleErrors).toEqual([])
  })

  test('9. Weak Topic Analysis page displays topic accuracy and charts', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page)
    await page.goto('/#weak-topics')

    await expect(page.getByRole('heading', { name: 'Weak Topic Analysis', level: 1 })).toBeVisible()
    await expect(page.getByText('Topic-Wise Accuracy Breakdown')).toBeVisible()
    await expect(page.getByText('Competency Radar')).toBeVisible()
    await expect(page.getByText('Arrays').first()).toBeVisible()
    await expect(page.locator('.recharts-responsive-container svg')).toHaveCount(2)

    expect(pageErrors).toEqual([])
    expect(consoleErrors).toEqual([])
  })

  test('10. Progress Tracking page renders charts and switches Weekly/Monthly views', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page)
    await page.goto('/#progress')

    await expect(page.getByRole('heading', { name: 'Progress Tracking', level: 1 })).toBeVisible()
    await expect(page.getByText('Study Time Analytics (Weekly)')).toBeVisible()
    await expect(page.getByText('Quiz Score History (Recent Quizzes)')).toBeVisible()
    await expect(page.locator('.recharts-responsive-container svg')).toHaveCount(2)

    await page.getByRole('button', { name: /monthly view/i }).click()
    await expect(page.getByText('Study Time Analytics (Monthly)')).toBeVisible()
    await expect(page.getByText('Quiz Score History (Monthly Trend)')).toBeVisible()

    expect(pageErrors).toEqual([])
    expect(consoleErrors).toEqual([])
  })

  test('11. Study Recommendations page loads dynamic recommendations and daily planner', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page)
    await page.goto('/#recommendations')

    await expect(page.getByRole('heading', { name: 'Study Recommendations', level: 1 })).toBeVisible()
    await expect(page.getByText('Personalised Recommendations')).toBeVisible()
    await expect(page.getByText('Visual Daily Study Planner')).toBeVisible()
    await expect(page.getByRole('button', { name: /Add Study Block/i })).toBeVisible()

    expect(pageErrors).toEqual([])
    expect(consoleErrors).toEqual([])
  })

  test('12. Settings page loads profile, preferences, and memory controls', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachErrorListeners(page)
    await page.goto('/#settings')

    await expect(page.getByRole('heading', { name: 'Settings', level: 1 })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Student Profile' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Learning Preferences' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Long-Term Memory Settings' })).toBeVisible()
    await expect(page.getByRole('button', { name: /Export Memory JSON/i })).toBeVisible()
    await expect(page.getByRole('button', { name: /Reset Demo Data/i })).toBeVisible()

    expect(pageErrors).toEqual([])
    expect(consoleErrors).toEqual([])
  })
})
