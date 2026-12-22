import { test, expect } from '@playwright/test'

test.beforeEach(async ({page}) => {
  await page.goto('/import')
  await expect(page).toHaveURL('/login')
  await page.locator('[name=email]').fill('demo@example.test')
  await page.locator('[name=password]').fill('fixture-only')
  await page.locator('[type=submit]').click()
  await expect(page).toHaveURL('/dashboard')
  await page.getByRole('link',{name:'Import',exact:true}).click()
  await expect(page).toHaveURL('/import')
})

test('mobile SMS preview keeps raw alerts private and saves a reviewed category', async ({page}) => {
  await page.setViewportSize({width:320,height:800})
  const fits = async () => {
    expect(await page.locator('main').evaluate(el => el.scrollWidth <= el.clientWidth+1)).toBe(true)
  }
  const sent:string[] = []
  page.on('request', req => {if (req.method()==='POST') sent.push(req.postData() || '')})
  await fits()
  const input = page.getByLabel('Paste a bank alert')
  await input.fill('OTP for ₹40')
  await page.getByRole('button',{name:'Preview'}).click()
  await expect(page.getByRole('main').getByRole('alert')).toContainText('completed debit')
  await input.fill('A/c XXXXX1234 debited by Rs 180.00 on 21-05-2026 by UPI Ref No 654321')
  await page.getByRole('button',{name:'Preview'}).click()
  await expect(page.getByText('Fix or uncheck row 1')).toBeVisible()
  await page.getByLabel('Merchant or payer').fill('Ganesh Pharmacy')
  await page.getByRole('button',{name:'Suggest category'}).click()
  await expect(page.getByRole('combobox',{name:'Category',exact:true})).toHaveValue('6')
  await fits()
  await page.getByRole('button',{name:'Import 1 transaction'}).click()
  await expect(page.getByText('Imported 1 transaction.',{exact:false})).toBeVisible()
  expect(sent.join('')).not.toMatch(/XXXXX1234|654321/)
  await page.getByText('View transactions').click()
  await expect(page.getByRole('button',{name:'Ganesh Pharmacy'}).first()).toBeVisible()
})

test('CSV import skips repeats, accepts corrections and flags existing ledger matches', async ({page}) => {
  const file = { name:'example.csv', mimeType:'text/csv',
    buffer:Buffer.from('Date,Merchant,Debit,Credit\n20/05/26,Market,23.50,\n20/05/26,market,23.5,\n31/04/26,Refund,,40') }
  const choose = async () => {
    await page.getByRole('button',{name:'CSV',exact:true}).click()
    await page.getByLabel('Choose CSV').setInputFiles(file)
  }
  await choose()
  await expect(page.getByLabel('Include row 2')).not.toBeChecked()
  await page.getByLabel('Include row 1').uncheck()
  await expect(page.getByLabel('Include row 2')).not.toBeChecked()
  await page.getByLabel('Include row 1').check()
  await page.getByLabel('Date',{exact:true}).nth(2).fill('2026-05-23')
  await page.getByRole('button',{name:'Import 2 transactions'}).click()
  await expect(page.getByText('Imported 2 transactions.',{exact:false})).toBeVisible()
  await choose()
  await expect(page.getByText('Matches ledger')).toHaveCount(2)
  await expect(page.getByLabel('Include row 1')).not.toBeChecked()
  await page.getByRole('button',{name:'Discard preview'}).click()
  await page.getByRole('link',{name:'Manual entry'}).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('annual Kotak preview separates times, warns about value dates and skips incomplete names', async ({page}) => {
  const header = 'Sl. No.,Transaction Date,Value Date,Description,Chq /Ref No.,Amount,Dr / Cr,Balance,Dr / Cr'
  const rows = Array.from({length:800}, (_,i) => {
    const time = new Date(i*1000).toISOString().slice(11,19)
    const shop = i === 501 ? '1112223333@demo' : 'Example Café'
    return [i+1,'01-01-2025 '+time,i ? '01-01-2025' : '31-12-2024','UPI/'+shop+'/123456789012/Test','',10,'DR',10000-i*10,'CR'].join(',')
  })
  const csv = [header,...rows,'Closing Balance,,,,,,,,'].join('\n')
  await page.getByRole('button',{name:'CSV',exact:true}).click()
  await page.getByLabel('Choose CSV').setInputFiles({name:'annual.csv',mimeType:'text/csv',buffer:Buffer.from(csv)})
  await expect(page.getByText('Bank value date 2024-12-31')).toBeVisible()
  await expect(page.getByText('00:00:01 IST')).toBeVisible()
  await expect(page.getByText('800 of 800')).toBeVisible()
  await page.getByText('Review first incomplete row').click()
  await expect(page.getByLabel('Include row 502')).toBeVisible()
  await page.getByText('Uncheck incomplete rows').click()
  await expect(page.getByLabel('Include row 502')).not.toBeChecked()
  await page.getByRole('button',{name:'Import 799 transactions'}).click()
  await expect(page.getByText('Imported 799 transactions.',{exact:false})).toBeVisible()
})

test('local notes disambiguate a mixed shop without sending the note or saving it', async ({page}) => {
  const calls:string[] = []
  page.on('request',request => {
    if (request.method()==='POST') calls.push(request.url()+' '+(request.postData() || ''))
  })
  await page.getByRole('button',{name:'CSV',exact:true}).click()
  await page.getByLabel('Choose CSV').setInputFiles({name:'note.csv',mimeType:'text/csv',
    buffer:Buffer.from('Date,Merchant,Type,Amount,Note\n03/01/25,Central General Store,DR,80,private milk')})
  await page.getByText('Suggest category').click()
  const select = page.getByRole('combobox',{name:'Category',exact:true})
  await expect(select).toHaveValue('8')
  await page.getByLabel(/Payment note/).fill('private shirts')
  await expect(select).toHaveValue('')
  await page.getByText('Suggest category').click()
  await expect(select).toHaveValue('3')
  await page.getByRole('button',{name:'Import 1 transaction'}).click()
  await expect(page.getByText('Imported 1 transaction.',{exact:false})).toBeVisible()
  expect(calls.join('')).not.toMatch(/private milk|private shirts|api\/categorise/)
})

test('credits use local note evidence and never send the payment note for prediction', async ({page}) => {
  const sent:string[] = []
  page.on('request',req => { if (req.method()==='POST') sent.push(req.postData() || '') })
  await page.getByRole('button',{name:'CSV',exact:true}).click()
  await page.getByLabel('Choose CSV').setInputFiles({name:'credits.csv',mimeType:'text/csv',
    buffer:Buffer.from('Date,Merchant,Type,Amount,Note\n03/01/25,Swiggy,CR,80,private cashback')})
  const select = page.getByRole('combobox',{name:'Category',exact:true})
  await page.getByText('Suggest category').click()
  await expect(select).toHaveValue('14')
  await page.getByLabel(/Payment note/).fill('private refund')
  await page.getByText('Suggest category').click()
  await expect(select).toHaveValue('15')
  await page.getByLabel(/Payment note/).fill('private payment')
  await page.getByText('Suggest category').click()
  await expect(page.getByText('No reliable suggestion. Choose manually.')).toBeVisible()
  await expect(select).toHaveValue('')
  expect(sent.join('')).not.toContain('private')
})

test('assisted preview limits requests to selected blank categories and respects local decisions', async ({page}) => {
  const calls:unknown[] = []
  page.on('request',req => { if (req.url().endsWith('/api/categorise')) calls.push(req.postDataJSON()) })
  await page.getByRole('button',{name:'CSV',exact:true}).click()
  await page.getByLabel('Choose CSV').setInputFiles({name:'sample.csv',mimeType:'text/csv',
    buffer:Buffer.from(['Date,Merchant,Type,Amount,Note',
      '03/01/25,Zyqx,CR,80,private detail',
      '04/01/25,Zyqx,DR,70,private detail',
      '05/01/25,Zyqx,DR,75,milk',
      '06/01/25,Excluded,DR,50,private detail',
      '07/01/25,Manual,DR,65,private detail',
      '08/01/25,Azure Taqueria,DR,10,private detail',
      '09/01/25,Zyqx,DR,51,private detail'].join('\n'))})
  const categories = page.getByRole('combobox',{name:'Category',exact:true})
  await page.getByLabel('Include row 4').uncheck()
  await categories.nth(4).selectOption('3')
  const assist = page.getByLabel('Use Gemini when unsure')
  await expect(assist).not.toBeChecked()
  await assist.check()
  await page.getByText('Suggest for uncategorized rows on this page (5)').click()
  await expect(page.getByText('Gemini paused for this batch.',{exact:false})).toBeVisible()
  await expect(page.getByText('Gemini reached its request limit.',{exact:false})).toBeVisible()
  await expect(page.getByText('Gemini suggestion.',{exact:true})).toHaveCount(2)
  for (const [i,value] of ['14','6','8','','3','',''].entries()) {
    await expect(categories.nth(i)).toHaveValue(value)
  }
  expect(calls).toEqual([
    {merchant:'Zyqx', type:'credit', allowGemini:true},
    {merchant:'Zyqx', type:'debit', allowGemini:true},
    {merchant:'Azure Taqueria', type:'debit', allowGemini:true},
    {merchant:'Zyqx', type:'debit', allowGemini:false}
  ])
  await categories.nth(0).selectOption('3')
  await expect(page.getByText('Gemini suggestion.',{exact:true})).toHaveCount(1)
})

test('stopping suggestions prevents subsequent rows from being sent', async ({page}) => {
  await page.getByRole('button',{name:'CSV',exact:true}).click()
  await page.getByLabel('Choose CSV').setInputFiles({name:'stop.csv',mimeType:'text/csv',
    buffer:Buffer.from('Date,Merchant,Type,Amount\n03/01/25,Zyqx,CR,80\n04/01/25,Zyqx,DR,75')})
  let requests = 0
  let release!: () => void
  const hold = new Promise<void>(resolve => { release = resolve })
  await page.route('**/api/categorise', async route => {
    requests++
    await hold
    await route.abort()
  })
  await page.getByLabel('Use Gemini when unsure').check()
  const batch = page.getByText('Suggest for uncategorized rows on this page (2)')
  await batch.click()
  await expect.poll(() => requests).toBe(1)
  await page.getByText('Stop suggestions').click()
  await expect(batch).toBeEnabled()
  release()
  expect(requests).toBe(1)
})
