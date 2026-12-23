// Run from the project root after installing Playwright and Chromium.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({channel: process.env.TEST_CHANNEL || undefined});
  try {
    const page = await browser.newPage({viewport:{width:1440, height:900}, acceptDownloads:true});
    page.setDefaultTimeout(7000);
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const locate = sel => page.locator(sel).first();
    const click = sel => locate(sel).click();
    const entry = process.env.TEST_PAGE || path.resolve(__dirname,'./index.html');
    await page.goto(pathToFileURL(entry).href);
    const nav = m => click('#nav [data-route="'+m+'"]');
    const act = m => click('[data-act="'+m+'"]');
    await page.waitForFunction(()=>document.querySelector('audio').duration>60);
    await act('play');
    await page.waitForFunction(()=>document.querySelector('audio').currentTime>0);
    await act('transcript');
    await page.locator('[data-act="pick-transcript-word"]').filter({hasText:/^rehearse$/i}).first().click();
    await act('save-transcript-word');
    await act('close-transcript');
    await nav('review');
    assert.match(await page.locator('main').innerText(),/rehearse/i);
    await act('reveal-mark');
    await nav('archive');
    const all = page.locator('[data-act="sample-open"]');
    assert.equal(await all.count(), 9);
    for(let n=0; n<9; n++) {
      const item = all.nth(n);
      const title = await item.locator('strong').textContent();
      await item.click();
      assert.ok((await page.locator('main').innerText()).includes(title), title);
      await nav('archive');
    }
    await act('import');
    await locate('#import-title').fill('Field notes');
    await locate('#import-text').fill(fs.readFileSync(path.resolve(__dirname,'./study.txt'),'utf8'));
    await act('finish-import');
    await page.getByText('Field notes', {exact:true}).first().waitFor();
    await nav('writing');
    const sentence = 'A first reader can catch what a writer no longer sees.';
    await locate('#draft').fill(sentence);
    await act('prompt');
    assert.ok((await locate('#prompt-text').inputValue()).includes(sentence));
    await page.keyboard.press('Escape');
    await page.reload();
    await nav('writing');
    assert.equal(await locate('#draft').inputValue(), sentence);
    await nav('review');
    assert.match(await page.locator('main').innerText(),/rehearse/i);
    await act('data');
    const [download] = await Promise.all([page.waitForEvent('download'),act('backup')]);
    const backup = fs.readFileSync(await download.path(),'utf8');
    assert.ok(JSON.parse(backup));
    for (const text of ['Field notes', 'rehearse',sentence]) assert.ok(backup.includes(text));
    console.log('Audio, transcript, vocabulary, 9 lessons, import, draft, prompt and backup');
    assert.deepEqual(errors, []);
    console.log('PASS');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

