import { test, expect } from '@playwright/test'

/**
 * Live Gemini AI Tutor E2E tests (workflows 5 & 6).
 * Verifies real backend mode (mode: "real"), non-simulated replies,
 * distinctness across unrelated questions, and multi-turn context retention.
 * Never logs or exposes API keys.
 */

test.describe('AI Tutor Live Gemini Integration', () => {
  test.setTimeout(120_000)

  test('5 & 6. Backend reports real mode, answers distinct questions, and retains follow-up context', async ({
    page,
    request,
  }) => {
    const consoleErrors = []
    const pageErrors = []
    const failedApiRequests = []

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text())
    })
    page.on('pageerror', (err) => pageErrors.push(err.message))
    page.on('response', (res) => {
      if (res.url().includes('/api/') && res.status() >= 400) {
        failedApiRequests.push(`${res.status()} ${res.url()}`)
      }
    })

    // 1. Confirm live backend reports real Gemini mode (never prints any secret)
    const statusRes = await request.get('/api/tutor/status')
    expect(statusRes.ok(), 'FastAPI /api/tutor/status must be reachable via Vite proxy').toBeTruthy()
    const statusJson = await statusRes.json()
    expect(statusJson.mode).toBe('real')
    expect(statusJson.provider).toBe('gemini')
    expect(statusJson.gemini_configured).toBe(true)

    // 2. Open AI Tutor in the browser and verify Real Gemini AI Mode indicator
    await page.goto('/#tutor')
    await expect(page.getByRole('heading', { name: 'AI Study Tutor', level: 1 })).toBeVisible()
    await expect(page.getByText(/Real Gemini AI Mode/i)).toBeVisible()

    const composer = page.locator('form input[type="text"]')
    const sendBtn = page.getByRole('button', { name: 'Send' })
    const liveBadges = page.getByText(/Live Gemini AI/i)
    const initialLiveCount = await liveBadges.count()

    // 3. Question 1: Machine learning
    const q1 = 'What is machine learning?'
    await composer.fill(q1)
    const resp1Promise = page.waitForResponse(
      (res) => res.url().includes('/api/tutor/chat') && res.request().method() === 'POST',
      { timeout: 55_000 }
    )
    await sendBtn.click()
    const resp1 = await resp1Promise
    expect(resp1.status()).toBe(200)
    const data1 = await resp1.json()
    expect(data1.simulated).toBe(false)
    expect(data1.provider).toBe('gemini')
    expect(data1.reply.length).toBeGreaterThan(40)

    await expect(liveBadges).toHaveCount(initialLiveCount + 1)

    // 4. Question 2: Completely different question (RAM vs ROM)
    const q2 = 'What is the difference between RAM and ROM?'
    await composer.fill(q2)
    const resp2Promise = page.waitForResponse(
      (res) => res.url().includes('/api/tutor/chat') && res.request().method() === 'POST',
      { timeout: 55_000 }
    )
    await sendBtn.click()
    const resp2 = await resp2Promise
    expect(resp2.status()).toBe(200)
    const data2 = await resp2.json()
    expect(data2.simulated).toBe(false)
    expect(data2.provider).toBe('gemini')
    expect(data2.reply.length).toBeGreaterThan(40)
    expect(data2.reply).not.toBe(data1.reply)
    expect(data1.reply.toLowerCase()).toMatch(/data|pattern|learn|model/)
    expect(data2.reply.toLowerCase()).toMatch(/ram|rom|volatile|memory|permanent/)

    await expect(liveBadges).toHaveCount(initialLiveCount + 2)

    // 5. Question 3: Follow-up referring directly to RAM vs ROM
    const q3 = 'Give me one simple everyday analogy for that difference.'
    await composer.fill(q3)
    const resp3Promise = page.waitForResponse(
      (res) => res.url().includes('/api/tutor/chat') && res.request().method() === 'POST',
      { timeout: 55_000 }
    )
    await sendBtn.click()
    const resp3 = await resp3Promise
    expect(resp3.status()).toBe(200)
    const data3 = await resp3.json()
    expect(data3.simulated).toBe(false)
    expect(data3.reply.length).toBeGreaterThan(30)
    expect(data3.reply).not.toBe(data2.reply)
    expect(data3.reply.toLowerCase()).toMatch(/ram|rom|desk|book|temporary|permanent|workspace|analogy/)

    await expect(liveBadges).toHaveCount(initialLiveCount + 3)

    expect(pageErrors, `Page errors: ${pageErrors.join('; ')}`).toEqual([])
    expect(consoleErrors, `Console errors: ${consoleErrors.join('; ')}`).toEqual([])
    expect(failedApiRequests, `Failed API requests: ${failedApiRequests.join('; ')}`).toEqual([])
  })
})
