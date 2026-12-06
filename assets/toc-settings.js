(function () {
  "use strict";

  var hasOwn = Object.prototype.hasOwnProperty;

  function readConfig() {
    var raw = null;
    var node = document.getElementById("dg-toc-settings");
    if (node && node.textContent) {
      try {
        raw = JSON.parse(node.textContent);
      } catch (_) {
        raw = null;
      }
    }
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      if (window.DG_TOC_SETTINGS && typeof window.DG_TOC_SETTINGS === "object" && !Array.isArray(window.DG_TOC_SETTINGS)) {
        raw = window.DG_TOC_SETTINGS;
      } else {
        raw = {};
      }
    }
    return Object.assign({}, raw);
  }

  function hasNumericOption(config, key) {
    if (!hasOwn.call(config, key)) return false;
    var value = config[key];
    if (value === null || value === undefined || value === "") return false;
    return Number.isFinite(Number(value));
  }

  function createChevronIcon() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("class", "dg-toc-chevron");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "14");
    svg.setAttribute("height", "14");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    var path = document.createElementNS(ns, "path");
    path.setAttribute("d", "m6 9 6 6 6-6");
    svg.appendChild(path);
    return svg;
  }

  function boot() {
    var toc = document.querySelector("#page-panel .toc-container");
    var panel = document.getElementById("page-panel");
    if (!toc || !panel || toc.dgConfigured) return;
    toc.dgConfigured = true;

    var config = readConfig();
    var presets = {
      fontSize: { key: "textSize", values: { Small: 13, Medium: 15, Large: 18 } },
      buffer: { key: "noteSpacing", values: { Narrow: 10, Comfortable: 20, Wide: 36 } },
      itemSpacing: { key: "headingSpacing", values: { Compact: 2, Comfortable: 5, Spacious: 8 } },
      maxHeight: { key: "listHeight", values: { Short: 45, Medium: 70, Tall: 85 } }
    };
    Object.keys(presets).forEach(function (key) {
      var preset = presets[key];
      var chosen = config[preset.key];
      if (typeof chosen === "string" && hasOwn.call(preset.values, chosen)) {
        config[key] = preset.values[chosen];
      }
    });

    function number(key, fallback, min, max) {
      var value = hasOwn.call(config, key) ? Number(config[key]) : NaN;
      return Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
    }

    // Garden defaults live on body, so root variables would be shadowed.
    var root = document.body.style;
    var itemPaddingY = number("itemSpacing", 5, 0, 20);
    var itemGap = Math.max(0, Math.round(itemPaddingY / 2));
    root.setProperty("--dg-toc-buffer", number("buffer", 20, 0, 80) + "px");
    root.setProperty("--dg-toc-font-size", number("fontSize", 15, 10, 28) + "px");
    root.setProperty("--dg-toc-item-py", itemPaddingY + "px");
    root.setProperty("--dg-toc-item-gap", itemGap + "px");
    root.setProperty("--dg-toc-item-padding", itemPaddingY + "px 0");
    root.setProperty("--dg-toc-max-height", number("maxHeight", 70, 20, 90) + "vh");
    if (hasNumericOption(config, "lineHeight")) {
      root.setProperty("--dg-toc-line-height", String(number("lineHeight", 1.5, 1, 2.5)));
    }
    if (hasNumericOption(config, "indent")) {
      root.setProperty("--dg-toc-indent", number("indent", 16, 0, 40) + "px");
    }

    function syncDesktop() {
      panel.classList.toggle("dg-toc-desktop", getComputedStyle(panel).flexDirection !== "column");
    }

    // Compute desktop state synchronously before revealing configured styles to avoid a 1-frame shift.
    syncDesktop();
    panel.classList.add("dg-toc-configured");
    panel.classList.toggle("dg-toc-hide-title", config.showTitle === false);
    panel.classList.toggle("dg-toc-no-highlight", config.highlightActive === false);

    var headings = [];
    toc.querySelectorAll('a[href^="#"]').forEach(function (link) {
      var id;
      try {
        id = decodeURIComponent(link.hash.slice(1));
      } catch (_) {
        return;
      }
      var heading = document.getElementById(id);
      if (!heading || !/^H[1-6]$/.test(heading.tagName)) return;
      headings.push({ link: link, level: Number(heading.tagName.slice(1)), target: heading });
    });

    var firstLevel = headings.length
      ? Math.min.apply(null, headings.map(function (heading) { return heading.level; }))
      : 1;
    var depth = config.detail === "Main headings"
      ? firstLevel
      : config.detail === "Main + subheadings"
        ? firstLevel + 1
        : 6;

    headings.forEach(function (heading) {
      heading.link.hidden = heading.level > depth;
    });

    var controller = new AbortController();
    var signal = controller.signal;
    var branches = [];

    toc.querySelectorAll("li").forEach(function (item) {
      var children = item.querySelector(":scope > ol, :scope > ul");
      if (!children) return;
      var hasVisibleDescendant = Boolean(children.querySelector("a:not([hidden])"));
      if (!hasVisibleDescendant) {
        children.hidden = true;
        return;
      }
      if (config.collapsible === false) return;
      var link = item.querySelector(":scope > a");
      if (!link || link.hidden) return;

      var button = document.createElement("button");
      button.type = "button";
      button.className = "dg-toc-branch";
      button.setAttribute("aria-label", "Toggle subheadings under " + link.textContent.trim());
      button.setAttribute("aria-expanded", "true");
      button.appendChild(createChevronIcon());
      item.insertBefore(button, link);

      function expand(open) {
        children.hidden = !open;
        button.setAttribute("aria-expanded", String(open));
      }

      button.addEventListener("click", function () {
        expand(children.hidden);
      }, { signal: signal });

      branches.push({ children: children, expand: expand });
    });

    panel.classList.toggle("dg-toc-collapsible", branches.length > 0);

    var finePointerMedia = typeof window.matchMedia === "function"
      ? window.matchMedia("(hover: hover) and (pointer: fine)")
      : null;

    function isFollowPaused() {
      if (finePointerMedia && finePointerMedia.matches && toc.matches(":hover")) {
        return true;
      }
      try {
        if (toc.querySelector(":focus-visible")) return true;
      } catch (_) {
        // Ignore engines that do not support :focus-visible in querySelector.
      }
      return false;
    }

    function getScrollContainer() {
      if (toc.scrollHeight > toc.clientHeight + 1) return toc;
      var sidebarContainer = panel.querySelector(".sidebar-container");
      if (sidebarContainer && sidebarContainer.scrollHeight > sidebarContainer.clientHeight + 1) {
        return sidebarContainer;
      }
      if (panel.scrollHeight > panel.clientHeight + 1) return panel;
      return toc;
    }

    var rafId = 0;
    var destroyed = false;
    var lastActive = null;
    var forceFollow = false;
    var tocObserver;
    var panelObserver;

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (tocObserver) tocObserver.disconnect();
      if (panelObserver) panelObserver.disconnect();
      controller.abort();
      delete toc.dgConfigured;
      delete toc.dgTocDestroy;
    }

    function applyActiveClass(targetHeading) {
      var changed = false;
      headings.forEach(function (heading) {
        var shouldBeActive = heading === targetHeading;
        if (heading.link.classList.contains("toc-active") !== shouldBeActive) {
          heading.link.classList.toggle("toc-active", shouldBeActive);
          changed = true;
        }
      });
      if (changed && tocObserver) {
        tocObserver.takeRecords();
      }
    }

    function updateActive() {
      rafId = 0;
      if (destroyed || !toc.isConnected || !panel.isConnected) {
        destroy();
        return;
      }
      syncDesktop();

      var shouldForceFollow = forceFollow;
      forceFollow = false;

      var current = headings.find(function (heading) {
        return heading.link.classList.contains("toc-active");
      });
      if (!current) {
        lastActive = null;
        return;
      }

      var owner = current.target.closest("[data-dg-fold-hidden]");
      while (owner) {
        var ancestor = document.getElementById(owner.getAttribute("data-dg-fold-owner"));
        var match = headings.find(function (heading) { return heading.target === ancestor; });
        if (!match) break;
        current = match;
        owner = ancestor.closest("[data-dg-fold-hidden]");
      }

      if (current.link.hidden) {
        var previous = headings
          .slice(0, headings.indexOf(current) + 1)
          .filter(function (heading) { return !heading.link.hidden; });
        current = previous[previous.length - 1] || null;
      }

      if (!current) {
        applyActiveClass(null);
        lastActive = null;
        return;
      }

      applyActiveClass(current);

      if ((current !== lastActive || shouldForceFollow) && !document.documentElement.classList.contains("dg-note-locked")) {
        if (config.followActive !== false) {
          branches.forEach(function (branch) {
            if (branch.children.contains(current.link)) branch.expand(true);
          });
          if (!isFollowPaused()) {
            var scroller = getScrollContainer();
            var box = current.link.getBoundingClientRect();
            var viewport = scroller.getBoundingClientRect();
            if (viewport.height > 0 && (box.top < viewport.top || box.bottom > viewport.bottom)) {
              scroller.scrollTop += box.top - viewport.top - scroller.clientHeight / 3;
            }
          }
        }
        lastActive = current;
      }
    }

    function scheduleActive(force) {
      if (destroyed || !toc.isConnected || !panel.isConnected) {
        destroy();
        return;
      }
      if (force === true) forceFollow = true;
      if (rafId) return;
      rafId = window.requestAnimationFrame(updateActive);
    }

    // Core owns scroll tracking. Observe its class changes and map filtered/folded targets.
    tocObserver = new MutationObserver(function () {
      scheduleActive(false);
    });
    tocObserver.observe(toc, { subtree: true, attributes: true, attributeFilter: ["class"] });

    var wasSheetOpen = panel.classList.contains("is-open");
    panelObserver = new MutationObserver(function () {
      var isSheetOpen = panel.classList.contains("is-open");
      if (isSheetOpen && !wasSheetOpen) {
        scheduleActive(true);
      }
      wasSheetOpen = isSheetOpen;
    });
    panelObserver.observe(panel, { attributes: true, attributeFilter: ["class"] });

    window.addEventListener("resize", function () { scheduleActive(false); }, { passive: true, signal: signal });
    document.addEventListener("dg:note-unlocked", function () { scheduleActive(true); }, { signal: signal });
    document.addEventListener("dg:fold-change", function () { scheduleActive(false); }, { signal: signal });

    toc.dgTocDestroy = destroy;
    scheduleActive(false);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
