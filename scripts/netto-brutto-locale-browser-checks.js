"use strict";
const assert = require("node:assert/strict");

async function checkNettoBruttoLocales({ navigate, evaluate, setViewport }) {
  const choose = language => evaluate(`(async () => {
    const select = document.getElementById('kbInternalLanguage');
    if (!select) throw new Error('Missing internal language selector');
    select.value = ${JSON.stringify(language)};
    select.dispatchEvent(new Event('change', { bubbles: true }));
    await new Promise(requestAnimationFrame); await new Promise(requestAnimationFrame);
  })()`);
  const read = selector => evaluate(`document.querySelector(${JSON.stringify(selector)})?.textContent.replace(/\\s+/g,' ').trim() || ''`);
  const waitForText = (selector, expected) => evaluate(`(async () => {
    const selector = ${JSON.stringify(selector)};
    const expected = ${JSON.stringify(expected)};
    for (let attempt = 0; attempt < 30; attempt += 1) {
      const value = document.querySelector(selector)?.textContent.replace(/\\s+/g, ' ').trim() || '';
      if (value.includes(expected)) return value;
      await new Promise(requestAnimationFrame);
    }
    return document.querySelector(selector)?.textContent.replace(/\\s+/g, ' ').trim() || '';
  })()`);
  const state = () => evaluate(`JSON.stringify({
    gross: document.getElementById('gross')?.value,
    net: document.getElementById('net-input')?.value,
    rate: document.getElementById('salary-tax-rate')?.value,
    under25: document.getElementById('under25')?.checked,
    married: document.getElementById('first-married')?.checked,
    dependants: document.getElementById('family-dependants')?.value,
    eligible: document.getElementById('family-eligible')?.value,
    mode: document.querySelector('input[name="calc-type"]:checked')?.value
  })`);
  const chooseMode = value => evaluate(`(() => {
    const radio = document.querySelector('input[name="calc-type"][value="${value}"]');
    radio.checked = true; radio.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);

  for (const width of [390, 1440]) {
    await setViewport(width, 1000);
    await navigate('/kalkulatorok/netto-brutto-kalkulator');
    await choose('hu');
    await evaluate(`(() => {
      document.getElementById('gross').value = '600 000';
      document.getElementById('net-input').value = '399 000';
      document.getElementById('salary-tax-rate').value = '9';
      document.getElementById('under25').checked = true;
      document.getElementById('first-married').checked = true;
      document.getElementById('family-dependants').value = '2';
      document.getElementById('family-eligible').value = '1';
    })()`);
    const before = await state();
    for (const [language, h1, gross, net, comparison] of [
      ['en', 'Gross to net salary calculator', 'Gross salary (HUF)', 'Net salary (HUF)', 'comparison only'],
      ['de', 'Brutto-Netto-Rechner', 'Bruttogehalt (HUF)', 'Nettogehalt (HUF)', 'nur zum Vergleich']
    ]) {
      await choose(language);
      const heading = await waitForText('main h1', h1);
      assert.ok(heading.includes(h1), `${language}: page title (rendered: ${heading})`);
      assert.ok((await read('label[for="gross"]')).includes(gross), `${language}: gross label`);
      assert.ok((await read('label[for="net-input"]')).includes(net), `${language}: net label`);
      assert.ok((await read('#salary-tax-rate option[value="9"]')).includes(comparison), `${language}: 9% explanation`);
      const metadata = JSON.parse(await evaluate(`JSON.stringify({
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.content,
        ogTitle: document.querySelector('meta[property="og:title"]')?.content,
        ogDescription: document.querySelector('meta[property="og:description"]')?.content,
        twitterTitle: document.querySelector('meta[name="twitter:title"]')?.content,
        twitterDescription: document.querySelector('meta[name="twitter:description"]')?.content,
        schema: JSON.parse(document.getElementById('kb-structured-data')?.textContent || '{}')
      })`));
      const expectedTitle = language === 'en'
        ? 'Gross–net salary calculator 2026 | Gross and net pay'
        : 'Brutto-Netto-Rechner 2026 | Brutto- und Nettogehalt';
      const descriptionMarker = language === 'en' ? 'target net pay' : 'gewünschtes Nettogehalt';
      assert.equal(metadata.title, expectedTitle, `${language}: document title`);
      assert.equal(metadata.ogTitle, expectedTitle, `${language}: Open Graph title`);
      assert.equal(metadata.twitterTitle, expectedTitle, `${language}: Twitter title`);
      assert.ok(metadata.description.includes(descriptionMarker), `${language}: meta description`);
      assert.equal(metadata.ogDescription, metadata.description, `${language}: Open Graph description parity`);
      assert.equal(metadata.twitterDescription, metadata.description, `${language}: Twitter description parity`);
      const webPage = metadata.schema['@graph']?.find(item => item['@type'] === 'WebPage');
      const application = metadata.schema['@graph']?.find(item => item['@type'] === 'SoftwareApplication');
      assert.equal(webPage?.name, expectedTitle, `${language}: WebPage schema title`);
      assert.equal(webPage?.description, metadata.description, `${language}: WebPage schema description`);
      assert.equal(webPage?.inLanguage, language === 'en' ? 'en-GB' : 'de-DE', `${language}: schema language`);
      assert.ok(application?.description.includes(language === 'en' ? 'net or gross' : 'Netto- oder Bruttogehalt'), `${language}: application schema description`);
      assert.deepEqual(JSON.parse(await state()), JSON.parse(before), `${language}: salary inputs changed`);
      assert.ok(await evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), `salary calculator overflow at ${width}px (${language})`);
    }
    await chooseMode('net-to-gross');
    for (const [language, expected] of [['en', 'Gross salary:'], ['de', 'Bruttogehalt:']]) {
      await choose(language);
      assert.ok((await read('#result-title')).includes(expected), `${language}: net-to-gross result title`);
    }
    assert.deepEqual(JSON.parse(await state()), { ...JSON.parse(before), mode: 'net-to-gross' });
    await choose('hu');
    assert.match(await read('main'), /Az eredmény tájékoztató becslés/u);
  }
}

module.exports = { checkNettoBruttoLocales };
