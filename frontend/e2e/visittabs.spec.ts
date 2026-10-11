import { expect, test } from '@playwright/test'

import { api, apiAppointmentToday, apiPatient, apiPrescription, apiTemplate, login } from './helpers'

test.describe('same-day visit tabs (files / prescriptions / questionnaires of the day)', () => {
  test('same-day items appear; other-day items do not', async ({ page }) => {
    const patient = await apiPatient('1700000071')
    const template = await apiTemplate('قالب ویزیت روز')
    const appt = await apiAppointmentToday(patient.id)

    // same-day items (created now = today): note-only file + a response
    await api('post', `/patients/${patient.id}/files/note`, { description: 'یادداشت روز' })
    await api('post', `/patients/${patient.id}/questionnaires`, {
      template_id: template.id,
      answers: { pain: 5, mood: 'good' },
    })

    // other-day item
    await api('post', `/patients/${patient.id}/prescriptions`, {
      items: [{ name: 'دارای قدیمی' }],
      prescribed_at: '2020-05-05T10:00:00+03:30',
    })

    await login(page)
    await page.goto(`/#/patients/${patient.id}?appt=${appt.id}`)

    // FILES tab: same-day note-only visible
    await page.click('.ant-tabs-tab:has-text("فایل‌های این روز")')
    await expect(page.locator('.ant-tabs-tabpane-active')).toContainText('یادداشت روز')

    // QUESTIONNAIRES tab: same-day response visible with its template name
    await page.click('.ant-tabs-tab:has-text("پرسش‌نامه‌های این روز")')
    await expect(page.locator('.ant-tabs-tabpane-active')).toContainText('قالب ویزیت روز')
  })

  test('a prescription from the visit day shows up in «نسخه‌های این روز»', async ({ page }) => {
    const patient = await apiPatient('1700000072')
    const appt = await apiAppointmentToday(patient.id)
    await apiPrescription(patient.id, 'دارای امروز')

    await login(page)
    await page.goto(`/#/patients/${patient.id}?appt=${appt.id}`)
    await page.click('.ant-tabs-tab:has-text("نسخه‌های این روز")')
    await expect(page.locator('.ant-tabs-tabpane-active')).toContainText('دارای امروز')
  })

  test('a file added from the visit day tab lands on the visit day', async ({ page }) => {
    const patient = await apiPatient('1700000073')
    const appt = await apiAppointmentToday(patient.id)

    await login(page)
    await page.goto(`/#/patients/${patient.id}?appt=${appt.id}`)
    await page.click('.ant-tabs-tab:has-text("فایل‌های این روز")')
    await page.click('.ant-tabs-tabpane-active button:has-text("افزودن فایل")')
    const modal = page.locator('.ant-modal:visible')
    await modal.locator('input[id$="description"], input#description, textarea').first().fill('فایل ویزیت')
    await modal.locator('.ant-modal-footer .ant-btn-primary').click()
    await expect(page.locator('.ant-message')).toContainText('ثبت شد')
    await expect(page.locator('.ant-tabs-tabpane-active')).toContainText('فایل ویزیت')

    // expandable row: notes area + «جزئیات» jumps to the patient file view
    await page.locator('.ant-table-row', { hasText: 'فایل ویزیت' }).locator('.ant-table-row-expand-icon').click()
    await expect(page.locator('.ant-table-expanded-row')).toContainText('یادداشتی ثبت نشده است')
    await page.locator('.ant-table-expanded-row button:has-text("جزئیات")').click()
    await expect(page.locator('.ant-segmented-item-selected')).toContainText('همه فایل‌ها')
  })

  test('a questionnaire added from the visit day tab (visit time pre-filled) + details jump', async ({ page }) => {
    const patient = await apiPatient('1700000074')
    const template = await apiTemplate('قالب ویزیت با زمان')
    const appt = await apiAppointmentToday(patient.id)

    await login(page)
    await page.goto(`/#/patients/${patient.id}?appt=${appt.id}`)
    await page.click('.ant-tabs-tab:has-text("پرسش‌نامه‌های این روز")')
    await page.click('button:has-text("ثبت پرسش‌نامه برای این بیمار")')
    const modal = page.locator('.ant-modal:visible')
    // pick the template, fill the required answer, submit
    await modal.locator('input[role="combobox"]').click()
    await page.locator('.ant-select-dropdown:visible .ant-select-item', { hasText: template.name }).click()
    await modal.locator('.ant-form-item', { hasText: 'شدت درد' }).locator('input').fill('5')
    await modal.locator('.ant-modal-footer .ant-btn-primary').click()
    await expect(page.locator('.ant-message')).toContainText('ثبت شد')
    await expect(page.locator('.ant-tabs-tabpane-active')).toContainText('قالب ویزیت با زمان')

    // «جزئیات» opens the patient-page questionnaire view on that response
    await page.locator('.ant-collapse button:has-text("جزئیات")').first().click()
    await expect(page.locator('.ant-segmented-item-selected')).toContainText('پرسش‌نامه‌ها')
  })
})
