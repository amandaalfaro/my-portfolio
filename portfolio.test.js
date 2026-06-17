const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const FILE_PATH = process.env.PORTFOLIO_FILE_PATH || 'file:///mnt/user-data/outputs/index.html';

// Simple test runner
let passed = 0;
let failed = 0;
const results = [];

function assert(condition, message) {
  if (condition) {
    passed++;
    results.push({ status: 'PASS', message });
  } else {
    failed++;
    results.push({ status: 'FAIL', message });
  }
}

function assertContains(actual, expected, message) {
  const ok = actual && actual.toLowerCase().includes(expected.toLowerCase());
  assert(ok, `${message} (expected "${expected}" in "${actual?.substring(0,80)}")`);
}

(async () => {
  const browser = await chromium.launch({
    executablePath: '/opt/google/chrome/chrome',
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const context = await browser.newContext();
  const page = await context.newPage();

  await page.goto(FILE_PATH, { waitUntil: 'domcontentloaded' });

  console.log('\n🧪 Amanda Alfaro Portfolio — Test Suite\n' + '='.repeat(50));

  // ── SECTION 1: NAME ──────────────────────────────────
  console.log('\n📛 Name Consistency');

  const pageText = await page.textContent('body');
  assert(!pageText.includes('Halfaro'), 'No "Halfaro" anywhere on page');
  assert(pageText.includes('Alfaro'), '"Alfaro" appears on page');

  const title = await page.title();
  assertContains(title, 'Alfaro', 'Page <title> contains "Alfaro"');
  assert(!title.includes('Halfaro'), 'Page <title> does not contain "Halfaro"');

  const h1 = await page.textContent('h1');
  assertContains(h1, 'Alfaro', 'H1 contains "Alfaro"');

  const navLogo = await page.textContent('.nav-logo');
  assertContains(navLogo, 'Alfaro', 'Nav logo contains "Alfaro"');

  const footer = await page.textContent('footer');
  assertContains(footer, 'Alfaro', 'Footer contains "Alfaro"');

  // ── SECTION 2: CONTACT SECTION ───────────────────────
  console.log('\n📬 Contact Section');

  const contactSection = await page.$('#contact');
  assert(contactSection !== null, 'Contact section exists with id="contact"');

  const contactHeading = await page.textContent('#contact-heading');
  assert(contactHeading !== null && contactHeading.trim().length > 0, 'Contact heading is not empty');

  const linkedinLink = await page.$('a[href*="linkedin.com/in/amandaalfaro"]');
  assert(linkedinLink !== null, 'LinkedIn link exists with correct URL (amandaalfaro)');

  const linkedinHref = await linkedinLink?.getAttribute('href');
  assert(!linkedinHref?.includes('halfaro'), 'LinkedIn URL does not contain "halfaro"');

  const linkedinTarget = await linkedinLink?.getAttribute('target');
  assert(linkedinTarget === '_blank', 'LinkedIn link opens in new tab');

  const linkedinRel = await linkedinLink?.getAttribute('rel');
  assert(linkedinRel?.includes('noopener'), 'LinkedIn link has rel="noopener" (security)');

  const emailLink = await page.$('a[href^="mailto:"]');
  assert(emailLink !== null, 'Email mailto link exists');

  const emailHref = await emailLink?.getAttribute('href');
  assert(emailHref?.startsWith('mailto:'), 'Email link has valid mailto: protocol');

  const locationText = await page.textContent('#contact');
  assertContains(locationText, 'Baton Rouge', 'Contact section shows location');

  const quote = await page.$('blockquote.contact-quote');
  assert(quote !== null, 'Contact quote uses semantic <blockquote>');

  const contactLinks = await page.$$('.contact-link');
  assert(contactLinks.length >= 2, `At least 2 contact links exist (found ${contactLinks.length})`);

  // Check first contact link has top border (border-top style)
  const firstLinkClass = await page.$('.contact-link--first');
  assert(firstLinkClass !== null, 'First contact link has border-top class');

  // ── SECTION 3: PHOTO ──────────────────────────────────
  console.log('\n🖼️  Photo');

  const heroImg = await page.$('.hero-photo-col img');
  assert(heroImg !== null, 'Hero photo image element exists');

  const imgAlt = await heroImg?.getAttribute('alt');
  assert(imgAlt && imgAlt.trim().length > 10, `Image has descriptive alt text: "${imgAlt?.substring(0,60)}"`);
  assert(!imgAlt?.toLowerCase().includes('image') && !imgAlt?.toLowerCase().includes('photo of photo'), 'Alt text is descriptive, not generic');

  const imgSrc = await heroImg?.getAttribute('src');
  assert(imgSrc?.startsWith('data:image'), 'Photo is embedded as base64 (self-contained)');

  // ── SECTION 4: NAVIGATION ────────────────────────────
  console.log('\n🧭 Navigation');

  const navEl = await page.$('nav#nav');
  assert(navEl !== null, 'Main nav has id="nav"');

  const navAriaLabel = await navEl?.getAttribute('aria-label');
  assert(navAriaLabel !== null, 'Nav has aria-label');

  const navLinks = await page.$$('nav#nav .nav-links a');
  assert(navLinks.length >= 4, `Nav has at least 4 links (found ${navLinks.length})`);

  const hrefTargets = ['#about', '#experience', '#skills', '#contact'];
  for (const href of hrefTargets) {
    const link = await page.$(`nav#nav a[href="${href}"]`);
    assert(link !== null, `Nav link to "${href}" exists`);
  }

  // ── SECTION 5: ACCESSIBILITY (ADA / WCAG) ────────────
  console.log('\n♿ Accessibility (WCAG / ADA)');

  // Skip link
  const skipLink = await page.$('.skip-link');
  assert(skipLink !== null, 'Skip navigation link exists');
  const skipHref = await skipLink?.getAttribute('href');
  assert(skipHref === '#main-content', 'Skip link points to #main-content');

  // Main landmark
  const mainEl = await page.$('main#main-content');
  assert(mainEl !== null, '<main> element with id="main-content" exists');

  // Headings hierarchy
  const h1s = await page.$$('h1');
  assert(h1s.length === 1, `Exactly one <h1> on page (found ${h1s.length})`);

  const h2s = await page.$$('h2');
  assert(h2s.length >= 4, `At least 4 <h2> section headings (found ${h2s.length})`);

  // aria-labelledby on sections
  const sections = await page.$$('section[aria-labelledby]');
  assert(sections.length >= 4, `At least 4 sections have aria-labelledby (found ${sections.length})`);

  // All images have alt text
  const allImgs = await page.$$('img');
  let imgsMissingAlt = 0;
  for (const img of allImgs) {
    const alt = await img.getAttribute('alt');
    if (!alt || alt.trim() === '') imgsMissingAlt++;
  }
  assert(imgsMissingAlt === 0, `All images have alt text (${allImgs.length} checked)`);

  // Decorative elements aria-hidden
  const ariaHiddenEls = await page.$$('[aria-hidden="true"]');
  assert(ariaHiddenEls.length > 0, 'Decorative elements marked aria-hidden');

  // Marquee respects reduced motion (CSS check via computed style approach)
  const marqueeEl = await page.$('.marquee-wrap');
  const marqueeHidden = await marqueeEl?.getAttribute('aria-hidden');
  assert(marqueeHidden === 'true', 'Decorative marquee is aria-hidden');

  // Lang attribute
  const htmlLang = await page.$eval('html', el => el.getAttribute('lang'));
  assert(htmlLang === 'en', 'HTML lang attribute is set to "en"');

  // Footer landmark
  const footerEl = await page.$('footer[role="contentinfo"]');
  assert(footerEl !== null, 'Footer has role="contentinfo"');

  // External links have rel=noopener
  const externalLinks = await page.$$('a[target="_blank"]');
  let externalLinksFail = 0;
  for (const link of externalLinks) {
    const rel = await link.getAttribute('rel');
    if (!rel?.includes('noopener')) externalLinksFail++;
  }
  assert(externalLinksFail === 0, `All external links have rel="noopener" (${externalLinks.length} checked)`);

  // ── SECTION 6: CONTENT ───────────────────────────────
  console.log('\n📄 Content');

  const aboutSection = await page.$('#about');
  assert(aboutSection !== null, 'About section exists');

  const expSection = await page.$('#experience');
  assert(expSection !== null, 'Experience section exists');

  const skillsSection = await page.$('#skills');
  assert(skillsSection !== null, 'Skills section exists');

  const bodyContent = await page.textContent('body');
  assertContains(bodyContent, 'LSU', 'LSU mentioned');
  assertContains(bodyContent, 'Envoc', 'Envoc mentioned');
  assertContains(bodyContent, 'SVPG', 'SVPG certification mentioned');
  assertContains(bodyContent, 'Scrum', 'Scrum certification mentioned');
  assertContains(bodyContent, 'Director', 'Current title "Director" appears');
  assertContains(bodyContent, 'Baton Rouge', 'Location mentioned');

  const expCards = await page.$$('.exp-card');
  assert(expCards.length >= 4, `At least 4 experience cards (found ${expCards.length})`);

  const skillCells = await page.$$('.skill-cell');
  assert(skillCells.length >= 6, `At least 6 skill cells (found ${skillCells.length})`);

  // ── RESULTS ──────────────────────────────────────────
  console.log('\n' + '='.repeat(50));
  console.log('📊 RESULTS\n');

  const sections_map = {
    'Name Consistency': [],
    'Contact Section': [],
    'Photo': [],
    'Navigation': [],
    'Accessibility': [],
    'Content': []
  };

  // Print all results
  for (const r of results) {
    const icon = r.status === 'PASS' ? '✅' : '❌';
    console.log(`  ${icon} ${r.message}`);
  }

  console.log('\n' + '='.repeat(50));
  console.log(`  Total:  ${results.length}`);
  console.log(`  ✅ Passed: ${passed}`);
  console.log(`  ❌ Failed: ${failed}`);
  console.log('='.repeat(50) + '\n');

  await browser.close();
  process.exit(failed > 0 ? 1 : 0);
})();
