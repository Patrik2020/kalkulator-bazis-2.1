(function () {
  if (window.KB_SITE_UI_LOADED) return;
  window.KB_SITE_UI_LOADED = true;

  const data = window.KB_DATA || { categories: [], calculators: [] };

  const normalizeText = (text) =>
    text
      .toString()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const escapeHtml = (value) =>
    (value ?? "")
      .toString()
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  const escapeAttribute = escapeHtml;

  const safeClassName = (value) =>
    (value ?? "")
      .toString()
      .split(/\s+/)
      .filter((token) => /^[a-z0-9_-]+$/i.test(token))
      .join(" ");

  const toPublicPath = (value) => {
    const original = (value ?? "").toString();
    const match = original.match(/^([^?#]*)([?#][\s\S]*)?$/);
    if (!match) return original;
    let route = match[1];
    if (/^index\.html$/i.test(route)) route = "./";
    else if (/\/index\.html$/i.test(route)) route = route.replace(/index\.html$/i, "");
    else route = route.replace(/\.html$/i, "");
    return `${route}${match[2] || ""}`;
  };

  const normalizeRoute = (value) =>
    decodeURIComponent((value ?? "").toString().split(/[?#]/, 1)[0])
      .replace(/\\/g, "/")
      .replace(/\.html$/i, "")
      .replace(/^\/+|\/+$/g, "");

  const pathMatchesRoute = (currentPath, route) => {
    const current = normalizeRoute(currentPath);
    const expected = normalizeRoute(route);
    return Boolean(expected) && (current === expected || current.endsWith(`/${expected}`));
  };

  const safeInternalPath = (value) => {
    const path = (value ?? "").toString().trim().replace(/^\/+/, "");

    if (
      !path ||
      path.includes("..") ||
      /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i.test(path)
    ) {
      return "#";
    }

    return path;
  };

  const buildInternalHref = (basePath, value) => {
    const path = safeInternalPath(toPublicPath(value));
    return path === "#" ? "#" : `${basePath}${path}`;
  };

  const safeExternalUrl = (value, allowedHosts) => {
    try {
      const url = new URL((value ?? "").toString());
      return allowedHosts.includes(url.hostname) ? url.href : "#";
    } catch (error) {
      return "#";
    }
  };

  const getBasePath = () =>
    window.location.pathname.includes("/kalkulatorok/") ? "../" : "";

  const getCategory = (id) =>
    data.categories.find((category) => category.id === id);

  const hasConsent = (category) => {
    const manager = window.KB_CONSENT_MANAGER;

    if (!manager?.isReady || typeof manager.hasConsent !== "function") {
      return false;
    }

    return Boolean(manager.hasConsent(category));
  };

  const categorySearchAliases = {
    penzugyi: "penz ber fizetes adozas megtakaritas befektetes hitel bank",
    epitoipari: "epitoanyag epitkezes felujitas anyagszukseglet burkolas falazas",
    egeszseg: "eletmod taplalkozas edzes testsuly szervezet",
    mindennapi: "hetkoznapi vasarlas munka datum szamla haztartas",
    auto: "jarmu utazas tankolas benzin dizel fenntartas",
    atvaltok: "mertekegyseg valtas konverter fizika technika",
  };

  const getCalculatorSearchText = (calculator) => {
    const category = getCategory(calculator.category);
    const dictionary = window.KB_SUPPORT_PAGE_LOCALE?.dictionary || {};
    const translated = [calculator.title, calculator.description, category?.title, category?.shortTitle]
      .flatMap(text => dictionary[text] || []);

    return normalizeText(
      [
        ...translated,
        calculator.title,
        calculator.description,
        calculator.keywords,
        category ? category.title : "",
        category ? category.shortTitle : "",
        categorySearchAliases[calculator.category] || "",
      ].join(" ")
    );
  };

  const trackEvent = (eventName, params = {}) => {
    if (hasConsent("analytics") && typeof window.gtag === "function") {
      window.gtag("event", eventName, params);
    }
  };

  window.KB_TRACK_EVENT = trackEvent;

  const calculatorCard = (calculator, basePath, headingLevel = 3) => {
    const category = getCategory(calculator.category);
    const cardClass = category ? safeClassName(category.cardClass) : "";
    const headingTag = headingLevel === 2 ? "h2" : "h3";

    return `
      <a class="card card-link calculator-card ${cardClass}" href="${escapeAttribute(buildInternalHref(basePath, calculator.url))}">
        <${headingTag}>${escapeHtml(calculator.title)}</${headingTag}>
        <p>${escapeHtml(calculator.description)}</p>
      </a>
    `;
  };

  const categoryCard = (category, basePath) => `
    <a href="${escapeAttribute(buildInternalHref(basePath, category.url))}" class="card card-link ${safeClassName(category.cardClass)}">
      <h3>${escapeHtml(category.title)}</h3>
      <p>${escapeHtml(category.description)}</p>
    </a>
  `;

  const updateAdSlotState = (target, adElement) => {
    if (!target || !adElement) return;

    const adStatus = adElement.getAttribute("data-ad-status");
    const hasIframe = Boolean(adElement.querySelector("iframe"));

    if (adStatus === "filled" || (hasIframe && adElement.offsetHeight > 0)) {
      target.dataset.adState = "filled";
      return;
    }

    if (adStatus === "unfilled") {
      target.innerHTML = "";
      target.dataset.adState = "empty";
    }
  };

  const observeAdSlot = (target, adElement) => {
    if (!target || !adElement || target.dataset.adObserved === "true") return;

    target.dataset.adObserved = "true";

    const observer = new MutationObserver(() => {
      updateAdSlotState(target, adElement);

      if (["filled", "empty", "error"].includes(target.dataset.adState)) {
        observer.disconnect();
        delete target.dataset.adObserved;
      }
    });

    observer.observe(adElement, {
      attributes: true,
      childList: true,
      subtree: true,
      attributeFilter: ["data-ad-status", "data-adsbygoogle-status", "style"],
    });

    window.setTimeout(() => {
      updateAdSlotState(target, adElement);

      if (target.dataset.adState !== "filled") {
        target.innerHTML = "";
        target.dataset.adState = "empty";
      }

      observer.disconnect();
      delete target.dataset.adObserved;
    }, 4500);
  };

  const renderAdSlot = (target) => {
    // The shared publisher controller owns all three placements in manual mode.
    if (window.KB_GLOBAL_HEAD_CONFIG?.adsensePolicy?.placementMode === "manual") return;
    // KB_ADSENSE_SLOT_GUARD_V2
    if (!target || !data.adsense) return;
    if (window.KB_ADSENSE_ELIGIBLE === false) {
      target.innerHTML = "";
      target.dataset.adState = "excluded";
      return;
    }
    if (window.KB_ADSENSE_CAN_REQUEST !== true) {
      target.innerHTML = "";
      target.dataset.adState = "waiting-consent";
      return;
    }
    const adClient = /^ca-pub-\d+$/.test(data.adsense.client || "")
      ? data.adsense.client
      : "";
    const adSlot = /^\d+$/.test(data.adsense.slot || "") ? data.adsense.slot : "";

    if (!adClient || !adSlot) return;

    if (window.KB_ADSENSE_CAN_REQUEST !== true) {
      target.innerHTML = "";
      target.dataset.adState = "waiting-consent";
      return;
    }

    if (target.dataset.adState === "filled" || target.dataset.adState === "pending") return;

    let adElement = target.querySelector("ins.adsbygoogle");

    if (!adElement) {
      target.innerHTML = `
        <ins
          class="adsbygoogle"
          style="display: block"
          data-ad-client="${escapeAttribute(adClient)}"
          data-ad-slot="${escapeAttribute(adSlot)}"
          data-ad-format="auto"
          data-full-width-responsive="true"
        ></ins>
      `;
      adElement = target.querySelector("ins.adsbygoogle");
    }

    if (!adElement) return;

    updateAdSlotState(target, adElement);
    if (target.dataset.adState === "filled") {
      return;
    }

    target.dataset.adState = "pending";
    observeAdSlot(target, adElement);

    loadAdSenseScript(() => {
      if (target.dataset.adState === "filled") return;

      updateAdSlotState(target, adElement);
      if (target.dataset.adState === "filled") {
        return;
      }

      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        target.dataset.adState = "pending";
        observeAdSlot(target, adElement);
      } catch (error) {
        if (
          error &&
          error.message &&
          error.message.includes("All 'ins' elements in the DOM")
        ) {
          updateAdSlotState(target, adElement);
          return;
        }

        target.innerHTML = "";
        target.dataset.adState = "error";
      }
    });
  };

  const loadAdSenseScript = (callback) => {
    if (window.KB_ADSENSE_ELIGIBLE === false || window.KB_ADSENSE_CAN_REQUEST !== true) return;

    const adClient = /^ca-pub-\d+$/.test(data.adsense?.client || "")
      ? data.adsense.client
      : "";
    if (!adClient) return;

    const src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adClient)}`;
    const existing = document.querySelector(`script[src="${src}"]`);

    if (existing) {
      if (callback) {
        if (window.adsbygoogle) {
          callback();
        } else {
          existing.addEventListener("load", callback, { once: true });
        }
      }
      return;
    }

    const script = document.createElement("script");
    script.async = true;
    script.src = src;
    script.crossOrigin = "anonymous";

    if (callback) {
      script.addEventListener("load", callback, { once: true });
    }

    document.head.appendChild(script);
  };

  const renderWiseBanner = (target) => {
    if (!target || !data.wise) return;
    const wiseUrl = safeExternalUrl(data.wise.url, ["wise.prf.hn"]);
    const wiseImage = safeExternalUrl(data.wise.image, ["wise-creative.prf.hn"]);

    if (wiseUrl === "#") return;

    if (!hasConsent("ads") || wiseImage === "#") {
      target.innerHTML = `
        <a class="wise-banner" href="${escapeAttribute(wiseUrl)}" rel="sponsored noopener noreferrer" target="_blank">
          <span>
            <strong>Nemzetközi pénzügyekhez Wise</strong>
            <small>Deviza, utalás és külföldi pénzkezelés egyszerűbben. Külső partnerlink, a bannerkép csak marketing-hozzájárulás után tölt be.</small>
          </span>
        </a>
      `;
      return;
    }

    target.innerHTML = `
      <a class="wise-banner" href="${escapeAttribute(wiseUrl)}" rel="sponsored noopener noreferrer" target="_blank">
        <span>
          <strong>Nemzetközi pénzügyekhez Wise</strong>
          <small>Deviza, utalás és külföldi pénzkezelés egyszerűbben.</small>
        </span>
        <span class="wise-banner-media">
          <img src="${escapeAttribute(wiseImage)}" alt="Wise partner ajánlat" width="728" height="90" loading="lazy" />
        </span>
      </a>
    `;
  };

  const renderGlobalSearch = () => {
    const input = document.getElementById("calculatorSearch");
    const results = document.getElementById("calculatorSearchResults");

    if (!input || !results) return;

    const basePath = getBasePath();
    const submit = document.getElementById("heroSearchSubmit");
    const translate = (text) => {
      const language = document.documentElement.dataset.language;
      if (!submit || (language !== "en" && language !== "de")) return text;
      const key = String(text || "").replace(/\s+/gu, " ").trim();
      return window.KB_SUPPORT_PAGE_LOCALE?.dictionary?.[key]?.[language === "de" ? 1 : 0] || text;
    };
    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", results.id);
    input.setAttribute("aria-expanded", "false");
    let activeIndex = -1;

    const closeResults = () => {
      results.innerHTML = "";
      results.classList.remove("is-visible");
      input.setAttribute("aria-expanded", "false");
      input.removeAttribute("aria-activedescendant");
      activeIndex = -1;
    };

    const scoreCalculator = (calculator, query, queryTokens) => {
      const title = normalizeText(calculator.title);
      const description = normalizeText(calculator.description);
      const keywords = normalizeText(calculator.keywords || "");
      const searchText = getCalculatorSearchText(calculator);

      if (!queryTokens.every((token) => searchText.includes(token))) return 0;

      let score = 20;
      if (title === query) score += 120;
      else if (title.startsWith(query)) score += 90;
      else if (title.includes(query)) score += 65;
      if (keywords.includes(query)) score += 35;
      if (description.includes(query)) score += 20;
      if (calculator.popular) score += 4;
      return score;
    };

    const setActiveResult = (index) => {
      const links = [...results.querySelectorAll(".search-result")];
      if (!links.length) return;

      activeIndex = Math.max(0, Math.min(index, links.length - 1));
      links.forEach((link, linkIndex) => {
        const isActive = linkIndex === activeIndex;
        link.classList.toggle("is-active", isActive);
        link.setAttribute("aria-selected", String(isActive));
      });
      input.setAttribute("aria-activedescendant", links[activeIndex].id);
      links[activeIndex].scrollIntoView({ block: "nearest" });
    };

    const renderResults = () => {
      const query = normalizeText(input.value.trim());

      if (!query) {
        closeResults();
        return;
      }

      const queryTokens = query.split(/\s+/).filter((token) => token.length >= 2);
      activeIndex = -1;
      input.removeAttribute("aria-activedescendant");
      if (!queryTokens.length) {
        results.removeAttribute("role");
        results.innerHTML = '<p class="search-empty" role="status">Írj be legalább két karaktert.</p>';
        results.classList.add("is-visible");
        input.setAttribute("aria-expanded", "false");
        return;
      }

      const visibleMatches = data.calculators
        .filter((calculator) => !calculator.hidden)
        .map((calculator) => ({
          calculator,
          score: scoreCalculator(calculator, query, queryTokens),
        }))
        .filter((item) => item.score > 0)
        .sort(
          (a, b) =>
            b.score - a.score ||
            a.calculator.title.localeCompare(b.calculator.title, "hu")
        )
        .slice(0, 10)
        .map((item) => item.calculator);

      if (query.length >= 2 && input.dataset.lastTrackedQuery !== query) {
        input.dataset.lastTrackedQuery = query;
        trackEvent("calculator_search", {
          search_term: input.value.trim(),
          results: visibleMatches.length,
          context: document.querySelector(".not-found-page") ? "404" : "site",
        });
      }

      results.classList.add("is-visible");
      input.setAttribute("aria-expanded", String(visibleMatches.length > 0));

      if (!visibleMatches.length) {
        results.removeAttribute("role");
        results.innerHTML =
          '<p class="search-empty" role="status">Nincs találat. Próbálj másik kifejezést vagy válassz kategóriát.</p>';
        return;
      }

      results.setAttribute("role", "listbox");
      results.innerHTML = visibleMatches
        .map((calculator, index) => {
          const category = getCategory(calculator.category);

          return `
            <a class="search-result" id="calculatorSearchResult${index}" role="option" aria-selected="false" tabindex="-1" href="${escapeAttribute(buildInternalHref(basePath, calculator.url))}">
              <span>
                <strong>${escapeHtml(translate(calculator.title))}</strong>
                <small>${escapeHtml(translate(calculator.description))}</small>
              </span>
              <em>${escapeHtml(translate(category ? category.shortTitle : "Kalkulátor"))}</em>
            </a>
          `;
        })
        .join("");
    };

    const selectedLink = (links) => links[Math.max(0, activeIndex)];

    input.addEventListener("input", renderResults);
    if (submit) {
      document.addEventListener("kb:language-changed", renderResults);
      submit.addEventListener("click", () => {
        const links = results.querySelectorAll(".search-result");
        const selected = selectedLink(links);
        if (selected) selected.click();
        else {
          input.focus();
          renderResults();
        }
      });
    }

    input.addEventListener("keydown", (event) => {
      if (event.isComposing) return;
      const links = [...results.querySelectorAll(".search-result")];

      if (event.key === "ArrowDown" && links.length) {
        event.preventDefault();
        setActiveResult(activeIndex + 1);
      } else if (event.key === "ArrowUp" && links.length) {
        event.preventDefault();
        setActiveResult(activeIndex <= 0 ? links.length - 1 : activeIndex - 1);
      } else if (event.key === "Enter" && links.length) {
        event.preventDefault();
        selectedLink(links).click();
      } else if (event.key === "Escape" && results.classList.contains("is-visible")) {
        event.preventDefault();
        closeResults();
      }
    });

    document.addEventListener("click", (event) => {
      if (!event.target.closest(submit ? ".hero-search" : ".search-box")) closeResults();
    });
  };

  const bindSingleAccordions = () => {
    document.querySelectorAll(".faq-list").forEach((group) => {
      const details = [...group.querySelectorAll(":scope > details")];

      details.forEach((item) => {
        item.addEventListener("toggle", () => {
          if (!item.open) return;
          details.forEach((other) => {
            if (other !== item) other.open = false;
          });
        });
      });
    });
  };

  const renderHomePage = () => {
    const categoryGrid = document.querySelector("[data-render='home-categories']");
    const popularGrid = document.querySelector("[data-render='popular-calculators']");
    const basePath = getBasePath();

    if (categoryGrid && !categoryGrid.querySelector(":scope > a")) {
      categoryGrid.innerHTML = data.categories
        .map((category) => categoryCard(category, basePath))
        .join("");
    }

    if (popularGrid && !popularGrid.querySelector(":scope > a")) {
      popularGrid.innerHTML = data.calculators
        .filter((calculator) => calculator.popular && !calculator.hidden)
        .map((calculator) => calculatorCard(calculator, basePath))
        .join("");
    }
  };

  const renderCategoryPage = () => {
    const page = document.querySelector("[data-category-page]");

    if (!page) return;

    const categoryId = page.dataset.categoryPage;
    const category = getCategory(categoryId);
    const grid = document.querySelector("[data-render='category-calculators']");
    const intro = document.querySelector("[data-render='category-intro']");
    const seo = document.querySelector("[data-render='category-seo']");
    const basePath = getBasePath();

    if (!category) return;

    if (intro && !intro.querySelector("h1")) {
      intro.innerHTML = `
        <h1>${escapeHtml(category.title)}</h1>
        <p>${escapeHtml(category.description)}</p>
      `;
    }

    if (grid && !grid.querySelector(":scope > .calculator-card")) {
      grid.innerHTML = data.calculators
        .filter((calculator) => calculator.category === categoryId && !calculator.hidden)
        .map((calculator) => calculatorCard(calculator, basePath, 2))
        .join("");
    }

    if (seo && !seo.querySelector(".faq-list")) {
      seo.innerHTML = `
        <h2>${escapeHtml(category.title)} egy helyen</h2>
        <p>${escapeHtml(category.seo)}</p>
        <p>A kalkulátorok mobilon is gyorsan használhatók, a számításokhoz csak a legfontosabb adatokat kell megadnod.</p>
      `;
    }
  };

  const renderBreadcrumb = () => {
    const main = document.querySelector("main");
    if (!main || main.querySelector(".breadcrumb")) return;
    const fallbackBreadcrumb = main.querySelector(":scope > .kb-breadcrumb");

    const currentPath = window.location.pathname.replace(/\\/g, "/");
    const calculator = data.calculators.find((item) => pathMatchesRoute(currentPath, item.url));
    const categoryPage = document.querySelector("[data-category-page]");
    const category = calculator
      ? getCategory(calculator.category)
      : categoryPage
        ? getCategory(categoryPage.dataset.categoryPage)
        : null;

    if (!calculator && !category) return;

    const basePath = getBasePath();
    const items = [
      `<a href="${escapeAttribute(buildInternalHref(basePath, "index.html"))}">Főoldal</a>`,
      calculator
        ? `<a href="${escapeAttribute(buildInternalHref(basePath, category.url))}">${escapeHtml(category.shortTitle)}</a>`
        : `<span aria-current="page">${escapeHtml(category.shortTitle)}</span>`,
    ];

    if (calculator) {
      items.push(`<span aria-current="page">${escapeHtml(calculator.title)}</span>`);
    }

    const nav = document.createElement("nav");
    nav.className = calculator ? "breadcrumb kb-breadcrumb" : "breadcrumb";
    nav.setAttribute("aria-label", "Morzsamenü");
    nav.innerHTML = `<ol>${items.map((item) => `<li>${item}</li>`).join("")}</ol>`;
    if (fallbackBreadcrumb) fallbackBreadcrumb.replaceWith(nav);
    else main.prepend(nav);
  };

  const renderRelatedCalculators = () => {
    const currentPath = window.location.pathname.replace(/\\/g, "/");
    const current = data.calculators.find((calculator) =>
      pathMatchesRoute(currentPath, calculator.url)
    );

    if (!current) return;

    let target = document.querySelector("[data-render='related-calculators']");
    const main = document.querySelector("main");

    const hasRelatedCalculatorSection = [...(main?.querySelectorAll("h2, h3") || [])].some(
      (heading) => normalizeText(heading.textContent).includes("kapcsolodo kalkulator")
    );
    if (hasRelatedCalculatorSection) return;

    if (!target && main) {
      target = document.createElement("div");
      target.dataset.render = "related-calculators";
      main.appendChild(target);
    }

    const basePath = getBasePath();
    const related = (current.related || [])
      .map((url) => data.calculators.find((calculator) => calculator.url === url))
      .filter((calculator) => calculator && !calculator.hidden)
      .slice(0, 3);

    if (!related.length) return;

    target.innerHTML = `
      <section class="related-section">
        <h2>Kapcsolódó kalkulátorok</h2>
        <div class="category-grid">
          ${related.map((calculator) => calculatorCard(calculator, basePath)).join("")}
        </div>
      </section>
    `;
  };

  const renderCalculatorPageExtras = () => {
    const currentPath = window.location.pathname.replace(/\\/g, "/");
    const current = data.calculators.find((calculator) =>
      pathMatchesRoute(currentPath, calculator.url)
    );
    const main = document.querySelector("main");

    if (!current || !main) return;

    if (window.KB_GLOBAL_HEAD_CONFIG?.adsensePolicy?.placementMode !== "manual"
      && !document.querySelector("[data-render='calculator-ad-slot']")) {
      const adSection = document.createElement("section");
      adSection.className = "ad-section";
      adSection.dataset.render = "calculator-ad-slot";
      main.appendChild(adSection);
      renderAdSlot(adSection);
    }

    if (
      ["penzugyi", "atvaltok"].includes(current.category) &&
      !document.querySelector("[data-render='calculator-wise-banner']")
    ) {
      const wiseSection = document.createElement("section");
      wiseSection.dataset.render = "calculator-wise-banner";
      main.appendChild(wiseSection);
      renderWiseBanner(wiseSection);
    }
  };

  const renderReliabilityNote = () => {
    const currentPath = window.location.pathname.replace(/\\/g, "/");
    const current = data.calculators.find((calculator) =>
      pathMatchesRoute(currentPath, calculator.url)
    );
    const main = document.querySelector("main");

    if (!current || !main || main.querySelector(".reliability-note")) return;

    const messages = {
      penzugyi:
        "Az eredmény tájékoztató becslés, nem pénzügyi, befektetési vagy adótanács, hitelajánlat vagy garantált eredmény. Döntés előtt ellenőrizd az aktuális feltételeket és szükség esetén kérj szakértői segítséget.",
      egeszseg:
        "Az eredmény általános tájékoztatást ad, nem diagnózis és nem helyettesít orvosi vizsgálatot vagy személyre szabott kezelési javaslatot.",
      epitoipari:
        "Az eredmény a megadott méretek és anyagjellemzők alapján készült becslés. Beszerzés előtt ellenőrizd a gyártói kiadósságot, a helyszíni adottságokat és a szükséges ráhagyást.",
      auto:
        "Az eredmény a megadott fogyasztási, ár- és útadatokból készülő becslés. A tényleges értéket a vezetési körülmények, a jármű állapota és a díjak változása is módosíthatja.",
      atvaltok:
        "Az átváltás a megadott érték és a kalkulátorban használt mértékegység-kapcsolat alapján készül.",
      mindennapi:
        "Az eredmény a megadott adatok és az oldalon bemutatott számítási logika alapján készül.",
    };
    const canonicalUrl =
      document.querySelector('link[rel="canonical"]')?.href || window.location.href;
    const subject = encodeURIComponent(`Hibabejelentés – ${current.title}`);
    const body = encodeURIComponent(
      `Kalkulátor: ${current.title}\nOldal: ${canonicalUrl}\n\nA hiba rövid leírása:\n`
    );
    const reportHref = `mailto:kalkulatorbazis@gmail.com?subject=${subject}&body=${body}`;
    const basePath = getBasePath();
    const section = document.createElement("section");
    section.className = "reliability-note";
    section.innerHTML = `
      <div>
        <h2>Hitelesség és számítási korlátok</h2>
        <p>${escapeHtml(messages[current.category] || messages.mindennapi)}</p>
      </div>
      <div class="reliability-actions">
        <a href="${escapeAttribute(buildInternalHref(basePath, "atlathatosag-es-minoseg.html"))}">A számítások módszertana és minőségbiztosítása</a>
        <a href="${escapeAttribute(reportHref)}">Hibát találtál? Jelezd nekünk.</a>
      </div>
    `;
    main.appendChild(section);
  };

  const bindTrackingEvents = () => {
    document.addEventListener("click", (event) => {
      const calculatorLink = event.target.closest(".calculator-card");
      const categoryLink = event.target.closest("[data-render='home-categories'] a, nav a");

      if (calculatorLink) {
        trackEvent("calculator_click", {
          link_url: calculatorLink.getAttribute("href"),
          link_text: calculatorLink.textContent.trim().slice(0, 80),
        });
      }

      if (categoryLink) {
        trackEvent("category_click", {
          link_url: categoryLink.getAttribute("href"),
          link_text: categoryLink.textContent.trim().slice(0, 80),
        });
      }


    });

    const calculator = document.querySelector(".card-calculator");

    if (calculator) {
      calculator.addEventListener(
        "input",
        () => {
          trackEvent("calculator_start", {
            path: window.location.pathname,
          });
        },
        { once: true }
      );
    }
  };

  const setStructuredData = (payload) => {
    const existing = document.getElementById("kb-structured-data");
    const script = existing || document.createElement("script");

    script.id = "kb-structured-data";
    script.type = "application/ld+json";
    script.textContent = JSON.stringify(payload);

    if (!existing) {
      document.head.appendChild(script);
    }
  };

  const renderStructuredData = () => {
    const siteOrigin = "https://kalkulatorbazis.hu";
    const canonicalUrl =
      document.querySelector('link[rel="canonical"]')?.href || window.location.href;
    const path = window.location.pathname.replace(/\\/g, "/");
    const currentCalculator = data.calculators.find((calculator) =>
      pathMatchesRoute(path, calculator.url)
    );
    const categoryPage = document.querySelector("[data-category-page]");
    const visibleFaq = [...document.querySelectorAll(".faq-list > details")]
      .map((details) => ({
        question: details.querySelector("summary")?.textContent.trim() || "",
        answer: [...details.children]
          .filter((child) => child.tagName !== "SUMMARY")
          .map((child) => child.textContent.trim())
          .join(" ")
          .replace(/\s+/g, " ")
          .trim(),
      }))
      .filter((item) => item.question && item.answer);
    const faqSchema = visibleFaq.length
      ? {
          "@type": "FAQPage",
          "@id": `${canonicalUrl}#gyik`,
          mainEntity: visibleFaq.map((item) => ({
            "@type": "Question",
            name: item.question,
            acceptedAnswer: { "@type": "Answer", text: item.answer },
          })),
        }
      : null;

    if (currentCalculator) {
      const category = getCategory(currentCalculator.category);

      setStructuredData({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "WebPage",
            "@id": `${canonicalUrl}#webpage`,
            url: canonicalUrl,
            name: document.title,
            description:
              document.querySelector('meta[name="description"]')?.content ||
              currentCalculator.description,
            inLanguage: "hu-HU",
            isPartOf: { "@id": `${siteOrigin}/#website` },
          },
          {
            "@type": "SoftwareApplication",
            "@id": `${canonicalUrl}#calculator`,
            name: currentCalculator.title,
            applicationCategory: "CalculatorApplication",
            operatingSystem: "Web",
            url: canonicalUrl,
            description: currentCalculator.description,
            offers: { "@type": "Offer", price: "0", priceCurrency: "HUF" },
            isPartOf: { "@id": `${siteOrigin}/#website` },
            about: category ? category.title : "Online kalkulátor",
          },
          {
            "@type": "BreadcrumbList",
            "@id": `${canonicalUrl}#breadcrumb`,
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Főoldal", item: `${siteOrigin}/` },
              { "@type": "ListItem", position: 2, name: category.shortTitle, item: `${siteOrigin}/${toPublicPath(category.url)}` },
              { "@type": "ListItem", position: 3, name: currentCalculator.title, item: canonicalUrl },
            ],
          },
          ...(faqSchema ? [faqSchema] : []),
        ],
      });
      return;
    }

    if (categoryPage) {
      const category = getCategory(categoryPage.dataset.categoryPage);

      if (!category) return;

      setStructuredData({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "CollectionPage",
            "@id": `${canonicalUrl}#webpage`,
            url: canonicalUrl,
            name: category.title,
            description: category.description,
            inLanguage: "hu-HU",
            isPartOf: { "@id": `${siteOrigin}/#website` },
          },
          {
            "@type": "ItemList",
            "@id": `${canonicalUrl}#calculator-list`,
            name: category.title,
            description: category.description,
            itemListElement: data.calculators
              .filter((calculator) => calculator.category === category.id && !calculator.hidden)
              .map((calculator, index) => ({
                "@type": "ListItem",
                position: index + 1,
                url: `${siteOrigin}/${toPublicPath(calculator.url)}`,
                name: calculator.title,
              })),
          },
          {
            "@type": "BreadcrumbList",
            "@id": `${canonicalUrl}#breadcrumb`,
            itemListElement: [
              { "@type": "ListItem", position: 1, name: "Főoldal", item: `${siteOrigin}/` },
              { "@type": "ListItem", position: 2, name: category.shortTitle, item: canonicalUrl },
            ],
          },
          ...(faqSchema ? [faqSchema] : []),
        ],
      });
      return;
    }

    if (document.getElementById("calculatorSearch")) {
      setStructuredData({
        "@context": "https://schema.org",
        "@graph": [
          {
            "@type": "Organization",
            "@id": `${siteOrigin}/#organization`,
            name: "Kalkulátor Bázis",
            url: `${siteOrigin}/`,
            logo: `${siteOrigin}/favicon/web-app-manifest-512x512.png`,
          },
          {
            "@type": "WebSite",
            "@id": `${siteOrigin}/#website`,
            name: "Kalkulátor Bázis",
            url: `${siteOrigin}/`,
            publisher: { "@id": `${siteOrigin}/#organization` },
            inLanguage: "hu-HU",
            potentialAction: {
              "@type": "SearchAction",
              target: `${siteOrigin}/?kereses={search_term_string}`,
              "query-input": "required name=search_term_string",
            },
          },
          {
            "@type": "CollectionPage",
            "@id": `${siteOrigin}/#webpage`,
            url: `${siteOrigin}/`,
            name: document.title,
            description: document.querySelector('meta[name="description"]')?.content || "",
            isPartOf: { "@id": `${siteOrigin}/#website` },
            inLanguage: "hu-HU",
          },
          {
            "@type": "ItemList",
            "@id": `${siteOrigin}/#featured-calculators`,
            name: "Kiemelt kalkulátorok",
            itemListElement: data.calculators
              .filter((calculator) => calculator.popular && !calculator.hidden)
              .map((calculator, index) => ({
                "@type": "ListItem",
                position: index + 1,
                url: `${siteOrigin}/${toPublicPath(calculator.url)}`,
                name: calculator.title,
              })),
          },
          ...(faqSchema ? [faqSchema] : []),
        ],
      });
    }
  };

  const refreshConsentControlledUi = () => {
    document
      .querySelectorAll("[data-render='ad-slot'], [data-render='calculator-ad-slot']")
      .forEach((target) => renderAdSlot(target));

    document
      .querySelectorAll("[data-render='wise-banner'], [data-render='calculator-wise-banner']")
      .forEach((target) => renderWiseBanner(target));
  };

  const init = () => {
    renderGlobalSearch();
    renderHomePage();
    renderCategoryPage();
    renderBreadcrumb();
    renderRelatedCalculators();
    renderReliabilityNote();
    renderCalculatorPageExtras();
    refreshConsentControlledUi();
    renderStructuredData();
    bindTrackingEvents();
    bindSingleAccordions();

    window.KB_SITE_ENHANCEMENTS_READY = true;
    // Late-rendered category cards should inherit the current language preference.
    document.dispatchEvent(new CustomEvent("kb:page-ui-rendered"));
    if (
      document.documentElement.classList.contains("kb-calculator-document") &&
      window.KB_CALCULATOR_ENHANCEMENTS_READY
    ) {
      document.documentElement.classList.add("kb-calculator-ready");
    }

    document.addEventListener("kb:consent-ready", refreshConsentControlledUi);
    document.addEventListener("kb:consent-updated", refreshConsentControlledUi);
    document.addEventListener("kb:adsense-ready", refreshConsentControlledUi);
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

