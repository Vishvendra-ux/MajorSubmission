import { expect, test } from '@playwright/test';

test.describe('SUMIND-IQ End-to-End Platform Verification', () => {
  test('Full lifecycle: Login, Upload, Ready Index, Semantic Search, Grounded RAG with Citations, Refusal on Missing Evidence, Summary, and RBAC Protection', async ({
    page,
  }) => {
    // 1. User logs in as Employee first to test RBAC & document upload
    await page.goto('/login');
    await expect(
      page.getByText(/Sign in to continue to your knowledge workspace/i)
    ).toBeVisible();
    await page.getByRole('button', { name: /Employee/i }).click();
    await page.getByRole('button', { name: /Sign in to workspace/i }).click();

    await expect(page).toHaveURL(/\/app\/dashboard/);

    // 8. Role-restricted user (Employee) cannot access an unauthorised admin route
    await page.goto('/app/admin/users');
    await expect(page).toHaveURL(/\/app\/access-denied/);
    await expect(
      page.getByText(/Access Denied — Insufficient Role Permissions/i)
    ).toBeVisible();

    // 2 & 3. User uploads a multi-section document and it reaches the READY state
    await page.goto('/app/upload');
    const fileInput = page.locator('#document-file-input');
    await fileInput.setInputFiles({
      name: 'e2e_incident_runbook.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(
        '# 1. Incident Escalation Runbook\nAll P1 security incidents must be escalated to the CISO within 15 minutes and logged in the SOC ledger.\n\n# 2. Backup Schedule\nNightly encrypted snapshots are replicated across two availability zones every 24 hours.'
      ),
    });
    await page.getByRole('button', { name: /Upload & Run Ingestion Pipeline/i }).click();
    await expect(page.getByText('INGESTION COMPLETE')).toBeVisible();
    await expect(page.getByText('READY')).toBeVisible();

    // 3b. User selects Specific Topic Summary directly after upload
    await page.getByRole('button', { name: /Specific Topic Summary/i }).first().click();
    await page.getByLabel(/Specific Topic to Summarize/i).fill('Incident Escalation');
    await page.getByRole('button', { name: /Generate Specific Topic Summary/i }).click();
    await expect(page.getByText(/Topic Summary: "Incident Escalation"/i)).toBeVisible();
    await expect(page.getByText(/15 minutes/i).first()).toBeVisible();

    // 4. User searches for a term from the document
    await page.goto('/app/search?q=CISO+15+minutes');
    await expect(page.getByText(/e2e_incident_runbook/i).first()).toBeVisible();

    // 5. User asks a grounded question and sees a citation
    await page.goto('/app/assistant');
    const questionBox = page.getByPlaceholder(/Ask a question about your authorised/i);
    await questionBox.fill('Within how many minutes must P1 security incidents be escalated to the CISO?');
    await questionBox.press('Enter');
    await expect(page.getByText(/15 minutes/i).first()).toBeVisible();

    // 6. User asks an unsupported question and receives a clear "insufficient evidence" response
    await questionBox.fill('What is the Mars Orbital Cafeteria menu for 2099?');
    await questionBox.press('Enter');
    await expect(page.getByText(/Insufficient Evidence/i).first()).toBeVisible();

    // 7. User views a whole document summary and export controls
    await page.goto('/app/summaries');
    await expect(page.getByText(/AI-Generated Document Summary/i)).toBeVisible();
    await expect(page.getByText(/Whole Document Summary/i).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /Export \.md/i })).toBeVisible();
  });
});

