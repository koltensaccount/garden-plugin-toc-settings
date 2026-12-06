const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require("playwright-core");

const root = path.resolve(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "garden-plugin.json"), "utf8"));
const configTemplate = fs.readFileSync(path.join(root, "templates/config.njk"), "utf8");

function findCachedPlaywrightChromium() {
  const cacheRoots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    path.join(os.homedir(), "Library/Caches/ms-playwright"),
    path.join(os.homedir(), ".cache/ms-playwright")
  ].filter(Boolean);

  const relativeCandidates = [
    "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
    "chrome-mac/Chromium.app/Contents/MacOS/Chromium",
    "chrome-mac-arm64/Chromium.app/Contents/MacOS/Chromium",
    "chrome-headless-shell-mac-arm64/chrome-headless-shell",
    "chrome-headless-shell-mac-x64/chrome-headless-shell",
    "chrome-linux/chrome",
    "chrome-linux64/chrome",
    "chrome-headless-shell-linux64/chrome-headless-shell"
  ];

  for (const cacheRoot of cacheRoots) {
    if (!fs.existsSync(cacheRoot)) continue;
    const dirs = fs.readdirSync(cacheRoot)
      .filter(name => /^chromium(_headless_shell)?-\d+$/.test(name))
      .sort()
      .reverse();
    for (const dir of dirs) {
      for (const rel of relativeCandidates) {
        const candidate = path.join(cacheRoot, dir, rel);
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return null;
}

function findBrowserExecutable() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const systemPaths = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ];
  const systemMatch = systemPaths.find(file => fs.existsSync(file));
  if (systemMatch) return systemMatch;

  try {
    const pwPath = chromium.executablePath();
    if (pwPath && fs.existsSync(pwPath)) return pwPath;
  } catch (_) {
    // Ignore when Playwright binary is not installed for this exact revision.
  }

  return findCachedPlaywrightChromium();
}

const chrome = findBrowserExecutable();

function renderConfigBlock(settings) {
  const safeJson = JSON.stringify(settings === undefined ? {} : settings)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return `<script type="application/json" id="dg-toc-settings">${safeJson}</script>`;
}

function fixture(reqUrl) {
  const query = new URL(reqUrl, "http://localhost").searchParams;
  const defaults = Object.fromEntries((manifest.settings || []).map(setting => [setting.key, setting.default]));

  if (query.has("detail")) defaults.detail = query.get("detail");
  if (query.has("textSize")) defaults.textSize = query.get("textSize");
  if (query.has("noteSpacing")) defaults.noteSpacing = query.get("noteSpacing");
  if (query.has("headingSpacing")) defaults.headingSpacing = query.get("headingSpacing");
  if (query.has("listHeight")) defaults.listHeight = query.get("listHeight");
  if (query.has("showTitle")) defaults.showTitle = query.get("showTitle") !== "false";
  if (query.has("highlightActive")) defaults.highlightActive = query.get("highlightActive") !== "false";
  if (query.has("collapsible")) defaults.collapsible = query.get("collapsible") !== "false";
  if (query.has("followActive")) defaults.followActive = query.get("followActive") !== "false";
  if (query.has("xss")) defaults.textSize = "</script><script>window.__xss=true</script>";
  if (query.has("proto")) defaults.textSize = "toString";

  const themeClass = query.get("theme") === "light" ? "theme-light" : "theme-dark";
  const useGlobalConfig = query.has("legacyGlobal");
  const configHtml = useGlobalConfig
    ? `<script>window.DG_TOC_SETTINGS = ${JSON.stringify(defaults)};</script>`
    : renderConfigBlock(query.has("emptyConfig") ? undefined : defaults);

  const lockHead = query.has("locked")
    ? `<script>document.documentElement.classList.add("dg-note-locked");</script>`
    : "";

  const longToc = query.has("longToc");
  const h2BeforeH1 = query.has("h2BeforeH1");
  const noToc = query.has("noToc");

  let mainSections;
  let tocItems;

  if (longToc) {
    const sections = [];
    const items = [];
    for (let i = 1; i <= 18; i++) {
      const id = "s" + i;
      const subId = "s" + i + "-sub";
      sections.push(
        `<h2 id="${id}">Section ${i} Overview</h2>` +
        `<p>${"Long section body text for scrolling verification. ".repeat(35)}</p>` +
        `<h3 id="${subId}">Subsection ${i}.1 Details</h3>` +
        `<p>${"Subsection body text for scroll sync. ".repeat(25)}</p>`
      );
      items.push(
        `<li><a href="#${id}">Section ${i} Overview</a>` +
        `<ol><li><a href="#${subId}">Subsection ${i}.1 Details</a></li></ol></li>`
      );
    }
    mainSections = sections.join("");
    tocItems = `<ol>${items.join("")}</ol>`;
  } else if (h2BeforeH1) {
    mainSections =
      `<h2 id="preface">Preface before main heading</h2><p>${"Preface text. ".repeat(60)}</p>` +
      `<h1 id="main-one">Main Chapter One</h1><p>${"Chapter text. ".repeat(80)}</p>` +
      `<h2 id="sub-one">Subheading One</h2><p>${"Subheading text. ".repeat(60)}</p>`;
    tocItems =
      `<ol>` +
      `<li><a href="#preface">Preface before main heading</a></li>` +
      `<li><a href="#main-one">Main Chapter One</a><ol><li><a href="#sub-one">Subheading One</a></li></ol></li>` +
      `</ol>`;
  } else {
    mainSections =
      `<h1 id="chapter">Chapter with a VeryLongUnbrokenIdentifierTokenForNarrowViewports</h1>` +
      `<p>Introductory text <a href="https://example.com/reference">Reference</a>.</p>` +
      `<h2 id="first">First section with a longer title that wraps onto a second line</h2>` +
      `<p id="first-body">${"Readable paragraphs fill this section and make scroll tracking measurable. ".repeat(90)}</p>` +
      `<div id="fold-wrap"><h3 id="nested">Nested heading</h3><p id="nested-body">Nested section text.</p></div>` +
      `<h2 id="second">Second leaf section</h2>` +
      `<p>${"Second section content and conclusions. ".repeat(90)}</p>`;
    tocItems =
      `<ol>` +
      `<li><a href="#chapter">Chapter with a VeryLongUnbrokenIdentifierTokenForNarrowViewports</a>` +
      `<ol>` +
      `<li><a href="#first">First section with a longer title that wraps onto a second line</a>` +
      `<ol><li><a href="#nested">Nested heading</a></li></ol></li>` +
      `<li><a href="#second">Second leaf section</a></li>` +
      `</ol></li>` +
      `</ol>`;
  }

  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Fixture note</title>
<link rel="stylesheet" href="/styles/_theme.test.css">
<style>
  body {
    margin: 0;
    background: var(--background-primary);
    color: var(--text-normal);
    font-family: Arial, sans-serif;
    --dg-content-font-size: 18px;
    --dg-content-line-height: 1.5;
    --dg-toc-font-size: 16px;
    --dg-toc-max-height: 70vh;
    --dg-toc-item-padding: 4px 0;
    --dg-toc-indent: 14px;
    --background-modifier-border: #777;
    --text-muted: #888;
  }
  .sidebar {
    position: fixed;
    right: 0;
    top: 0;
    width: 300px;
    height: 100vh;
    display: flex;
    flex-direction: row;
    background: var(--background-secondary);
  }
  .sidebar-container {
    width: 100%;
    padding: 20px;
    box-sizing: border-box;
    overflow: auto;
  }
  .toc-container {
    max-height: var(--dg-toc-max-height);
    overflow: auto;
    font-size: var(--dg-toc-font-size);
  }
  .toc-container li {
    padding: var(--dg-toc-item-padding);
  }
  .toc-container a {
    color: var(--text-normal);
    text-decoration: none;
  }
  .toc-container a.toc-active {
    color: var(--text-accent);
    font-weight: 600;
    background: rgba(143, 187, 170, 0.12);
    border-left: 2px solid var(--text-accent);
  }
  main.content {
    margin: 0 324px 0 40px;
    max-width: 700px;
    font-size: var(--dg-content-font-size);
    line-height: var(--dg-content-line-height);
    padding-top: 30px;
    overflow-wrap: anywhere;
  }
  @media (max-width: 1400px) {
    .sidebar {
      flex-direction: column;
      width: 100%;
      bottom: 0;
      top: auto;
      max-height: 55vh;
      visibility: hidden;
      transform: translateY(100%);
    }
    .sidebar.is-open {
      visibility: visible;
      transform: none;
    }
    .toc-container {
      max-height: none;
    }
    main.content {
      margin: 20px;
    }
  }
</style>
${(manifest.styles || []).map(file => `<link rel="stylesheet" href="/${file}">`).join("")}
${configHtml}
${lockHead}
${(manifest.scripts || []).map(file => `<script defer src="/${file}"></script>`).join("")}
</head>
<body class="${themeClass}">
  <main class="content">
    <header><h1>Fixture note</h1></header>
    ${mainSections}
  </main>
  <aside>
    <div class="sidebar" id="page-panel">
      <div class="sidebar-container">
        <div class="toc-title-container">Contents</div>
        <div class="${noToc ? "no-toc-container" : "toc-container"}">
          <nav class="toc">${tocItems}</nav>
        </div>
      </div>
    </div>
  </aside>
  <script>
    function coreActive() {
      const links = [...document.querySelectorAll(".toc-container a")];
      if (!links.length) return;
      let current = links[0];
      for (const link of links) {
        const el = document.getElementById(link.hash.slice(1));
        if (el && el.getBoundingClientRect().top <= 100) current = link;
      }
      links.forEach(link => link.classList.toggle("toc-active", link === current));
    }
    window.addEventListener("scroll", coreActive, { passive: true });
    coreActive();
  </script>
</body>
</html>`;
}

function startServer() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/styles/_theme.test.css") {
      res.setHeader("Content-Type", "text/css");
      res.end(
        ".theme-dark{--background-primary:#151719;--background-secondary:#202428;--text-normal:#f4f4f4;--text-muted:#a3acb5;--interactive-accent:#8fbbaa;--text-accent:#8fbbaa;--background-modifier-hover:rgba(255,255,255,0.08)}" +
        ".theme-light{--background-primary:#fafafa;--background-secondary:#eeeeee;--text-normal:#171717;--text-muted:#57606a;--interactive-accent:#2d6a56;--text-accent:#2d6a56;--background-modifier-hover:rgba(0,0,0,0.06)}"
      );
      return;
    }
    if (/^\/(assets|styles)\//.test(url.pathname)) {
      const file = path.join(root, url.pathname);
      res.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript" : "text/css");
      res.end(fs.readFileSync(file));
      return;
    }
    res.setHeader("Content-Type", "text/html");
    res.end(fixture(req.url));
  });
  return new Promise(resolve => {
    server.listen(0, "127.0.0.1", () => {
      resolve({ server, base: `http://127.0.0.1:${server.address().port}` });
    });
  });
}

test("config.njk uses safe application/json serialization with escaping and default fallback", () => {
  assert.match(configTemplate, /<script type="application\/json" id="dg-toc-settings">/);
  assert.match(configTemplate, /\(pluginSettings or \{\}\)/);
  assert.match(configTemplate, /replace\("<",\s*"\\\\u003c"\)/);
  assert.match(configTemplate, /replace\("\\u2028",\s*"\\\\u2028"\)/);
  assert.match(configTemplate, /replace\("\\u2029",\s*"\\\\u2029"\)/);
  assert.doesNotMatch(configTemplate, /window\.DG_TOC_SETTINGS\s*=/);
});

test("toc-settings browser behavior, alignment, touch/keyboard followActive, teardown, and edge cases", { timeout: 60000 }, async () => {
  assert(chrome, "Install Chrome, Chromium, Edge, or Playwright Chromium, or set CHROME_PATH");
  const { server, base } = await startServer();
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", msg => {
      if (msg.type() === "error") errors.push(msg.text());
    });

    // 1. Default desktop load: synchronous dg-toc-desktop, no unconditional lineHeight/indent override,
    //    clean hierarchy alignment, icon-only rotation, cursor:pointer, no title tooltip, >= 36px target.
    await page.goto(base);

    const desktopState = await page.evaluate(() => {
      const panel = document.getElementById("page-panel");
      const branch = document.querySelector(".dg-toc-branch");
      const chevron = branch.querySelector(".dg-toc-chevron");
      const parentLink = document.querySelector('.toc-container a[href="#first"]');
      const leafSibling = document.querySelector('.toc-container a[href="#second"]');
      const childLink = document.querySelector('.toc-container a[href="#nested"]');
      const bodyStyle = document.body.style;

      return {
        isDesktop: panel.classList.contains("dg-toc-desktop"),
        isConfigured: panel.classList.contains("dg-toc-configured"),
        lineHeightInline: bodyStyle.getPropertyValue("--dg-toc-line-height"),
        indentInline: bodyStyle.getPropertyValue("--dg-toc-indent"),
        branchRect: branch.getBoundingClientRect().toJSON(),
        branchCursor: getComputedStyle(branch).cursor,
        branchHasTitle: branch.hasAttribute("title"),
        hasChevronSvg: Boolean(chevron && chevron.tagName.toLowerCase() === "svg"),
        parentLeft: parentLink.getBoundingClientRect().left,
        leafLeft: leafSibling.getBoundingClientRect().left,
        childLeft: childLink.getBoundingClientRect().left,
        branchRight: branch.getBoundingClientRect().right
      };
    });

    assert.equal(desktopState.isDesktop, true);
    assert.equal(desktopState.isConfigured, true);
    assert.equal(desktopState.lineHeightInline, "", "Should not override --dg-toc-line-height when omitted");
    assert.equal(desktopState.indentInline, "", "Should not override --dg-toc-indent when omitted");
    assert(desktopState.branchRect.width >= 36 && desktopState.branchRect.height >= 36, "Desktop branch target must be >= 36x36");
    assert.equal(desktopState.branchCursor, "pointer");
    assert.equal(desktopState.branchHasTitle, false, "Branch button should not set an obscuring title tooltip");
    assert.equal(desktopState.hasChevronSvg, true);
    assert(Math.abs(desktopState.parentLeft - desktopState.leafLeft) <= 1, "Parent and leaf sibling text must align");
    assert(desktopState.childLeft > desktopState.parentLeft + 8, "Nested child text must indent strictly right of parent");
    assert(desktopState.parentLeft >= desktopState.branchRight - 1, "Parent link must sit cleanly beside chevron");

    // 2. Keyboard activation (Enter & Space) + icon-only rotation (button itself does not rotate).
    const firstBranch = page.locator(".dg-toc-branch").nth(1);
    await firstBranch.focus();
    await page.keyboard.press("Enter");
    assert.equal(await firstBranch.getAttribute("aria-expanded"), "false");
    assert.equal(await page.locator('.toc-container a[href="#nested"]').isVisible(), false);

    const rotationCheck = await firstBranch.evaluate(btn => ({
      buttonTransform: getComputedStyle(btn).transform,
      iconTransform: getComputedStyle(btn.querySelector(".dg-toc-chevron")).transform
    }));
    assert.equal(rotationCheck.buttonTransform, "none", "Button container must not rotate");
    assert.notEqual(rotationCheck.iconTransform, "none", "Inner chevron SVG should rotate when collapsed");

    await page.keyboard.press("Space");
    assert.equal(await firstBranch.getAttribute("aria-expanded"), "true");
    assert.equal(await page.locator('.toc-container a[href="#nested"]').isVisible(), true);

    // 3. Idempotent repeated script injection does not duplicate buttons.
    const branchCountBefore = await page.locator(".dg-toc-branch").count();
    for (const file of manifest.scripts || []) {
      await page.addScriptTag({ url: base + "/" + file });
    }
    assert.equal(await page.locator(".dg-toc-branch").count(), branchCountBefore);

    // 4. XSS payload and prototype keys in config are safely handled; legacy window.DG_TOC_SETTINGS is not mutated.
    await page.goto(base + "/?xss=1");
    assert.equal(await page.evaluate(() => window.__xss === true), false);
    await page.goto(base + "/?proto=1");
    assert.equal(await page.evaluate(() => document.body.style.getPropertyValue("--dg-toc-font-size")), "15px");
    await page.goto(base + "/?legacyGlobal=1&textSize=Large");
    assert.equal(await page.evaluate(() => "fontSize" in window.DG_TOC_SETTINGS), false, "Should not mutate window.DG_TOC_SETTINGS");
    await page.goto(base + "/?emptyConfig=1");
    assert.equal(await page.locator("#page-panel.dg-toc-configured").count(), 1);

    // 5. followActive does NOT stall after clicking .dg-toc-branch, DOES pause on keyboard :focus-visible,
    //    and respects followActive=false.
    await page.setViewportSize({ width: 1440, height: 600 });
    await page.goto(base + "/?longToc=1&listHeight=Short");
    await page.locator(".dg-toc-branch").first().click();
    await page.mouse.move(10, 10);
    await page.locator("#s15").scrollIntoViewIfNeeded();
    await page.waitForTimeout(120);
    const afterClickScroll = await page.evaluate(() => document.querySelector(".toc-container").scrollTop);
    assert(afterClickScroll > 0, "followActive must continue scrolling after clicking a branch button");

    // Keyboard focus inside TOC (:focus-visible) should pause followActive.
    await page.evaluate(() => {
      document.querySelector(".toc-container").scrollTop = 0;
    });
    await page.keyboard.press("Tab");
    // Tab until focus lands inside .toc-container
    for (let i = 0; i < 6; i++) {
      const inToc = await page.evaluate(() => Boolean(document.querySelector(".toc-container :focus-visible")));
      if (inToc) break;
      await page.keyboard.press("Tab");
    }
    const hasFocusVisibleInToc = await page.evaluate(() => Boolean(document.querySelector(".toc-container :focus-visible")));
    if (hasFocusVisibleInToc) {
      await page.locator("#s18").scrollIntoViewIfNeeded();
      await page.waitForTimeout(120);
      assert.equal(
        await page.evaluate(() => document.querySelector(".toc-container").scrollTop),
        0,
        "followActive should pause while keyboard focus is visible inside TOC"
      );
    }

    // followActive=false should not auto-scroll or force-expand collapsed branches.
    await page.goto(base + "/?longToc=1&listHeight=Short&followActive=false");
    const branch15 = page.locator(".dg-toc-branch").nth(14);
    await branch15.click();
    assert.equal(await branch15.getAttribute("aria-expanded"), "false");
    await page.evaluate(() => { document.querySelector(".toc-container").scrollTop = 0; });
    await page.mouse.move(10, 10);
    await page.locator("#s15-sub").scrollIntoViewIfNeeded();
    await page.waitForTimeout(120);
    assert.equal(await branch15.getAttribute("aria-expanded"), "false", "followActive=false should not override manual collapse");
    assert.equal(await page.evaluate(() => document.querySelector(".toc-container").scrollTop), 0);

    // 6. Touch context: tapping .dg-toc-branch must NOT freeze followActive, and touch targets are >= 44px.
    const touchContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true
    });
    const touchPage = await touchContext.newPage();
    touchPage.on("pageerror", error => errors.push(error.message));
    await touchPage.goto(base + "/?longToc=1");
    await touchPage.evaluate(() => document.getElementById("page-panel").classList.add("is-open"));
    await touchPage.waitForTimeout(100);

    const touchMetrics = await touchPage.evaluate(() => {
      const btn = document.querySelector(".dg-toc-branch").getBoundingClientRect();
      const link = document.querySelector(".toc-container a").getBoundingClientRect();
      return { btnW: btn.width, btnH: btn.height, linkH: link.height };
    });
    assert(touchMetrics.btnW >= 44 && touchMetrics.btnH >= 44, "Mobile/touch branch target must be >= 44x44");
    assert(touchMetrics.linkH >= 44, "Mobile/touch link height must be >= 44px");

    await touchPage.locator(".dg-toc-branch").first().tap();
    await touchPage.evaluate(() => document.getElementById("page-panel").classList.remove("is-open"));
    await touchPage.locator("#s16").scrollIntoViewIfNeeded();
    await touchPage.waitForTimeout(80);
    // Re-opening mobile bottom sheet should sync scroll to active heading.
    await touchPage.evaluate(() => document.getElementById("page-panel").classList.add("is-open"));
    await touchPage.waitForTimeout(150);
    const mobileSheetScrolled = await touchPage.evaluate(() => {
      const toc = document.querySelector(".toc-container");
      const scroller = document.querySelector(".sidebar-container");
      const panel = document.getElementById("page-panel");
      return toc.scrollTop > 0 || scroller.scrollTop > 0 || panel.scrollTop > 0;
    });
    assert.equal(mobileSheetScrolled, true, "Opening mobile sheet should sync scroll to active heading after touch tap");
    await touchContext.close();

    // 7. Heading Folding + Note Lock integration.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(base + "/?locked=1");
    await page.locator("#nested").scrollIntoViewIfNeeded();
    await page.waitForTimeout(100);
    await page.evaluate(() => {
      const wrap = document.getElementById("fold-wrap");
      wrap.setAttribute("data-dg-fold-hidden", "true");
      wrap.setAttribute("data-dg-fold-owner", "first");
      document.dispatchEvent(new Event("dg:fold-change"));
    });
    await page.waitForTimeout(100);
    assert.equal(
      await page.locator('.toc-container a[href="#first"]').evaluate(el => el.classList.contains("toc-active")),
      true,
      "Folded nested heading should map active highlight to fold owner"
    );
    await page.evaluate(() => {
      document.documentElement.classList.remove("dg-note-locked");
      document.dispatchEvent(new Event("dg:note-unlocked"));
    });
    await page.waitForTimeout(80);

    // 8. Heading depth filtering, empty nested lists, H2-before-H1 stale active clearing,
    //    showTitle=false, collapsible=false, highlightActive=false, Light theme.
    await page.goto(base + "/?detail=" + encodeURIComponent("Main + subheadings") + "&textSize=Large&highlightActive=false&showTitle=false&theme=light");
    assert.equal(await page.locator('.toc-container a[href="#nested"]').isVisible(), false);
    assert.equal(await page.locator('.toc-container a[href="#first"]').isVisible(), true);
    assert.equal(await page.locator(".toc-title-container").isVisible(), false);
    assert.equal(await page.evaluate(() => document.body.style.getPropertyValue("--dg-toc-font-size")), "18px");
    const noHighlightStyles = await page.locator(".toc-container a.toc-active").first().evaluate(el => ({
      bg: getComputedStyle(el).backgroundColor,
      borderLeftColor: getComputedStyle(el).borderLeftColor
    }));
    assert.equal(noHighlightStyles.bg, "rgba(0, 0, 0, 0)");
    assert.equal(noHighlightStyles.borderLeftColor, "rgba(0, 0, 0, 0)");

    // Empty nested <ol> under #first should be hidden when #nested is filtered out.
    const emptyListHidden = await page.evaluate(() => {
      const firstLi = document.querySelector('.toc-container a[href="#first"]').parentElement;
      const nestedOl = firstLi.querySelector(":scope > ol");
      return nestedOl.hidden && getComputedStyle(nestedOl).display === "none";
    });
    assert.equal(emptyListHidden, true, "Empty filtered nested <ol> must be hidden");

    // H2 before H1 under "Main headings" must clear stale .toc-active instead of leaving it on hidden H2.
    await page.goto(base + "/?h2BeforeH1=1&detail=" + encodeURIComponent("Main headings"));
    await page.waitForTimeout(80);
    assert.equal(await page.locator(".toc-container a.toc-active").count(), 0, "Hidden H2 before H1 must not stay .toc-active");

    // collapsible=false renders zero branch buttons and drops collapsible grid column.
    await page.goto(base + "/?collapsible=false");
    assert.equal(await page.locator(".dg-toc-branch").count(), 0);
    assert.equal(await page.locator("#page-panel.dg-toc-collapsible").count(), 0);

    // 9. Narrow 320px viewport with Large text: zero overflow, no orphaned chevron above link.
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(base + "/?textSize=Large&theme=light");
    await page.evaluate(() => document.getElementById("page-panel").classList.add("is-open"));
    await page.waitForTimeout(80);
    const narrowCheck = await page.evaluate(() => {
      const branch = document.querySelector(".dg-toc-branch").getBoundingClientRect();
      const link = document.querySelector('.toc-container a[href="#chapter"]').getBoundingClientRect();
      return {
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        tocOverflow: document.querySelector(".toc-container").scrollWidth > document.querySelector(".toc-container").clientWidth + 1,
        maxHeight: getComputedStyle(document.querySelector(".toc-container")).maxHeight,
        sameRow: Math.abs(branch.top - link.top) < 12,
        besideChevron: link.left >= branch.right - 1
      };
    });
    assert.equal(narrowCheck.overflow, false, "No horizontal overflow at 320px");
    assert.equal(narrowCheck.tocOverflow, false, "No horizontal overflow inside TOC at 320px");
    assert.equal(narrowCheck.maxHeight, "none", "Mobile bottom sheet should not apply desktop max-height");
    assert.equal(narrowCheck.sameRow, true, "Heading link must stay beside chevron at 320px");
    assert.equal(narrowCheck.besideChevron, true, "Heading link must not drop under chevron at 320px");

    // 10. Responsive overflow sweep across 1600, 1100, 430, 390.
    for (const width of [1600, 1100, 430, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await page.waitForTimeout(60);
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
        false,
        "Horizontal overflow at " + width
      );
    }

    // 11. Observer / listener / rAF teardown via dgTocDestroy() and detached DOM.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(base);
    const teardownOk = await page.evaluate(() => {
      const toc = document.querySelector(".toc-container");
      if (typeof toc.dgTocDestroy !== "function") return false;
      toc.dgTocDestroy();
      return !toc.dgConfigured && toc.dgTocDestroy === undefined;
    });
    assert.equal(teardownOk, true, "dgTocDestroy() should clean up state cleanly");

    // 12. Note without TOC exits cleanly with zero errors.
    await page.goto(base + "/?noToc=1");
    assert.equal(await page.locator(".dg-toc-branch").count(), 0);

    assert.deepEqual(errors, [], "Unexpected console or page errors");
    await context.close();
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
