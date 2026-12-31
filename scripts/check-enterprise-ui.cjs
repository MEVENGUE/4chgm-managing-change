// Optional Playwright smoke test. Use only a disposable local stack (docs/exploitation.md).
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { chromium } = require('playwright')
const origin = 'http://127.0.0.1:3137'
const api = 'http://127.0.0.1:8137'
const day = delta => new Date(Date.now() + delta * 86400000).toISOString().slice(0, 10)
const group = { id: 'ops', name: 'Logistique', size: 80, target: 75, impact: 'high', stance: 'neutral', signal: 'none', evidence: 'Note interne test' }
const pulse = { id: 'p', groupId: 'ops', date: day(-4), active: 0, respondents: 45, population: 80, informed: 42, understand: 39, support: 34, participate: 19 }
const plan = { sponsor: 'Direction', rationale: 'Réduire les délais', groups: [group], actions: [], pulses: [pulse], review: null }
const action = { id: 'a', title: 'Atelier interne test', owner: 'Camille', groupId: 'ops', done: false, dueDate: day(-2), lever: 'training' }
const fields = {
  status: 'on-track', owner: 'Lou', budget_planned: 120000, budget_spent: 60000,
  progress: 50, impact_score: 90, risk_score: 20, start_date: day(-150), due_date: day(30), phase: 'Build',
}
async function run() {
  assert.equal(process.env.NEXT_PUBLIC_API_URL, api)
  assert.equal((await fetch(api + '/health', {redirect:'error'}).then(r => r.json())).environment, 'test')
  const browser = await chromium.launch({ headless: true, executablePath: process.env.CHROME_BIN || undefined })
  try {
    const ctx = await browser.newContext({ locale: 'fr-FR', viewport: { width: 1440, height: 980 }, acceptDownloads: true })
    await ctx.route('**/*', route => route.request().url().startsWith(origin + '/') ? route.continue() : route.abort())
    const p = await ctx.newPage()
    p.setDefaultTimeout(18000)
    const errors = []
    const posts = []
    p.on('pageerror', e => errors.push(e.message))
    p.on('request', r => { if (r.method() === 'POST' && r.url().includes('/api/gateway/')) posts.push(new URL(r.url()).pathname) })
    async function send(resource, data) {
      const r = await ctx.request.fetch(origin + '/api/gateway/' + resource, {
        method: data ? 'POST' : 'GET', data, maxRedirects: 0,
        headers: { origin, 'sec-fetch-site':'same-origin', 'x-4chgm':'1' }
      })
      assert.ok(r.ok(), resource + ' HTTP ' + r.status())
      return r.json()
    }
    const button = name => p.getByRole('button', { name, exact: typeof name === 'string' })
    const visit = route => p.goto(origin + '/dashboard' + route, {waitUntil:'domcontentloaded',timeout:45000})
    const capture = async name => {
      if (process.env.QA_OUTPUT) await p.screenshot({path:path.join(process.env.QA_OUTPUT, '4CHGM-' + name + '.png')})
    }
    const download = async name => {
      const [file] = await Promise.all([p.waitForEvent('download'), button(name).click()])
      return fs.readFileSync(await file.path())
    }
    const modal = p.locator('dialog[open]')
    const layout = async () => {
      const sizes = await p.locator('body,main,dialog[open]').evaluateAll(nodes => nodes.map(n => [n.clientWidth,n.scrollWidth]))
      assert.ok(sizes.every(([w,s]) => s <= w + 1), JSON.stringify(sizes))
    }
    try {
      await send('auth/register', {firstName:'Léa', lastName:'Recette', company:'Nord & Sud', email:randomUUID()+'@example.com', password:randomUUID()})
      assert.deepEqual(await send('projects'), [])
      const erp = await send('projects', {...fields, title:'ERP Nord', change_plan: plan})
      const crm = await send('projects', {...fields, title:'CRM Sud', dependencies:[erp.id], budget_planned:10000, budget_spent:10000.01,
        change_plan: {...plan, groups:[{...group,name:'Équipe commerciale'}], actions:[action],
          pulses:[{...pulse,active:null,respondents:40,informed:35,understand:14,support:26,participate:18}]}})
      await send('projects', {...fields,title:'Archives',status:'completed',progress:100,
        change_plan:{...plan,groups:[{...group,name:'Documentation'}],
          pulses:[{...pulse,date:day(-40),active:60,respondents:64,informed:61,understand:57,support:52,participate:49}]}})
      await send('projects', {...fields,title:'Migration réseau',owner:'Léa',status:'at-risk',due_date:day(-1),risk_score:92,budget_spent:125000})
      await visit('/projects')
      await p.locator('.ip-summary').waitFor()
      const cookies = button(/^(Essentiels uniquement|Tout refuser|Refuser|Uniquement les cookies nécessaires)/i).first()
      if (await cookies.isVisible()) await cookies.click()
      await button('Nouvelle initiative').click()
      await modal.getByLabel('Nom de l’initiative').fill('Formation agence')
      await modal.getByLabel('Budget prévu (USD)').fill('20000')
      await modal.getByLabel('Dépenses (USD)').fill('3500')
      await modal.getByRole('button',{name:'Créer l’initiative'}).click()
      await modal.waitFor({state:'hidden'})
      const rows = await send('projects')
      assert.equal(rows.length,5)
      assert.equal(rows.find(r => r.name === 'Formation agence').budgetSpent,3500)
      await p.getByRole('searchbox',{name:'Rechercher une initiative'}).fill('CRM')
      const exact = await p.locator('.ip-summary dd[title]').getAttribute('title')
      assert.match(exact.replace(/\s/g,''), /10000,01/)
      const csv = (await download(/CSV/)).toString()
      assert.equal(csv.trim().split('\r\n').length,2)
      assert.ok(csv.includes('CRM Sud') && csv.includes('10000.01') && !csv.includes('ERP Nord'))
      await button('Effacer les filtres').click()
      await button(/Avec prérequis ouverts/).click()
      assert.match(await p.locator('.ip-summary dd').first().innerText(),/1\s*\/\s*5/)
      await button(/Dépassements de budget/).click()
      assert.match(await p.locator('.ip-summary dd').first().innerText(),/2\s*\/\s*5/)
      await layout()
      await capture('entreprise-projets')
      await p.setViewportSize({width:390,height:844})
      await layout()
      assert.ok(await p.getByRole('combobox',{name:'Filtrer par statut'}).evaluate(node => node.clientWidth > 270))
      await capture('entreprise-mobile')
      await p.setViewportSize({width:1440,height:980})
      console.log('5 initiatives, creation, filters, exact cents, CSV and mobile layout OK')
      await visit('')
      await button('Rapport de pilotage').click()
      await modal.getByText('Adoption sur 28 jours',{exact:true}).waitFor()
      assert.equal(await modal.getByRole('figure').count(),4)
      assert.equal(await modal.getByRole('checkbox').count(),0)
      assert.equal(await modal.getByRole('link',{name:'Gérer mon consentement dans Copilote IA'}).getAttribute('href'), '/dashboard/ai')
      await modal.getByText('Lecture du copilote · Calcul local').waitFor()
      const requestCount = posts.length
      const report = (await download('Rapport TXT')).toString()
      for (const text of ['CRM Sud · Non mesuré','0/80','60/80','Actions en retard','Groupes sous l’objectif','Mesures de plus de 28 jours 1']) assert.ok(report.includes(text), text)
      assert.ok(!report.includes('Atelier interne test') && !report.includes('Note interne test'))
      const pdf = await download('Rapport PDF')
      assert.equal(posts.length, requestCount, 'An ordinary PDF must not trigger AI')
      assert.equal(pdf.subarray(0,5).toString(), '%PDF-')
      if (process.env.QA_OUTPUT) fs.writeFileSync(path.join(process.env.QA_OUTPUT,'4CHGM-initiatives-test.pdf'), pdf)
      await capture('entreprise-rapport')
      await p.setViewportSize({width:390,height:700})
      await layout()
      const region = modal.getByRole('region')
      await region.press('End')
      await region.getByText('Actions proposées').scrollIntoViewIfNeeded()
      assert.ok(await region.evaluate(el => el.scrollTop > 0))
      await button('Fermer le rapport').click()
      await p.setViewportSize({width:1440,height:980})
      console.log('Printable report, download, PDF, private notes and scrolling OK')
      const bell = button(/^Notifications/)
      await bell.click()
      const alerts = p.locator('#wc-notifications a')
      assert.ok(await alerts.count() > 5)
      await alerts.filter({hasText:'CRM Sud · Actions en retard'}).click()
      await p.getByText(action.title,{exact:true}).waitFor()
      assert.equal(await p.inputValue('#tracked-project'),crm.id)
      await p.reload()
      await p.getByText(action.title,{exact:true}).waitFor()
      // Controlled checkbox reflects the server response, not an optimistic toggle.
      const completed = p.getByRole('checkbox',{name:'Terminée'})
      await completed.click()
      await p.getByText('Données enregistrées.').waitFor()
      assert.equal(await completed.isChecked(),true)
      await bell.click()
      assert.equal(await alerts.filter({hasText:'CRM Sud · Actions en retard'}).count(),0)
      await alerts.filter({hasText:'ERP Nord · Adoption'}).click()
      // Wait for the selected project and its usage after navigation within the same view.
      await p.waitForURL(url => url.searchParams.get('project') === erp.id && !url.searchParams.has('tab'))
      await p.locator('#tracked-project option:checked').filter({hasText:'ERP Nord'}).waitFor({state:'attached'})
      await p.getByText(/0\s*\/\s*80 · Actifs/).waitFor()
      assert.equal(await p.inputValue('#tracked-project'),erp.id)
      assert.equal((await send('projects')).find(x=>x.id===crm.id).changePlan.actions[0].done, true)
      console.log('All notifications, direct links, action completion, reload and persistence OK')
      await visit('/ai')
      const quick = button('Quels projets dépassent leur budget ?')
      await quick.waitFor()
      const before = posts.length
      await quick.click()
      const chat = p.getByRole('region',{name:'Messages de la discussion'})
      await chat.getByText(/CRM Sud/).first().waitFor()
      await chat.getByText(/Calcul local/).first().waitFor()
      const reply = await chat.innerText()
      assert.ok(reply.includes('Migration réseau') && reply.includes('+0,01') && !reply.includes('680 000'))
      assert.deepEqual(posts.slice(before),[])
      await capture('entreprise-copilote')
      console.log('Copilot calculated the two overruns from local data, no POST request')
      assert.deepEqual(errors,[])
    } catch (e) {
      await capture('entreprise-debug')
      console.error((await p.locator('body').innerText()).slice(-900),errors)
      throw e
    }
  } finally { await browser.close() }
}
run().catch(e=>{console.error(e);process.exitCode=1})
