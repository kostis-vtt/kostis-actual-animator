// The animator's guide: its chapter of the family's guide (the Kostis's Flying Paths hub shows it, searchable, with
// the other modules' chapters), and a small guide window of its own for worlds without the hub. Both read the same
// pages: manual/<language>/<file>.html (English when a language has none). The "?" buttons open whichever is there,
// at the section for what is in front of you.

import {MODULE_ID, loc} from "./const.js";
import {hubManual} from "./family.js";

const {ApplicationV2, HandlebarsApplicationMixin} = foundry.applications.api;

/** The sections of the chapter, in reading order: {id, title (a lang key), file}. */
export const SECTIONS = [
  "start", "panel", "drawing", "editing", "steps", "motion", "facing", "height", "symmetry", "homing", "tokens", "playing",
  "templates", "mytemplates", "files", "hotbar", "players", "undo", "settings", "family", "trouble", "api"
].map(id => ({id, title: `KAA.Manual.Page.${id}`, file: `${id}.html`}));

/** The chapter the hub's guide shows. */
export const CHAPTER = {module: MODULE_ID, title: "KAA.Manual.Chapter", icon: "fa-solid fa-route", order: 10, sections: SECTIONS};

const hasSection = id => SECTIONS.some(s => s.id === id);

/** The section for a map tool of the animator. */
export function sectionForTool(tool) {
  if ( tool === "kaaEdit" ) return "editing";
  return String(tool ?? "").startsWith("kaa") ? "drawing" : "start";
}

/**
 * The section for what the panel shows: its tab, and what is selected there.
 * @param {object} what
 * @param {string} [what.tab]     path, motion, facing, symmetry or tokens
 * @param {object} [what.anim]    The selected animation
 * @param {object} [what.step]    Its selected step
 */
export function sectionForPanel({tab, anim, step}={}) {
  if ( !anim ) return "start";
  if ( tab === "path" ) {
    if ( !step ) return "drawing";
    return step.shape?.type === "homing" ? "homing" : "steps";
  }
  return {motion: "motion", facing: "facing", symmetry: "symmetry", tokens: "tokens"}[tab] ?? "panel";
}

/**
 * Open the guide at a section of the animator's chapter (and with a search): the family's guide with the hub, else
 * the animator's own guide window.
 * @param {string} [section="start"]
 * @param {object} [options]
 * @param {string} [options.search]
 */
export function openGuide(section="start", {search}={}) {
  if ( !hasSection(section) ) section = "start";
  const manual = hubManual();
  if ( manual ) {
    // (The chapter is added when the hub starts; adding it again only replaces it)
    if ( !chapterAdded ) {
      try {
        manual.register(CHAPTER);
      } catch(err) {
        console.warn(`${MODULE_ID} | The guide chapter was not added`, err);
      }
      chapterAdded = true;
    }
    return manual.open({module: MODULE_ID, section, ...(typeof search === "string" ? {search} : {})});
  }
  return GuideWindow.open({section, search});
}

let chapterAdded = false;

/** The hub has the chapter (main.js adds it in kostisFlyingPaths.register). */
export function markChapterAdded() {
  chapterAdded = true;
}

/* -------------------------------------------- */
/*  Pages and search                            */
/* -------------------------------------------- */

/** Pages read so far (url → html, or null when there is none). */
const pages = new Map();

/** A section's page, in the user's language (English when there is none). */
export async function loadPage(section) {
  const s = SECTIONS.find(x => x.id === section);
  if ( !s ) return "";
  const lang = game.i18n?.lang || "en";
  for ( const l of [...new Set([lang, "en"])] ) {
    const url = `modules/${MODULE_ID}/manual/${l}/${s.file}`;
    if ( pages.has(url) ) {
      const v = pages.get(url);
      if ( v !== null ) return v;
      continue;
    }
    try {
      const res = await fetch(foundry.utils.getRoute?.(url) ?? `/${url}`);
      const html = res.ok ? await res.text() : null;
      pages.set(url, html);
      if ( html !== null ) return html;
    } catch(err) {
      pages.set(url, null);
    }
  }
  return `<p>${foundry.utils.escapeHTML(loc("KAA.Manual.Missing"))}</p>`;
}

/** A letter without its accents, in lower case (one letter stays one letter, so positions keep). */
const foldChar = c => {
  const f = c.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  return f.length === 1 ? f : c;
};
const fold = s => Array.from(String(s), foldChar).join("");

/** The words of a page, without its markup. */
export function plainText(html) {
  return String(html ?? "").replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"").replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}

/** Where a word or phrase is in a text (case and accents ignored): the start of each match. */
export function findAll(text, query) {
  const t = fold(text);
  const q = fold(String(query ?? "").trim());
  if ( !q ) return [];
  const out = [];
  for ( let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length) ) out.push(i);
  return out;
}

/** A few words round a match, for the list of results. */
export function snippet(text, at, length, reach=60) {
  const a = Math.max(0, at - reach);
  const b = Math.min(text.length, at + length + reach);
  return `${a > 0 ? "…" : ""}${text.slice(a, b)}${b < text.length ? "…" : ""}`;
}

/**
 * Light every match of a search in a page's HTML (in its text, never inside a tag or an entity).
 * @param {string} html
 * @param {string} query
 * @param {number} [current=-1]   The match drawn as the current one
 * @returns {{html: string, count: number}}
 */
export function highlight(html, query, current=-1) {
  const q = fold(String(query ?? "").trim());
  html = String(html ?? "");
  if ( !q ) return {html, count: 0};
  let count = 0;
  const light = text => {
    const f = fold(text);
    let i = f.indexOf(q);
    if ( i < 0 ) return text;
    let out = "";
    let last = 0;
    while ( i >= 0 ) {
      out += `${text.slice(last, i)}<mark class="kaa-manual-hit${count === current ? " current" : ""}">${text.slice(i, i + q.length)}</mark>`;
      count++;
      last = i + q.length;
      i = f.indexOf(q, last);
    }
    return out + text.slice(last);
  };
  const out = html.split(/(<[^>]*>)/).map(part => (part.startsWith("<") ? part
    : part.split(/(&[#a-zA-Z0-9]+;)/).map(bit => (bit.startsWith("&") && bit.endsWith(";") ? bit : light(bit))).join(""))).join("");
  return {html: out, count};
}

/**
 * The sections that mention a search, in reading order.
 * @param {string} query
 * @returns {Promise<{section: string, title: string, matches: number, snippet: string}[]>}
 */
export async function searchSections(query) {
  const q = String(query ?? "").trim();
  if ( !q ) return [];
  const out = [];
  for ( const s of SECTIONS ) {
    const html = await loadPage(s.id);
    const text = plainText(html);
    const at = findAll(text, q);
    const lit = highlight(html, q).count;
    if ( !at.length && !lit ) continue;
    // (A phrase across a bold word is found, but can't be lit: it still counts as one stop)
    out.push({section: s.id, title: loc(s.title), matches: Math.max(1, lit),
      snippet: at.length ? snippet(text, at[0], q.length) : ""});
  }
  return out;
}

/* -------------------------------------------- */
/*  The animator's own guide window (no hub)    */
/* -------------------------------------------- */

/**
 * The animator's chapter in a window of its own, for worlds without the hub: contents on the left, the page on the
 * right, a search box at the top (Ctrl+F in the window) whose arrows (or Enter) step through every match.
 */
export class GuideWindow extends HandlebarsApplicationMixin(ApplicationV2) {
  static DEFAULT_OPTIONS = {
    id: "kaa-manual",
    // Always dark, as the panel
    classes: ["kaa-panel", "kaa-manual", "themed", "theme-dark"],
    window: {title: "KAA.Manual.Title", icon: "fa-solid fa-circle-question", resizable: true},
    position: {width: 860, height: 640},
    actions: {
      section: GuideWindow.#onSection,
      prevMatch: GuideWindow.#onPrev,
      nextMatch: GuideWindow.#onNext,
      clearSearch: GuideWindow.#onClear,
      result: GuideWindow.#onResult
    }
  };

  static PARTS = {
    main: {template: `modules/${MODULE_ID}/templates/manual.hbs`, scrollable: [".kaa-manual-toc"]}
  };

  static #instance = null;

  static get instance() {
    return this.#instance;
  }

  /**
   * Open the window (at a section, or with a search).
   * @param {object} [options]
   * @param {string} [options.section]
   * @param {string} [options.search]
   */
  static async open({section, search}={}) {
    const app = this.#instance ??= new this();
    if ( section && hasSection(section) ) app.go(section);
    if ( typeof search === "string" ) await app.search(search, {render: false});
    await app.render({force: true});
    return app;
  }

  /** The section shown. */
  section = "start";

  /** The search, and the sections that mention it. */
  query = "";

  results = [];

  /** The lit match on the page shown. */
  mark = 0;

  /** Show a section (from its top, its first match lit). */
  go(section) {
    if ( !hasSection(section) ) return;
    this.section = section;
    this.mark = 0;
  }

  /**
   * Search the chapter.
   * @param {string} query
   * @param {object} [options]
   * @param {boolean} [options.render=true]
   */
  async search(query, {render=true}={}) {
    this.query = String(query ?? "");
    this.results = await searchSections(this.query);
    // The first match from the section shown on (or the first one there is)
    if ( this.results.length && !this.results.some(r => r.section === this.section) ) {
      const here = SECTIONS.findIndex(s => s.id === this.section);
      const next = this.results.find(r => SECTIONS.findIndex(s => s.id === r.section) > here) ?? this.results[0];
      this.section = next.section;
    }
    this.mark = 0;
    if ( render && this.rendered ) {
      this.#refocus = true;
      await this.render();
    }
    return this.results;
  }

  /** Every match in reading order: where the lit one is (its number from 1, and how many there are). */
  get matchPosition() {
    const total = this.results.reduce((n, r) => n + r.matches, 0);
    const i = this.results.findIndex(r => r.section === this.section);
    if ( i < 0 ) return {n: 0, total};
    return {n: this.results.slice(0, i).reduce((n, r) => n + r.matches, 0) + this.mark + 1, total};
  }

  /** Next (1) or previous (-1) match: on this page first, then the next section that has one (round to the first). */
  async step(d) {
    if ( !this.results.length ) return;
    const i = this.results.findIndex(r => r.section === this.section);
    if ( i >= 0 ) {
      const k = this.mark + d;
      if ( (k >= 0) && (k < this.results[i].matches) ) {
        this.mark = k;
        return this.render();
      }
    }
    let n;
    if ( i >= 0 ) n = (i + d + this.results.length) % this.results.length;
    else {
      // (On a section without a match: the next one after it, or the one before)
      const here = SECTIONS.findIndex(s => s.id === this.section);
      const at = r => SECTIONS.findIndex(s => s.id === r.section);
      n = d > 0 ? Math.max(0, this.results.findIndex(r => at(r) > here))
        : this.results.findLastIndex(r => at(r) < here);
      if ( n < 0 ) n = this.results.length - 1;
    }
    this.section = this.results[n].section;
    this.mark = d > 0 ? 0 : this.results[n].matches - 1;
    return this.render();
  }

  clear() {
    this.query = "";
    this.results = [];
    this.mark = 0;
    return this.render();
  }

  /** @override */
  async _prepareContext(_options) {
    const q = this.query.trim();
    const i = SECTIONS.findIndex(s => s.id === this.section);
    const current = SECTIONS[i];
    const lit = this.results.some(r => r.section === this.section) ? this.mark : -1;
    const page = highlight(await loadPage(this.section), q, lit).html;
    const pos = this.matchPosition;
    const neighbour = s => (s ? {id: s.id, title: loc(s.title)} : null);
    return {
      query: this.query,
      searching: !!q,
      count: this.results.length,
      position: q && pos.total ? loc("KAA.Manual.MatchOf", {n: pos.n || "–", total: pos.total}) : "",
      results: this.results.map((r, n) => ({...r, n, current: r.section === this.section})),
      sections: SECTIONS.map(s => ({id: s.id, title: loc(s.title), current: s.id === this.section,
        found: this.results.some(r => r.section === s.id)})),
      title: loc(current.title),
      page,
      prev: neighbour(SECTIONS[i - 1]),
      next: neighbour(SECTIONS[i + 1])
    };
  }

  /** Put the cursor back in the search box after a render the typing caused. */
  #refocus = false;

  /** @override */
  async _onFirstRender(context, options) {
    await super._onFirstRender(context, options);
    const run = debounce(value => this.search(value), 200);
    this.element.addEventListener("input", event => {
      if ( event.target?.name !== "search" ) return;
      run(event.target.value);
    });
    this.element.addEventListener("keydown", event => this.onKey(event));
    // Links between pages: <a data-manual="module-id#section-id">
    this.element.addEventListener("click", event => this.onLink(event));
  }

  /** Ctrl+F (or Cmd+F) in the window searches the guide; Enter in the box goes to the next match, Shift+Enter back. */
  onKey(event) {
    const key = String(event.key ?? "").toLowerCase();
    if ( (event.ctrlKey || event.metaKey) && (key === "f") ) {
      event.preventDefault();
      event.stopPropagation();
      const box = this.element?.querySelector("input[name=search]");
      box?.focus();
      box?.select?.();
      return true;
    }
    if ( (key === "enter") && (event.target?.name === "search") ) {
      event.preventDefault();
      event.stopPropagation();
      this.step(event.shiftKey ? -1 : 1);
      return true;
    }
    return false;
  }

  /** A link to another page: this chapter's opens here; another module's needs the hub's guide. */
  onLink(event) {
    const a = event.target?.closest?.("a[data-manual]");
    if ( !a ) return false;
    event.preventDefault();
    const [module, section] = String(a.dataset.manual).split("#");
    if ( module === MODULE_ID ) {
      this.go(section || "start");
      this.render();
      return true;
    }
    const manual = hubManual();
    if ( manual ) manual.open(section ? {module, section} : {module});
    else ui.notifications?.info(loc("KAA.Manual.NeedsHub"));
    return true;
  }

  /** @override */
  async _onRender(context, options) {
    await super._onRender?.(context, options);
    const el = this.element;
    if ( !el?.querySelector ) return;
    // Links to other modules' chapters: dimmed, and saying where they are
    for ( const a of el.querySelectorAll("a[data-manual]") ) {
      if ( !String(a.dataset.manual).startsWith(`${MODULE_ID}#`) && !hubManual() ) {
        a.classList.add("kaa-manual-away");
        a.dataset.tooltip = loc("KAA.Manual.NeedsHub");
      }
    }
    const lit = el.querySelector(".kaa-manual-body mark.current");
    const page = el.querySelector(".kaa-manual-page");
    if ( lit ) lit.scrollIntoView?.({block: "center"});
    else if ( page ) page.scrollTop = 0;
    if ( this.#refocus ) {
      this.#refocus = false;
      const box = el.querySelector("input[name=search]");
      if ( box ) {
        box.focus();
        box.setSelectionRange?.(box.value.length, box.value.length);
      }
    }
  }

  static #onSection(_event, target) {
    this.go(target.dataset.section);
    this.render();
  }

  static #onResult(_event, target) {
    const r = this.results[Number(target.dataset.n)];
    if ( !r ) return;
    this.go(r.section);
    this.render();
  }

  static #onPrev() {
    return this.step(-1);
  }

  static #onNext() {
    return this.step(1);
  }

  static #onClear() {
    return this.clear();
  }

  /** @override */
  _onClose(options) {
    super._onClose(options);
    GuideWindow.#instance = null;
  }
}

/** Run a function once the calls stop for a while (the last call's arguments). */
function debounce(fn, ms) {
  let timer = null;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}
