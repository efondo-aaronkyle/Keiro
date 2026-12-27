import { expect, test } from '@playwright/test'

test.describe('Offline-First Sync & DTR PDF Export', () => {
  test('logs shift, standup, and bug note offline, then syncs on reconnect and exports PDF', async ({
    page,
    context,
  }) => {
    test.setTimeout(120_000)
    const uniqueEmail = `e2e-offline-${Date.now()}@keiro.local`

    // 1. Register fresh user online
    await page.goto('/login')
    await page.getByRole('button', { name: 'Register' }).click()
    await page.getByLabel('Full Name').fill('Offline Tester')
    await page.getByLabel('Email').fill(uniqueEmail)
    await page.getByLabel('Password', { exact: true }).fill('StrongPass123!')
    await page.getByLabel('Confirm Password').fill('StrongPass123!')
    await page.getByRole('button', { name: 'Create Account' }).click()

    await expect(page.getByRole('heading', { name: /Welcome back, Offline Tester/i })).toBeVisible()
    const syncedPill = page.getByRole('button', { name: /^Synced$/ })
    await expect(syncedPill).toBeVisible()

    // Inspect Sync Status popover while online
    await syncedPill.click()
    await expect(page.getByText('Everything is up to date')).toBeVisible()
    await syncedPill.click()
    await expect(page.getByText('Everything is up to date')).toHaveCount(0)

    // 2. Simulate Airplane Mode / Offline commute
    await context.setOffline(true)

    // Test Live Shift Break Tracker on Overview while offline (Clock In -> Take Break -> Resume -> Clock Out)
    await page.getByRole('button', { name: 'Clock In', exact: true }).click()
    await expect(page.getByText('Shift in Progress')).toBeVisible()
    await page.getByRole('button', { name: 'Take Break', exact: true }).click()
    await expect(page.getByText('On Break').first()).toBeVisible()
    await page.getByRole('button', { name: 'Resume Work', exact: true }).click()
    await expect(page.getByText('Shift in Progress')).toBeVisible()
    await page.getByRole('button', { name: 'Clock Out', exact: true }).click()
    await page.getByLabel('What did you work on?').fill('Quick live shift with break')
    await page.getByRole('button', { name: /Clock Out & Save/i }).click()
    await expect(page.getByText('Shift in Progress')).toHaveCount(0)

    // Log a manual 8h shift while offline
    await page.getByRole('link', { name: 'Daily Time Record', exact: true }).click()
    await page.getByRole('button', { name: /Log Past Shift/i }).click()
    await page.getByPlaceholder('Brief note of what you worked on...').fill('Shipped offline sync E2E')
    await page.getByRole('button', { name: 'Save Shift' }).click()
    await expect(page.getByText('Shipped offline sync E2E')).toBeVisible()
    await expect(page.getByText('08h 00m').first()).toBeVisible()

    // Create & progress tasks offline on the Intern Task Board
    await page.getByRole('link', { name: 'Tasks', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible()
    await page.getByRole('button', { name: /New Task/i }).click()
    await page.getByLabel('Task Title').fill('Fix Sanctum token bug')
    await page.getByRole('button', { name: 'Save Task' }).click()
    await expect(page.getByText('Fix Sanctum token bug')).toBeVisible()

    // Move task through To Do -> In Progress -> Done
    await page.getByRole('button', { name: 'Start', exact: true }).click()
    await page.getByRole('button', { name: 'Done', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Reopen', exact: true })).toBeVisible()

    // Add an In Progress task directly via the column quick-add button
    await page.getByRole('button', { name: 'Add task to In Progress', exact: true }).click()
    await page.getByLabel('Task Title').fill('Verify Playwright offline sync')
    await page.getByRole('button', { name: 'Save Task' }).click()
    await expect(page.getByText('Verify Playwright offline sync')).toBeVisible()

    // Log a daily standup while offline using Fill from Tasks
    await page.getByRole('link', { name: 'Standups', exact: true }).click()
    await page.getByRole('button', { name: /New Standup/i }).first().click()
    await page.getByRole('button', { name: /Fill from Tasks/i }).click()
    await expect(page.getByLabel('Yesterday')).toHaveValue(/- Fix Sanctum token bug/)
    await expect(page.getByLabel('Today')).toHaveValue(/- Verify Playwright offline sync/)
    await page.getByRole('button', { name: 'Save Standup' }).click()
    await expect(page.getByText('Verify Playwright offline sync')).toBeVisible()

    // Verify 1-click Standup Share Formatter popover (Slack / Discord / Teams / Plain)
    const copyChatBtn = page.getByRole('button', { name: /Copy for Chat/i }).first()
    await copyChatBtn.click()
    const sharePopover = page.getByRole('dialog', { name: /Copy for Chat/i })
    await expect(sharePopover).toBeVisible()
    await sharePopover.getByRole('tab', { name: 'Discord' }).click()
    await expect(sharePopover.getByText(/\*\*Yesterday\*\*/)).toBeVisible()
    await sharePopover.getByRole('tab', { name: 'Slack' }).click()
    await expect(sharePopover.getByText(/\*Yesterday\*/)).toBeVisible()
    await copyChatBtn.click()

    // Log a Note while offline
    await page.getByRole('link', { name: 'Notes', exact: true }).click()
    await page.getByPlaceholder(/Note title/i).fill('Docker PHPUnit Isolation Fix')
    await page
      .getByPlaceholder(/Write in Markdown/i)
      .fill('## Fix\n```php\n// Remove DB_CONNECTION override in docker-compose.yml\n```')
    await page.getByRole('button', { name: 'Save Note' }).click()
    await expect(page.getByRole('button', { name: /Docker PHPUnit Isolation Fix/i })).toBeVisible()

    // Verify Offline queued badge opens the Sync Queue Inspector popover with live breakdown
    const offlinePill = page.getByRole('button', { name: /Offline · \d+ queued/i })
    await expect(offlinePill).toBeVisible()
    await offlinePill.click()
    const pendingBox = page.getByLabel('Pending offline changes')
    await expect(pendingBox).toBeVisible()
    await expect(pendingBox.getByText('Shifts')).toBeVisible()
    await expect(pendingBox.getByText('Tasks')).toBeVisible()
    await expect(pendingBox.getByText('Standups')).toBeVisible()
    await expect(pendingBox.getByText('Notes')).toBeVisible()
    await page.keyboard.press('Escape')

    // 3. Reconnect online and wait for automatic sync flush
    await context.setOffline(false)
    await expect(page.getByRole('button', { name: /^Synced$/ })).toBeVisible({ timeout: 20_000 })

    // 4. Reload page and verify synced persistence across Overview (incl. Activity Heatmap) and Tasks
    await page.reload()
    await page.getByRole('link', { name: 'Overview', exact: true }).click()
    await expect(page.getByText('08h 00m').first()).toBeVisible()
    await expect(page.getByRole('heading', { name: /Attendance & Activity/i })).toBeVisible()
    const dayDetails = page.getByLabel('Selected day details')
    await expect(dayDetails).toBeVisible()
    await expect(dayDetails.getByText('Shipped offline sync E2E')).toBeVisible()
    await expect(dayDetails.getByText('Fix Sanctum token bug')).toBeVisible()
    await expect(dayDetails.getByText('Logged', { exact: true })).toBeVisible()
    await page.getByRole('tab', { name: '3M' }).click()
    await expect(dayDetails).toBeVisible()

    // Mark a Holiday / Day Off from Overview Heatmap and verify it syncs into Settings
    await dayDetails.getByRole('button', { name: 'Mark Day Off' }).click()
    await page.getByLabel('Note (optional)').fill('Thesis Defense')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(dayDetails.getByText(/Thesis Defense/)).toBeVisible()
    await expect(page.getByRole('button', { name: /^Synced$/ })).toBeVisible({ timeout: 20_000 })

    await page.getByRole('link', { name: 'Tasks', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible()
    await expect(page.getByText('Fix Sanctum token bug', { exact: true })).toBeVisible()
    await expect(page.getByText('Verify Playwright offline sync', { exact: true })).toBeVisible()

    // 5. Verify DTR PDF Export downloads a valid PDF file
    await page.getByRole('link', { name: 'Daily Time Record', exact: true }).click()
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Export PDF/i }).click(),
    ])
    expect(download.suggestedFilename()).toMatch(/^keiro-dtr-.*\.pdf$/)

    // 6. Verify Weekly Accomplishment Report auto-compiles and downloads a valid PDF file
    await page.getByRole('link', { name: 'Weekly Report', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Weekly Report' })).toBeVisible()
    await expect(page.getByText('08h 00m').first()).toBeVisible()
    const [weeklyDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Download PDF/i }).click(),
    ])
    expect(weeklyDownload.suggestedFilename()).toMatch(/^keiro-weekly-report-.*\.pdf$/)

    // 7. Verify Internship Summary & Resume Builder auto-compiles and downloads Final Summary PDF
    await page.getByRole('link', { name: 'Internship Summary', exact: true }).click()
    await expect(page.getByRole('heading', { name: 'Internship Summary' })).toBeVisible()
    await expect(page.getByText('08h 00m').first()).toBeVisible()
    await expect(page.getByText('Fix Sanctum token bug').first()).toBeVisible()
    await page.getByRole('button', { name: /Copy Resume Bullets/i }).click()
    const [summaryDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Download Final PDF/i }).click(),
    ])
    expect(summaryDownload.suggestedFilename()).toMatch(/^keiro-internship-summary-.*\.pdf$/)

    // 8. Verify One-Click JSON Backup Export & Duplicate-Safe Restore inside Settings
    await page.getByRole('link', { name: 'Settings', exact: true }).click()
    await expect(page.getByRole('heading', { name: /Holidays & Excused Days/i })).toBeVisible()
    await expect(page.getByLabel('Marked holidays and excused days').getByText('Thesis Defense')).toBeVisible()
    await expect(page.getByRole('heading', { name: /Backup & Restore/i })).toBeVisible()
    const [backupDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: /Download Backup/i }).click(),
    ])
    expect(backupDownload.suggestedFilename()).toMatch(/^keiro-backup-.*\.json$/)

    // Restore a synthetic backup containing 1 brand-new task and verify preview + merge
    await page.getByRole('button', { name: /Restore from Backup/i }).click()
    const syntheticBackup = {
      app: 'keiro',
      schema_version: 1,
      exported_at: new Date().toISOString(),
      account_hint: { name: 'Offline Tester', email: uniqueEmail },
      data: {
        profile: null,
        time_logs: [],
        tasks: [
          {
            id: crypto.randomUUID(),
            title: 'Restored backup task',
            description: 'Imported via Settings JSON restore',
            status: 'todo',
            priority: 'high',
            due_date: null,
            completed_at: null,
            client_updated_at: new Date().toISOString(),
            deleted_at: null,
          },
        ],
        standup_entries: [],
        dev_notes: [],
      },
    }
    await page.getByLabel('Choose Keiro backup JSON file').setInputFiles({
      name: 'keiro-test-restore.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(syntheticBackup), 'utf-8'),
    })
    const restorePreview = page.getByLabel('Backup restore preview')
    await expect(restorePreview).toBeVisible()
    await expect(restorePreview.getByText('+1 new')).toBeVisible()
    await page.getByRole('button', { name: 'Restore 1 Record', exact: true }).click()
    await expect(page.getByRole('button', { name: /^Synced$/ })).toBeVisible({ timeout: 20_000 })

    await page.getByRole('link', { name: 'Tasks', exact: true }).click()
    await expect(page.getByText('Restored backup task', { exact: true })).toBeVisible()
  })
})
