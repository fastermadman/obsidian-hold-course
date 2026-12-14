/* --- Hold Course --- v1.8.0 */ 
'use strict';

const {
  Plugin,
  PluginSettingTab,
  ItemView,
  Modal,
  Setting,
  Notice,
  Menu,
  setIcon,
  addIcon,
  getIconIds,
  MarkdownRenderer,
  FuzzySuggestModal,
  Platform,
} = require('obsidian');

// ─── Constants ────────────────────────────────────────────────────────────────

const VIEW_TYPE = 'hold-course-view';
const TODAY_VIEW_TYPE = 'hold-course-today';
// Screens with a single item + prev/next chevrons, opened FROM some list —
// as opposed to list/hub screens (dashboard, class, assignments, calendar,
// courses), which are themselves the "along" axis's destination, never its
// source. Used to decide when navigate() should set `origin` (see #14).
const DETAIL_SCREENS = ['lecture', 'assignment', 'exam', 'resource'];

// Horus (a separate, sibling plugin — github.com/fastermadman/horus) owns a
// paginated reader view for .md notes. Opening a linked note there is a
// cross-plugin call via Obsidian's own view-type registry, not a dependency
// on Horus's code — it's a no-op if Horus isn't installed/enabled. Both the
// view type and icon are copied verbatim from horus/main.js (HORUS_ICON_ID /
// HORUS_ICON_SVG / VIEW_TYPE_HORUS_READER) so the button matches Horus's own
// branding and works even if Horus loads after Hold Course does.
const HORUS_READER_VIEW_TYPE = 'horus-reader-view';
const HORUS_ICON_ID = 'horus-eye';
const HORUS_ICON_SVG = '<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" transform="translate(-34.0128 -172.8595) scale(2.019295)"><path stroke-width="1.8" d="m21.847 104.44-0.52917-0.38806q0.56444-0.74083 1.8344-2.0461t3.1044-2.7517q1.8344-1.4817 4.1275-2.7869 2.2931-1.3406 4.9389-2.1872t5.5386-0.84667q2.0814 0 4.1275 0.52917 2.0461 0.49389 3.9158 1.27 1.905 0.74083 3.4572 1.5522 1.5522 0.81139 2.6106 1.4817 1.0583 0.635 1.4111 0.88194 0.38806 0.24694 1.1289 0.74083 0.74083 0.45861 1.5875 0.98778 0.88194 0.52917 1.6228 0.98778 0.77611 0.45861 1.1642 0.67027l-0.35278 0.59973q-0.38806-0.21167-1.1289-0.67028-0.74083-0.45861-1.6228-0.98778t-1.6581-1.0231q-0.77611-0.49388-1.1994-0.77611-0.35278-0.24694-1.3758-0.88194-0.98778-0.635-2.5047-1.4111-1.4817-0.77611-3.3161-1.5169-1.8344-0.74083-3.8453-1.2347t-4.0217-0.49389q-2.7869 0-5.3975 0.84667-2.5753 0.81139-4.7978 2.0814-2.2225 1.27-4.0217 2.7164-1.7639 1.4464-2.9986 2.7164-1.2347 1.2347-1.7992 1.9403zm18.239 22.86q-0.14111-1.6228-0.56444-3.5278-0.38806-1.905-0.98778-3.7394-0.56444-1.8344-1.27-3.2808-0.67028-1.4464-1.4464-2.152v-1.023q2.2225-0.45861 3.0692-1.4111 0.52917-0.59972 0.70556-1.4817 0.17639-0.88195 0.24694-2.0814-1.4464-0.14111-3.3514-0.45861t-3.9511-0.70556q-2.0108-0.42333-3.8453-0.81139-1.7992-0.38806-3.0692-0.67028-1.27-0.3175-1.6228-0.42333-0.56444 0.45861-0.98778 0.88194-0.42333 0.38806-0.59972 0.56445l-0.49389-0.49389q1.5169-1.517 3.6689-3.1397 2.1872-1.658 4.7272-3.0692 2.54-1.4464 5.2211-2.3283 2.7164-0.88194 5.3269-0.88194 3.3161 0 6.0325 0.9525 2.7517 0.91722 5.0094 2.2931 2.2931 1.3758 4.1981 2.6811 1.5522 1.0583 2.9281 1.905 1.3758 0.81139 2.5753 1.0583l-0.14111 0.70556q-0.84667-0.17639-1.7286-0.59973-0.84667-0.45861-1.8344-1.0583-0.21167 0.0706-1.4111 0.42333-1.1642 0.3175-2.9281 0.77612-1.7286 0.45861-3.7394 0.9525t-3.9511 0.88194q-1.905 0.35278-3.3867 0.52917l12.277 16.334q0.45861 0.635 1.1289 1.1642 0.70556 0.56444 1.7286 0.56444 1.1994 0 2.1167-0.77611 0.91722-0.74083 0.91722-2.0461 0-1.0583-0.70556-1.9403-0.67028-0.88195-1.8344-0.88195-1.0936 0-1.6933 0.74084-0.59972 0.74083-0.74083 1.4464l-0.67028-0.10583q0.10583-0.59973 0.45861-1.27 0.38806-0.635 1.0231-1.0936 0.67028-0.42333 1.6228-0.42333 1.4464 0 2.3283 1.0936 0.91722 1.0936 0.91722 2.4342 0 1.6228-1.1289 2.54-1.1289 0.9525-2.6106 0.9525-1.3053 0-2.1167-0.635-0.77611-0.635-1.3406-1.3406l-12.488-16.686h-0.03528v18.662zm0.74083-19.403q1.4111 0 2.54-0.67028 1.1289-0.70555 1.7992-1.8344 0.70556-1.1289 0.70556-2.5047 0-1.4111-0.70556-2.54-0.67028-1.1289-1.7992-1.7992-1.1289-0.70556-2.54-0.70556-1.3758 0-2.54 0.70556-1.1289 0.67028-1.8344 1.7992-0.67028 1.1289-0.67028 2.54 0 1.3758 0.67028 2.5047 0.70556 1.1289 1.8344 1.8344 1.1642 0.67028 2.54 0.67028zm3.1044-0.21167q1.7639-0.28222 3.81-0.74083 2.0814-0.45861 4.0217-0.9525 1.9403-0.52917 3.3867-0.91722 1.4464-0.42334 2.0108-0.56445l-1.4464-0.9525q-1.5522-1.0936-3.3867-2.2225-1.7992-1.1289-3.9158-2.0108-2.1167-0.91722-4.6214-1.3053 1.2347 0.74083 1.9756 2.0461 0.77611 1.27 0.77611 2.8222 0 1.517-0.74083 2.787-0.70556 1.2347-1.8697 2.0108zm-6.2794-0.0353q-1.1289-0.77612-1.8344-2.0108-0.70556-1.27-0.70556-2.7517 0-1.5169 0.70556-2.7517 0.70556-1.27 1.8697-2.0108-2.6458 0.52917-5.1153 1.7286-2.4694 1.1994-4.5156 2.6106-2.0108 1.3758-3.3867 2.5047 0.49389 0.14111 1.8697 0.45861 1.4111 0.3175 3.3161 0.74084 1.905 0.42333 3.9511 0.81139 2.0461 0.38805 3.8453 0.67028zm3.0692 18.979h0.21167v-17.992h-0.38806q-0.07056 1.3758-0.24694 2.3283-0.17639 0.91722-0.74083 1.5875-0.42333 0.45861-1.1642 0.84667-0.70556 0.38805-1.8344 0.635v0.24694q0.74083 0.70556 1.4111 2.1167t1.2347 3.175 0.9525 3.5983q0.42333 1.8697 0.56444 3.4572z"/></g>';

const COLOR_PALETTE = [
  { name: 'amber',  accent: '#BA7517', accentDark: '#E5A34F', light: '#FAC775', bg: '#FAEEDA', text: '#633806' },
  { name: 'teal',   accent: '#0F6E56', accentDark: '#45C4A0', light: '#9FE1CB', bg: '#E1F5EE', text: '#04342C' },
  { name: 'coral',  accent: '#993C1D', accentDark: '#E8845C', light: '#F5C4B3', bg: '#FAECE7', text: '#4A1B0C' },
  { name: 'purple', accent: '#534AB7', accentDark: '#A29AF2', light: '#CECBF6', bg: '#EEEDFE', text: '#26215C' },
  { name: 'pink',   accent: '#993556', accentDark: '#E886A8', light: '#F4C0D1', bg: '#FBEAF0', text: '#4B1528' },
  { name: 'green',  accent: '#3B6D11', accentDark: '#97C95E', light: '#C0DD97', bg: '#EAF3DE', text: '#173404' },
];

const ASSIGNMENT_TYPE_STYLE = {
  'Reading':    { color: '#0A3D8F', colorDark: '#7EAFF7', bg: '#E8F1FC' },
  'Writing':    { color: '#C05E0A', colorDark: '#F2A55A', bg: '#FAEADC' },
  'Quiz':       { color: '#A0235F', colorDark: '#F088BB', bg: '#F8E4EF' },
  'Exam':       { color: '#A0235F', colorDark: '#F088BB', bg: '#F8E4EF' },
  'Project':    { color: '#4A6FA5', colorDark: '#9BBCE9', bg: '#E4EBF5' },
  'Discussion': { color: '#5C7A00', colorDark: '#B3D45D', bg: '#EBF3D6' },
  'Preparation':{ color: '#6D3B9E', colorDark: '#C0A0E6', bg: '#F0EAF9' },
  'Other':      { color: '#666666', colorDark: '#A8A8A8', bg: '#F0F0F0' },
};

// #9: true neutral grays (R=G=B), not hue-preserving hex — a hue converts
// to gray unpredictably depending on the e-ink panel's own color filter, so
// picking a hex "tuned to a target luminance" was a theoretical calculation
// never confirmed against real hardware (unlike Horus's grayscale palette,
// horus/styles.css:487, which uses literal neutral RGB steps and has been
// device-confirmed on a Boox). These are WCAG-relative-luminance-derived
// neutral grays at the same target luminance bands the old hex aimed for,
// evenly spaced and zigzag-assigned across array order so adjacent classes
// stay maximally separated. Still pending the same device confirmation
// Horus already did — verify on a Boox before trusting the exact values.
// - COLOR_PALETTE accents: lum 0.03-0.15 (clears 4.5:1 against their own
//   light badge bg, same ceiling as before).
const EINK_ACCENT_OVERRIDE = {
  amber:  '#303030', // lum 0.030
  teal:   '#5A5A5A', // lum 0.102
  coral:  '#424242', // lum 0.054
  purple: '#646464', // lum 0.126
  pink:   '#4F4F4F', // lum 0.078
  green:  '#6C6C6C', // lum 0.150
};
// ASSIGNMENT_TYPE_STYLE colors: same 0.03-0.15 band as the accents above —
// the other type entries already clear 4.5:1 without an override.
const EINK_TYPE_COLOR_OVERRIDE = { Writing: '#303030', Project: '#6C6C6C', Discussion: '#555555' };
// Fill-only variant of the accents above (class color bar/accent-strip/dot —
// no text sits on top, so not bound by the 4.5:1 badge-text ceiling; these
// spread across a much wider band). Unlike EINK_ACCENT_OVERRIDE, fill paints
// directly onto the card/page background (.hc-class-bar etc.), not onto a
// fixed light badge bg — so an absolute hex here has the exact "assumed
// white page" problem the due-date colors had (dark grays would nearly
// vanish on Obsidian's dark theme). color-mix against var(--text-normal),
// same fix as EINK_URGENT_COLOR/EINK_SOON_COLOR/EINK_UPCOMING_COLOR below:
// self-contained, and the mix percentage alone still gives 6 distinguishable
// steps (was: relative luminance 0.02-0.50, now the same spread mapped to a
// 15%-90% mix band).
const EINK_FILL_OVERRIDE = {
  amber:  'color-mix(in srgb, var(--text-normal) 15%, transparent)',
  teal:   'color-mix(in srgb, var(--text-normal) 60%, transparent)',
  coral:  'color-mix(in srgb, var(--text-normal) 30%, transparent)',
  purple: 'color-mix(in srgb, var(--text-normal) 75%, transparent)',
  pink:   'color-mix(in srgb, var(--text-normal) 45%, transparent)',
  green:  'color-mix(in srgb, var(--text-normal) 90%, transparent)',
};
let einkActive = false;
// Manual override for time display — 'auto' keeps following the OS/Obsidian
// locale (the previous, only behavior); '12h'/'24h' force it regardless of
// locale, for e.g. an English-locale user who still wants 24h clocks.
let timeFormatSetting = 'auto';

// #9: getDueInfo()'s urgency colors used to be absolute hex darkened "while
// still reading against a white page" — broke under Obsidian's dark theme
// (dark red-on-dark background, reported 2026-09-01) because they assumed a
// specific background instead of deriving from the theme, the same mistake
// Horus's grayscale never makes. color-mix against var(--text-normal) is
// self-contained instead: it inherits whatever the current theme's own
// foreground color is, in both eink and non-eink modes, and still gives a
// 3-step urgency ladder via the mix percentage alone.
const EINK_URGENT_COLOR = 'var(--text-normal)';
const EINK_SOON_COLOR = 'color-mix(in srgb, var(--text-normal) 75%, transparent)';
const EINK_UPCOMING_COLOR = 'color-mix(in srgb, var(--text-normal) 50%, transparent)';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const ASSIGNMENT_TYPES = ['Reading', 'Writing', 'Project', 'Discussion', 'Preparation', 'Other'];

// Same list the calendar legend displays and its type filter toggles act on.
// 'Exam' isn't an assignment type, but the legend groups it with them visually
// (they share the "due date, not a class meeting" shape), so it lives here too.
const CAL_LEGEND_TYPES = ['Reading', 'Writing', 'Discussion', 'Project', 'Exam', 'Preparation', 'Other'];

const TERMS = ['Winter', 'Spring', 'Summer', 'Fall'];

// Calendar order within a year. Consumed only through semesterRank() below.
const TERM_ORDER = { Winter: 0, Spring: 1, Summer: 2, Fall: 3 };

// Settable values. Absence of the key is the fourth state — "not set" — and it
// is the default, because the plugin genuinely does not know whether a class has
// started. Same reasoning as the semester parser: write null, never a guess.
const CLASS_STATUSES = ['ongoing', 'completed', 'dropped'];

// ─── Utilities ────────────────────────────────────────────────────────────────

function generateId() {
  return Date.now().toString(36) + Math.random().toString(36).substr(2, 5);
}

// #5b: helpers for "file is truth" resource notes — the note body lives in a
// vault markdown file Hold Course owns, not in data.json. Kept as pure
// functions so the parsing/formatting is unit-testable without the app.

// Split a leading `--- ... ---` YAML block off the rest of a note. Returns the
// block verbatim (trailing newline included, or '') plus the body after it.
function splitFrontmatter(text) {
  const m = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(text || '');
  if (!m) return { frontmatter: '', body: text || '' };
  return { frontmatter: m[0], body: (text || '').slice(m[0].length) };
}

// Make a resource title safe as a filename: drop the characters Obsidian and
// the common filesystems reject, collapse whitespace, cap the length.
function sanitizeNoteFilename(name) {
  const clean = String(name || '')
    .replace(/[\\/:*?"<>|#^[\]]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100)
    .trim();
  return clean || 'Untitled';
}

// The initial contents of an auto-created note stub: hc_* frontmatter that
// ties the file back to its item (id survives a rename/move), an optional
// wikilink to the source material, then any migrated data.json notes text.
// idKey picks which kind of item owns the file — resources and (#5b Del B)
// lectures use the same stub shape, only the id field differs.
function buildNoteStub(item, classCode, sourceLink, idKey = 'hc_resource_id') {
  const q = (v) => JSON.stringify(String(v));
  const fm = ['---', `${idKey}: ${q(item.id)}`, `hc_title: ${q(item.title || '')}`];
  if (item.author) fm.push(`hc_author: ${q(item.author)}`);
  if (item.type) fm.push(`hc_type: ${q(item.type)}`);
  if (item.date) fm.push(`hc_date: ${q(item.date)}`);
  if (classCode) fm.push(`hc_class: ${q(classCode)}`);
  fm.push('---', '');
  let out = fm.join('\n') + '\n';
  if (sourceLink) out += `Kilde: [[${sourceLink.replace(/\.md$/, '')}]]\n\n`;
  const body = (item.notes || '').trim();
  if (body) out += body + '\n';
  return out;
}

// #5b Del B: base folder for auto-created note files; each kind (resources,
// lectures) gets its own subfolder underneath — see _createNoteStub.
const DEFAULT_NOTES_FOLDER = 'HoldCourse/Notes';

// #5b Del A: which resource fields mirror into the note stub's frontmatter.
// hc_-prefixed so they never collide with a bare `title`/`type` — VIAstudyWiz'
// material notes use `type:` in a different taxonomy, and resources have no
// sync path to author/type, so nothing upstream fights us for these keys.
const RESOURCE_FM_FIELDS = { title: 'hc_title', author: 'hc_author', type: 'hc_type' };

// Write side: merge the resource's fields into a frontmatter object in place.
// Guarded to our own stubs (hc_resource_id match). Only non-empty values are
// written; an emptied Hold Course field never deletes a key that's already
// there (it may exist for the user's own Dataview queries). Returns whether
// anything changed.
function mergeResourceFrontmatter(fm, resource) {
  if (!fm || fm.hc_resource_id !== resource.id) return false;
  let changed = false;
  for (const [field, key] of Object.entries(RESOURCE_FM_FIELDS)) {
    const val = String(resource[field] || '').trim();
    if (val && fm[key] !== val) { fm[key] = val; changed = true; }
  }
  return changed;
}

// Read side: pull hc_* frontmatter values back onto the resource — once a stub
// exists, its frontmatter is the source of truth for these fields and the JSON
// is a read-through cache. Same ownership guard. Returns whether anything
// changed.
function applyFrontmatterToResource(fm, resource) {
  if (!fm || fm.hc_resource_id !== resource.id) return false;
  let changed = false;
  for (const [field, key] of Object.entries(RESOURCE_FM_FIELDS)) {
    const v = fm[key];
    if (typeof v === 'string' && v.trim() && v !== resource[field]) {
      resource[field] = v;
      changed = true;
    }
  }
  return changed;
}

// Write side wrapper: merge the resource's current fields into its linked stub
// via the native frontmatter API (no hand-rolled YAML). Silent no-op if there
// is no linked file or it isn't one of ours — the JSON write already happened,
// this is the mirror. #5b Del A.
async function writeResourceFrontmatter(app, resource) {
  const path = resource.notesLink;
  if (!path) return;
  const file = app.vault.getAbstractFileByPath(path);
  if (!file) return;
  try {
    await app.fileManager.processFrontMatter(file, (fm) => {
      mergeResourceFrontmatter(fm, resource);
    });
  } catch (e) {
    // file vanished or is read-only — the resource JSON still saved fine
  }
}

// A semester's position on the timeline. null means it has none at all — no
// year — and those sort last in BOTH directions, because reversing them would
// assert they are the oldest. A semester with a year but no term does have a
// position, just an imprecise one, so it reverses normally.
//
// Module-level rather than a method because both the plugin (deleteSemester)
// and the view (Courses sorting) need it, and they have no reference to each
// other. One definition, one rule.
function semesterRank(sem) {
  if (!sem || typeof sem.year !== 'number') return null;
  const t = sem.term in TERM_ORDER ? TERM_ORDER[sem.term] : -1;
  return sem.year * 10 + t;
}

// Ordering two semesters on the timeline. `dir` is 1 for oldest-first, -1 for
// newest-first. Undated semesters sort last in BOTH directions — the direction
// deliberately does not apply to them, because reversing them would assert they
// are the oldest, which is a claim the data does not support.
//
// Module-level for the same reason as semesterRank: this rule was written out by
// hand in three places (Courses primary sort, Courses secondary sort, and the
// semester switcher) and three copies is three chances to drift.
function compareSemestersByTimeline(a, b, dir = 1) {
  const ra = semesterRank(a);
  const rb = semesterRank(b);
  if (ra === null && rb === null) return 0;
  if (ra === null) return 1;
  if (rb === null) return -1;
  return dir * (ra - rb);
}

// Data-shape stamp. Absence of the key entirely is version 0 — the marker is the
// absence, not a stored zero. The number counts migrations applied, so a stamped
// file has been through both #1 (term/year parse) and #2 (semester removal).
//
// Migration #2 rewrites nothing. `removed` is presence-based and additive, so an
// old file simply has no such keys and every semester is visible, which is the
// correct answer already. The stamp ships anyway, and in the same commit, so the
// number never describes a coverage it does not have.
//
// Bump rule (hold-course#63 / viastudywiz-extension#182). This is now a live
// compatibility contract with sync_hold_course.py, not just a one-shot migration
// flag. Bump this AND the mirrored KNOWN_DATA_VERSION in sync_hold_course.py, in
// coordinated commits, whenever a data.json change is NOT backward-safe for the
// other side: a field the reader must have, or an existing field/value whose
// meaning changed. Purely additive, presence-based fields that an older reader
// safely ignores (#41's lecture time/location/instructor, #54's 'Preparation'
// type) may skip the bump — but say so in the commit; skipping is not the default.
// A file stamped higher than this constant was written by a newer sync and is
// flagged by the load-time guard in onload(); lower still runs _migrateDataVersion.
// Canonical contract: ValdiVault/10_Projects/VIAstudyWiz/14-hold-course-synk.md.
const CURRENT_DATA_VERSION = 2;

// ─── In-process API for ItsWiz (#84) ─────────────────────────────────────────
// ItsWiz (viastudywiz-extension) syncs itslearning into this plugin through
// `plugin.api.update(fn)` instead of rewriting data.json from outside. The
// sync logic stays in ItsWiz; this side only enforces what an external writer
// may change. Bump EXTERNAL_API_VERSION when update()'s contract changes, so
// ItsWiz can refuse an older Hold Course.
const EXTERNAL_API_VERSION = 1;

// Fields an external writer may change on an object that already existed,
// keyed by the array the object lives in. `vsw*` keys (the writer's own
// stamps) are always allowed. Anything else — status pills, grades, notes,
// contact fields, UI state — is the user's and is restored after the call.
// Lecture time/location/instructor are itslearning facts per lecture (#41);
// the writer only overwrites them while they still match its own vsw* stamp.
const EXTERNAL_WRITABLE = {
  semesters: ['classes', 'resources'],
  classes: ['code', 'courseUrl', 'lectures', 'assignments', 'resources'],
  lectures: ['title', 'date', 'description', 'vaultLink', 'meetingStartTime', 'meetingEndTime', 'location', 'professorName', 'assignments'],
  assignments: ['title', 'type', 'dueDate', 'linkedBook'],
  resources: ['vaultLink', 'classIds'],
};

function indexById(data) {
  const byId = new Map();
  const walk = (obj) => {
    for (const [kind, value] of Object.entries(obj)) {
      if (!Array.isArray(value)) continue;
      for (const item of value) {
        if (!item || typeof item !== 'object' || !item.id) continue;
        byId.set(item.id, { item, kind });
        walk(item);
      }
    }
  };
  walk(data);
  return byId;
}

// Compares `after` (the writer's draft) against `before` by object id and
// restores every change the writer doesn't own, in place. Returns what was
// restored. Throws — and so nothing is saved — if the writer removed an object
// it may not remove: only its own stamped objects, or ones whose note no longer
// exists (dead links), may go.
function guardExternalUpdate(before, after, fileExists) {
  const restored = [];
  const restore = (obj, key, oldObj, label) => {
    if (key in oldObj) obj[key] = structuredClone(oldObj[key]);
    else delete obj[key];
    restored.push(label);
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (key === 'semesters' || same(before[key], after[key])) continue;
    if (key === 'currentSemesterId' && !before.currentSemesterId) continue;
    restore(after, key, before, key);
  }

  const afterById = indexById(after);
  for (const [id, { item: old, kind }] of indexById(before)) {
    const cur = afterById.get(id)?.item;
    if (!cur) {
      const stamped = Object.keys(old).some(k => k.startsWith('vsw'));
      const link = old.vaultLink || old.linkedNote;
      if (stamped || (link && !fileExists(link))) continue;
      throw new Error(`Hold Course API: update() removed ${kind} "${old.title || id}", which it doesn't own`);
    }
    const writable = EXTERNAL_WRITABLE[kind] || [];
    for (const key of new Set([...Object.keys(old), ...Object.keys(cur)])) {
      if (key.startsWith('vsw') || writable.includes(key) || same(old[key], cur[key])) continue;
      // Ticked off in the vault: the only status move the writer may make, and never back.
      if (kind === 'assignments' && key === 'status' && old.status === 'not-started' && cur.status === 'done') continue;
      // The writer may fill an empty linked note, or NFC-normalise one; a note the user picked stays.
      if (kind === 'assignments' && key === 'linkedNote' && (!old.linkedNote || old.linkedNote.normalize('NFC') === cur.linkedNote)) continue;
      restore(cur, key, old, `${kind} ${id}.${key}`);
    }
  }
  return restored;
}

// A semester is hidden from the switcher when the key is present. Absent = visible,
// same presence-based pattern as class `status`. Nothing is archived, frozen, or
// made read-only — this governs one thing: whether the switcher draws it.
function isSemesterRemoved(sem) {
  return !!sem && 'removed' in sem;
}

function getColor(index) {
  const c = COLOR_PALETTE[index % COLOR_PALETTE.length];
  if (!einkActive) return { ...c, fill: c.accent };
  return {
    ...c,
    accent: EINK_ACCENT_OVERRIDE[c.name] || c.accent,
    fill: EINK_FILL_OVERRIDE[c.name] || c.accent,
  };
}

function getTypeStyle(type) {
  const style = ASSIGNMENT_TYPE_STYLE[type] || ASSIGNMENT_TYPE_STYLE['Other'];
  const override = einkActive && EINK_TYPE_COLOR_OVERRIDE[type];
  return override ? { ...style, color: override } : style;
}

// Dark-theme awareness: pastel pills (light bg + dark text) are self-contained
// and safe on any theme, but accent colors used as text directly on the theme
// background need a brighter variant on dark themes.
function isDarkTheme() {
  return document.body.classList.contains('theme-dark');
}

function accentText(color) {
  return isDarkTheme() ? (color.accentDark || color.accent) : color.accent;
}

function typeText(style) {
  return isDarkTheme() ? (style.colorDark || style.color) : style.color;
}

// #45: one Lucide icon per assignment type, so types are told apart by shape
// (readable at a glance, and still distinct on e-ink where #9's colour
// approximation is weak). 'Other' keeps a plain neutral circle on purpose
// rather than a stretched metaphor. Exam/Quiz are here too because
// getCalItemStyle() resolves them through getTypeStyle().
const ASSIGNMENT_TYPE_ICON = {
  'Reading':    'book-open',
  'Writing':    'pen-line',
  'Project':    'folder',
  'Discussion': 'messages-square',
  'Quiz':       'list-checks',
  'Exam':       'file-check',
  'Lecture':    'presentation',
  'Preparation':'notebook-pen',
  'Other':      'circle',
};

function typeIcon(type) {
  return ASSIGNMENT_TYPE_ICON[type] || ASSIGNMENT_TYPE_ICON['Other'];
}

// The type key a calendar item shows its icon for — lecture and exam are
// their own item kinds, assignments carry a type field.
function calItemTypeKey(item) {
  if (item.kind === 'lecture') return 'Lecture';
  if (item.kind === 'exam')    return 'Exam';
  return item.assignment.type || 'Other';
}

// Shared type-icon renderer — every surface that shows a type (rows, pills,
// calendar legend/popover, filter dropdowns) goes through this, mirroring how
// getTypeStyle() is the single colour lookup. Icon is tinted with the type's
// own colour to keep the association users already built up.
function renderTypeIcon(parent, type, extraCls, colorOverride) {
  const span = parent.createSpan({ cls: extraCls ? `hc-type-icon ${extraCls}` : 'hc-type-icon' });
  setIcon(span, typeIcon(type));
  span.style.color = colorOverride || typeText(getTypeStyle(type));
  return span;
}

// The type pill (icon + label on a tinted background) as drawn in assignment
// rows and the assignment detail header.
function renderTypePill(parent, type, opts = {}) {
  const style = getTypeStyle(type);
  const pill = parent.createSpan({ cls: opts.lg ? 'hc-assign-pill hc-assign-pill--lg' : 'hc-assign-pill' });
  renderTypeIcon(pill, type);
  pill.createSpan({ text: type || 'Other' });
  pill.style.color = style.color;
  pill.style.background = style.bg;
  return pill;
}

// #44: class visual identity. `cls.icon` holds either a Lucide icon id or a
// literal Unicode symbol (the user's existing habit — a symbol typed into the
// class code). Which one it is, is decided at render by membership in the
// Lucide id set, cached once (~1900 ids).
let _iconIdSet = null;
function iconIdSet() {
  if (!_iconIdSet) _iconIdSet = new Set(getIconIds());
  return _iconIdSet;
}

function classIconRenderKind(v) {
  if (!v) return 'none';
  return iconIdSet().has(v) ? 'lucide' : 'literal';
}

// One resolver for every surface, mirroring renderTypeIcon(). Renders the
// class's Lucide icon or literal symbol, tinted with the class colour so the
// shape survives grayscale (e-ink) where the tint doesn't. `opts.fallback` is
// a Lucide id used when the class has no icon set; without one, nothing is
// rendered (caller keeps today's colour-only look). Returns the element or null.
function renderClassIcon(parent, cls, opts = {}) {
  const extra = opts.extraCls ? ` ${opts.extraCls}` : '';
  const tint = opts.tint === false ? null
    : (opts.color || (cls ? accentText(getColor(cls.colorIndex)) : null));
  const kind = classIconRenderKind(cls && cls.icon);
  if (kind === 'lucide') {
    const span = parent.createSpan({ cls: `hc-class-icon${extra}` });
    setIcon(span, cls.icon);
    if (tint) span.style.color = tint;
    return span;
  }
  if (kind === 'literal') {
    const span = parent.createSpan({ cls: `hc-class-icon hc-class-icon--literal${extra}`, text: cls.icon });
    if (tint) span.style.color = tint;
    return span;
  }
  if (opts.fallback) {
    const span = parent.createSpan({ cls: `hc-class-icon${extra}` });
    setIcon(span, opts.fallback);
    if (tint) span.style.color = tint;
    return span;
  }
  return null;
}

function getTodayISO() {
  const d = new Date();
  return makeISO(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function getWeekEndISO() {
  const d = new Date();
  d.setDate(d.getDate() + 7);
  return makeISO(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function formatDate(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate + 'T12:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function formatDateWithDay(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate + 'T12:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

function getDaysUntil(isoDate) {
  if (!isoDate) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(isoDate + 'T12:00:00');
  return Math.floor((target - today) / (1000 * 60 * 60 * 24));
}

function getDueInfo(isoDate) {
  const diff = getDaysUntil(isoDate);
  if (diff === null) return null;
  const dateStr = formatDate(isoDate);
  // Merge note: upstream's isDarkTheme()-based amber lightening applies only
  // when eink/grayscale mode is off. When eink is on, EINK_URGENT_COLOR/
  // EINK_SOON_COLOR (color-mix against var(--text-normal), see #9 rework)
  // already adapt to whichever theme is active on their own, so they take
  // priority instead of stacking two different dark-theme strategies.
  const amber     = isDarkTheme() ? '#E5A34F' : '#BA7517';
  const amberNote = isDarkTheme() ? '#E5A34F' : '#854F0B';
  if (diff < 0)  return { label: `${dateStr} · overdue`, color: einkActive ? EINK_URGENT_COLOR : '#E24B4A', note: 'Overdue', noteColor: '#A32D2D', urgency: 'overdue' };
  if (diff === 0) return { label: `${dateStr} · today`,   color: einkActive ? EINK_URGENT_COLOR : '#E24B4A', note: 'Today',   noteColor: '#A32D2D', urgency: 'today' };
  if (diff === 1) return { label: `${dateStr} · tomorrow`,color: einkActive ? EINK_SOON_COLOR : amber, note: 'Tomorrow',noteColor: amberNote, urgency: 'soon' };
  if (diff <= 7)  return { label: `${dateStr} · ${diff} days`, color: einkActive ? EINK_SOON_COLOR : amber, note: `${diff} days`, noteColor: amberNote, urgency: 'soon' };
  return { label: dateStr, color: einkActive ? EINK_UPCOMING_COLOR : 'var(--text-muted)', note: `${diff} days`, noteColor: 'var(--text-faint)', urgency: 'upcoming' };
}

// Completed or dropped: the class has stopped surfacing (#71, #85 from
// upstream 1.9.3). Rows carry `classInactive` so callers can grey them.
function isClassInactive(cls) {
  return !!cls && (cls.status === 'completed' || cls.status === 'dropped');
}

function getAllAssignments(semester) {
  const all = [];
  for (const cls of (semester.classes || [])) {
    const classInactive = isClassInactive(cls);
    for (const a of (cls.assignments || [])) {
      all.push({ ...a, classId: cls.id, classCode: cls.code, colorIndex: cls.colorIndex, classIcon: cls.icon, classInactive });
    }
    for (const lec of (cls.lectures || [])) {
      for (const a of (lec.assignments || [])) {
        all.push({ ...a, classId: cls.id, classCode: cls.code, colorIndex: cls.colorIndex, classIcon: cls.icon, classInactive, lectureId: lec.id });
      }
    }
  }
  return all;
}

// #57: the dashboard "deadline radar" (Overdue / Due today / Coming up) shows
// every not-done item with a real due date — assignments, readings AND exams.
// Lectures are excluded on purpose: a lecture is a scheduled event, not a
// deadline; the calendar owns events. `kind` routes each row's click to the
// right detail screen.
//
// #71: completed and dropped classes are skipped, the same rule
// getItemsForDate applies to every other date-driven surface — a class the
// user has finished or dropped stops producing deadlines everywhere at once.
function getAllDeadlineItems(semester) {
  const inactive = new Set(
    (semester.classes || [])
      .filter(c => c.status === 'completed' || c.status === 'dropped')
      .map(c => c.id)
  );
  const all = getAllAssignments(semester)
    .filter(a => !inactive.has(a.classId))
    .map(a => ({ ...a, kind: 'assignment' }));
  for (const cls of (semester.classes || [])) {
    if (inactive.has(cls.id)) continue;
    for (const e of (cls.exams || [])) {
      all.push({
        ...e, kind: 'exam',
        classId: cls.id, classCode: cls.code, colorIndex: cls.colorIndex, classIcon: cls.icon,
      });
    }
  }
  return all;
}

// getAbstractFileByPath only checks Obsidian's in-memory vault index. On
// mobile that index can lag behind disk after a sync tool (e.g. Syncthing)
// writes a file — the note is real but not indexed yet, so the lookup
// fails even though the file exists. openLinkText() resolves through that
// same stale index internally — calling it anyway risks it creating a new
// empty note instead of finding the real one (the bug this pattern is
// already guarding against).
//
// adapter.reconcileFile(path, path, false) forces the vault index to pick
// up a single externally-written file without a full app reload — verified
// against the obsidian-vault-file-refresh community plugin, which uses the
// same call for the same problem. It's NOT in Obsidian's public API
// (obsidian.d.ts has no reindex/reconcile method), so it's wrapped in a
// try/catch: if a future Obsidian version removes or renames it, this
// falls through to the full-reload path below instead of throwing.
async function resolveVaultFile(app, path) {
  let file = app.vault.getAbstractFileByPath(path);
  if (!file && await app.vault.adapter.exists(path)) {
    try {
      await app.vault.adapter.reconcileFile(path, path, false);
      file = app.vault.getAbstractFileByPath(path);
    } catch (e) {
      // private API — fall through to the reload path below
    }
  }
  if (file) return file;
  if (await app.vault.adapter.exists(path)) {
    new ConfirmReloadModal(app).open();
  } else {
    new Notice('Note not found in vault.');
  }
  return null;
}

async function openVaultNote(app, path) {
  const file = await resolveVaultFile(app, path);
  if (file) app.workspace.openLinkText(path, '', false);
}

// Opens `path` in Horus's reader view (a new tab) instead of the default
// markdown editor. Same file-resolution dance as openVaultNote — see
// resolveVaultFile above — then a plain cross-plugin setViewState instead of
// openLinkText. If Horus isn't installed/enabled, Obsidian just doesn't know
// the view type and the tab renders empty; there's no clean way to detect
// that upfront without importing Horus's code, so this stays a no-frills
// best-effort call rather than adding a "is Horus installed" check. #22.
// The file a row's open/Horus buttons point at. An assignment's own Linked
// Note wins; a Reading without one falls back to its linked Library book's
// vault file. Without the fallback only readings that arrived with a
// linkedNote already set (viastudywiz sync) got the buttons — a reading made
// by hand and linked to a book via "Linked book" never did.
function getAssignmentOpenPath(sem, a) {
  const own = (a.linkedNote || '').trim();
  if (own) return own;
  if (a.type !== 'Reading' || !a.linkedBook) return '';
  const res = ((sem && sem.resources) || []).find(r => r.id === a.linkedBook);
  return ((res && res.vaultLink) || '').trim();
}

async function openInHorus(app, path) {
  const file = await resolveVaultFile(app, path);
  if (!file) return;
  const leaf = app.workspace.getLeaf('tab');
  await leaf.setViewState({ type: HORUS_READER_VIEW_TYPE, active: true, state: { filePath: file.path } });
}

function getNextAssignmentDue(cls) {
  const pending = [];
  for (const a of (cls.assignments || [])) {
    if (a.status !== 'done' && a.dueDate) pending.push(a);
  }
  for (const lec of (cls.lectures || [])) {
    for (const a of (lec.assignments || [])) {
      if (a.status !== 'done' && a.dueDate) pending.push(a);
    }
  }
  if (!pending.length) return null;
  return pending.sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
}

function getLecturesSorted(cls) {
  return [...(cls.lectures || [])].sort((a, b) => {
    if (!a.date && !b.date) return 0;
    if (!a.date) return 1;
    if (!b.date) return -1;
    return a.date.localeCompare(b.date);
  });
}

// #69 — the class Lectures tab's rows, in on-screen order: sort direction
// first, then the hide-done toggle. Shared by _renderLectureList and
// _originSequence so prev/next can't drift from what the list shows.
function getLecturesDisplayed(cls) {
  const sorted = getLecturesSorted(cls);
  const ordered = cls.lectureSort === 'desc' ? sorted.reverse() : sorted;
  const showDone = cls.lectureShowDone !== false;
  return ordered.filter(lec => showDone || lec.status !== 'done');
}

// #70 — the lecture detail screen's two sections, Readings and Assignments,
// each after its own hide-done flag (the class tabs' flags, see
// _renderLectureDetail). Shared with _originSequence, which walks Readings
// then Assignments — the same top-to-bottom order the screen shows.
function getLectureAssignmentSections(cls, lec) {
  const all = lec.assignments || [];
  const readingsShowDone = cls.readingsShowDone !== false;
  const assignShowDone = cls.assignShowDone !== false;
  return {
    readings: all.filter(a => a.type === 'Reading' && (readingsShowDone || a.status !== 'done')),
    assignments: all.filter(a => a.type !== 'Reading' && (assignShowDone || a.status !== 'done')),
  };
}

// ─── Bulk lecture paste parsing ───────────────────────────────────────────────

const BULK_MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11,
  dec: 12, december: 12,
};

const BULK_DAY_NUM = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };

// Inverse of BULK_DAY_NUM, indexed by Date.getDay() (0 = Sun). Used to test
// whether a given dateISO falls on one of a class's meetingDays.
const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function isValidYMD(year, month1, day) {
  if (month1 < 1 || month1 > 12 || day < 1) return false;
  const daysInMonth = new Date(year, month1, 0).getDate();
  return day <= daysInMonth;
}

// Parses a single trailing token as a date. Returns ISO string or null.
// Accepted: YYYY-MM-DD · "Aug 24" / "August 24, 2026" / "24 Aug" · 8/24 / 8/24/2026.
// Numeric form reads month-first; auto-flips when the first number can't be a month.
function parseBulkDateToken(token, defaultYear) {
  const t = token.trim();
  if (!t) return null;

  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) {
    const y = +m[1], mo = +m[2], d = +m[3];
    return isValidYMD(y, mo, d) ? makeISO(y, mo, d) : null;
  }

  m = t.match(/^([A-Za-z]+)\.?\s+(\d{1,2})(?:,?\s+(\d{4}))?$/);
  if (m) {
    const mo = BULK_MONTHS[m[1].toLowerCase()];
    if (!mo) return null;
    const y = m[3] ? +m[3] : defaultYear, d = +m[2];
    return isValidYMD(y, mo, d) ? makeISO(y, mo, d) : null;
  }

  m = t.match(/^(\d{1,2})\s+([A-Za-z]+)\.?(?:,?\s+(\d{4}))?$/);
  if (m) {
    const mo = BULK_MONTHS[m[2].toLowerCase()];
    if (!mo) return null;
    const y = m[3] ? +m[3] : defaultYear, d = +m[1];
    return isValidYMD(y, mo, d) ? makeISO(y, mo, d) : null;
  }

  m = t.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/);
  if (m) {
    let mo = +m[1], d = +m[2];
    if (mo > 12 && d <= 12) { const tmp = mo; mo = d; d = tmp; }
    let y = defaultYear;
    if (m[3]) y = m[3].length === 2 ? 2000 + +m[3] : +m[3];
    return isValidYMD(y, mo, d) ? makeISO(y, mo, d) : null;
  }

  return null;
}

// Splits a pasted line into { title, date }. Only a trailing tab- or
// comma-separated token that parses as a date is claimed; commas inside
// titles are safe. Lines that are nothing but a date stay titles.
function splitBulkLine(line, defaultYear) {
  const sepIdx = Math.max(line.lastIndexOf('\t'), line.lastIndexOf(','));
  if (sepIdx > 0) {
    const candidate = line.slice(sepIdx + 1);
    const title = line.slice(0, sepIdx).trim();
    if (title) {
      const iso = parseBulkDateToken(candidate, defaultYear);
      if (iso) return { title, date: iso };
    }
  }
  return { title: line.trim(), date: '' };
}

// Parses the full paste. opts = { startDate: ISO|'' , meetingDays: ['Mon',...] }.
// Auto-dating is active only when both a start date and at least one day are set.
// When active, interior blank lines consume a meeting slot (a skipped date);
// lines with an explicit date do not consume a slot. When inactive, blank
// lines are ignored. Leading/trailing blank lines are always ignored.
function parseBulkLectures(text, opts) {
  const startDate = (opts && opts.startDate) || '';
  const meetingDays = (opts && opts.meetingDays) || [];
  // #66: gate on the day *numbers*, not the raw names. A meetingDays entry
  // outside {Mon..Sun} — a full "Monday" from sync_hold_course.py or a
  // hand-edited data.json, since the chip picker only ever writes DAYS —
  // passes a .length check but drops out of this filter, leaving
  // patternActive true with nothing for nextSlot() to land on: an unbounded
  // loop on the UI thread.
  const dayNums = meetingDays.map(d => BULK_DAY_NUM[d]).filter(n => n !== undefined);
  const patternActive = !!startDate && dayNums.length > 0;
  const defaultYear = startDate ? +startDate.slice(0, 4) : new Date().getFullYear();

  let lines = text.split('\n').map(l => l.replace(/\s+$/, ''));
  while (lines.length && !lines[0].trim()) lines.shift();
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();

  let cursor = null;
  if (patternActive) {
    const start = new Date(startDate + 'T12:00:00');
    cursor = { date: start, dayNums };
  }
  const nextSlot = () => {
    // Bound the scan at 7 — a full week covers any weekday set. dayNums is
    // non-empty whenever patternActive, so this cap is belt-and-braces.
    let guard = 0;
    while (!cursor.dayNums.includes(cursor.date.getDay()) && guard++ < 7) {
      cursor.date.setDate(cursor.date.getDate() + 1);
    }
    const iso = makeISO(cursor.date.getFullYear(), cursor.date.getMonth() + 1, cursor.date.getDate());
    cursor.date.setDate(cursor.date.getDate() + 1);
    return iso;
  };

  const rows = [];
  const counts = { lectures: 0, dated: 0, undated: 0, skipped: 0 };
  for (const raw of lines) {
    if (!raw.trim()) {
      if (patternActive) { rows.push({ kind: 'skip', date: nextSlot() }); counts.skipped++; }
      continue;
    }
    const { title, date } = splitBulkLine(raw, defaultYear);
    if (!title) continue;
    let finalDate = date;
    let source = date ? 'explicit' : 'none';
    if (!date && patternActive) { finalDate = nextSlot(); source = 'pattern'; }
    const wordCount = title.split(/\s+/).filter(Boolean).length;
    const shortTitle = title.length < 20 || wordCount < 3;
    rows.push({ kind: 'lecture', title, date: finalDate, source, shortTitle });
    counts.lectures++;
    if (finalDate) counts.dated++; else counts.undated++;
  }
  return { rows, counts, patternActive };
}

// Parses a bulk-assignment paste. Deliberately simpler than the lecture parser:
// there is no date syntax and no pattern engine — every non-blank line is one
// whole title (commas, page ranges, and chapter lists stay intact), and blank
// lines are ignored everywhere. Due date and type are supplied by the modal,
// not the text.
function parseBulkAssignments(text) {
  const lines = (text || '').split('\n');
  const rows = [];
  for (const raw of lines) {
    const title = raw.trim();
    if (!title) continue;
    rows.push({ title });
  }
  return { rows, counts: { assignments: rows.length } };
}

function getAssignmentsSorted(cls) {
  const items = [];
  for (const a of (cls.assignments || [])) {
    items.push({ assignment: a, lectureId: null });
  }
  for (const lec of getLecturesSorted(cls)) {
    for (const a of (lec.assignments || [])) {
      items.push({ assignment: a, lectureId: lec.id });
    }
  }
  items.sort((a, b) => {
    if (!a.assignment.dueDate && !b.assignment.dueDate) return 0;
    if (!a.assignment.dueDate) return 1;
    if (!b.assignment.dueDate) return -1;
    return a.assignment.dueDate.localeCompare(b.assignment.dueDate);
  });
  return items;
}

function getExamsSorted(cls) {
  return [...(cls.exams || [])].sort((a, b) => {
    if (!a.dueDate && !b.dueDate) return 0;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  });
}

// Pulled out of _renderAssignmentsView so the global Assignments list's own
// filter/sort/show-done logic is a pure function, callable from both the
// screen itself and #14's prev/next (which needs the *same* filtered,
// sorted set the user is actually looking at, not the unfiltered one).
function getGlobalAssignments(sem, { classId = null, type = null, showDone = false, sort = 'due' } = {}) {
  let items = getAllAssignments(sem);

  if (classId)        items = items.filter(a => a.classId === classId);
  if (type)            items = items.filter(a => a.type === type);
  if (!showDone)        items = items.filter(a => a.status !== 'done');
  // Inactive classes' leftovers only show when asked for: Show done, or the
  // class picked in the filter.
  if (!showDone && !classId) items = items.filter(a => !a.classInactive);

  const STATUS_ORDER = { 'overdue': 0, 'today': 1, 'soon': 2, 'upcoming': 3, 'done': 4, 'none': 5 };
  const getUrgency = (a) => a.dueDate ? (getDueInfo(a.dueDate)?.urgency || 'upcoming') : 'none';

  if (sort === 'due') {
    items.sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
  } else if (sort === 'class') {
    items.sort((a, b) => {
      const ca = a.classCode || '', cb = b.classCode || '';
      if (ca !== cb) return ca.localeCompare(cb);
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
  } else if (sort === 'status') {
    items.sort((a, b) => {
      const ua = STATUS_ORDER[getUrgency(a)] ?? 5;
      const ub = STATUS_ORDER[getUrgency(b)] ?? 5;
      if (ua !== ub) return ua - ub;
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });
  }

  return items;
}

function classStatusLabel(status) {
  if (!status) return '—';
  return status.charAt(0).toUpperCase() + status.slice(1);
}

// Conservative semester-name parser. Returns { term, year }, both null unless
// the name contains exactly one recognized term token AND exactly one plausible
// 4-digit year. A wrong guess sorts silently and permanently wrong with no
// visible cause; an honest null is fixable in five seconds. So: guess less.
function parseSemesterName(name) {
  const fail = { term: null, year: null };
  if (typeof name !== 'string') return fail;

  // \b guards reject FA26, 20265, and other near-misses outright.
  const years = name.match(/\b\d{4}\b/g) || [];
  if (years.length !== 1) return fail;

  const year = parseInt(years[0], 10);
  if (year < 1900 || year > 2199) return fail;

  const lower = name.toLowerCase();
  const found = [];
  for (const t of TERMS) {
    if (new RegExp('\\b' + t.toLowerCase() + '\\b').test(lower)) found.push(t);
  }
  if (/\bautumn\b/.test(lower) && found.indexOf('Fall') === -1) found.push('Fall');
  if (found.length !== 1) return fail;

  return { term: found[0], year };
}

function statusLabel(status) {
  if (status === 'done') return 'Done';
  if (status === 'in-progress') return 'In progress';
  return 'Not started';
}

function cycleStatus(status) {
  if (status === 'not-started') return 'in-progress';
  if (status === 'in-progress') return 'done';
  return 'not-started';
}

// #51: one shape family for the 3 states, escalating mark, so it doesn't
// fight #45's type icons when both sit in the same row. Parallel to
// typeIcon()/renderTypeIcon(). Exams are two-state ('not-started'/'done').
const STATUS_ICON = {
  'not-started': 'circle',
  'in-progress': 'circle-dashed',
  'done':        'circle-check',
};

function statusIcon(status) {
  return STATUS_ICON[status] || STATUS_ICON['not-started'];
}

// Prepends the status icon to an already-built status chip/button. The icon
// inherits the chip's per-state colour via currentColor — no inline tint.
function renderStatusIcon(el, status) {
  const span = el.createSpan({ cls: 'hc-status-icon' });
  setIcon(span, statusIcon(status));
  el.prepend(span);
}

function formatDateLong(isoDate) {
  if (!isoDate) return '';
  const d = new Date(isoDate + 'T12:00:00');
  return d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

// Stored as 24h "HH:MM"; displayed per locale by default, or forced to
// 12h/24h by the "Time format" setting (timeFormatSetting) regardless of
// locale. Anchored to an arbitrary date — only the time-of-day portion is
// used.
function formatTimeShort(hhmm) {
  if (!hhmm) return '';
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return '';
  const d = new Date(2000, 0, 1, h, m);
  const opts = { hour: 'numeric', minute: '2-digit' };
  if (timeFormatSetting === '24h') opts.hour12 = false;
  if (timeFormatSetting === '12h') opts.hour12 = true;
  return d.toLocaleTimeString([], opts);
}

function formatTimeRange(startHHMM, endHHMM) {
  return `${formatTimeShort(startHHMM)} – ${formatTimeShort(endHHMM)}`;
}

// Storage stays 24h "HH:MM" everywhere — these only convert for display in
// the custom picker's hour/minute/AM-PM controls.
function parse24hTo12h(hhmm) {
  if (!hhmm) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return null;
  const period = h >= 12 ? 'PM' : 'AM';
  let hour12 = h % 12;
  if (hour12 === 0) hour12 = 12;
  return { hour12, minute: m, period };
}

function to24h(hour12, minute, period) {
  let h = hour12 % 12;
  if (period === 'PM') h += 12;
  return `${String(h).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

// Whether the time picker should show a 24h dial or 12h+AM/PM — follows the
// "Time format" setting when set, otherwise the OS/Obsidian locale's own
// convention (same thing formatTimeShort()'s toLocaleTimeString() follows
// for display), so the picker always agrees with how times are shown
// everywhere else.
function uses24hFormat() {
  if (timeFormatSetting === '24h') return true;
  if (timeFormatSetting === '12h') return false;
  return new Intl.DateTimeFormat([], { hour: 'numeric' }).resolvedOptions().hour12 === false;
}

// Custom time picker — hour/minute dropdowns, replacing the native OS time
// control for 5-minute increments (typical class start times don't need
// finer). 12h locales get an AM/PM toggle styled like the day-toggle chips;
// 24h locales get a single 0–23 hour dropdown and no toggle at all — see
// uses24hFormat(). Storage stays 24h "HH:MM" either way. Renders a starting
// display (defaults to 9:00/09:00 when nothing is set yet) but only calls
// onChange on genuine user interaction — an untouched field leaves the
// underlying value empty, same as the native input did.
function renderTimePicker(contentEl, labelText, initialValue, onChange) {
  const setting = new Setting(contentEl).setName(labelText);
  const wrap = setting.controlEl.createDiv('hc-time-picker');

  if (uses24hFormat()) {
    const parsedHM = (initialValue || '').split(':').map(Number);
    let hour = Number.isNaN(parsedHM[0]) ? 9 : parsedHM[0];
    let minute = Number.isNaN(parsedHM[1]) ? 0 : parsedHM[1];

    const hourSel = wrap.createEl('select', { cls: 'hc-time-select' });
    for (let h = 0; h <= 23; h++) {
      const opt = hourSel.createEl('option', { text: String(h).padStart(2, '0'), value: String(h) });
      if (h === hour) opt.selected = true;
    }

    wrap.createSpan({ cls: 'hc-time-colon', text: ':' });

    const minSel = wrap.createEl('select', { cls: 'hc-time-select' });
    for (let m = 0; m < 60; m += 5) {
      const opt = minSel.createEl('option', { text: String(m).padStart(2, '0'), value: String(m) });
      if (m === minute) opt.selected = true;
    }

    const emit = () => onChange(`${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`);
    hourSel.addEventListener('change', () => { hour = Number(hourSel.value); emit(); });
    minSel.addEventListener('change', () => { minute = Number(minSel.value); emit(); });
    return;
  }

  const parsed = parse24hTo12h(initialValue) || { hour12: 9, minute: 0, period: 'AM' };
  let hour12 = parsed.hour12, minute = parsed.minute, period = parsed.period;

  const hourSel = wrap.createEl('select', { cls: 'hc-time-select' });
  for (let h = 1; h <= 12; h++) {
    const opt = hourSel.createEl('option', { text: String(h), value: String(h) });
    if (h === hour12) opt.selected = true;
  }

  wrap.createSpan({ cls: 'hc-time-colon', text: ':' });

  const minSel = wrap.createEl('select', { cls: 'hc-time-select' });
  for (let m = 0; m < 60; m += 5) {
    const opt = minSel.createEl('option', { text: String(m).padStart(2, '0'), value: String(m) });
    if (m === minute) opt.selected = true;
  }

  const toggle = wrap.createDiv('hc-time-period-toggle');
  const amBtn = toggle.createEl('button', { cls: 'hc-time-period-btn', text: 'AM', type: 'button' });
  const pmBtn = toggle.createEl('button', { cls: 'hc-time-period-btn', text: 'PM', type: 'button' });

  const applyPeriodStyle = () => {
    if (period === 'AM') { amBtn.addClass('hc-time-period-btn--active'); pmBtn.removeClass('hc-time-period-btn--active'); }
    else { pmBtn.addClass('hc-time-period-btn--active'); amBtn.removeClass('hc-time-period-btn--active'); }
  };
  applyPeriodStyle();

  const emit = () => onChange(to24h(hour12, minute, period));

  hourSel.addEventListener('change', () => { hour12 = Number(hourSel.value); emit(); });
  minSel.addEventListener('change', () => { minute = Number(minSel.value); emit(); });
  amBtn.addEventListener('click', () => { period = 'AM'; applyPeriodStyle(); emit(); });
  pmBtn.addEventListener('click', () => { period = 'PM'; applyPeriodStyle(); emit(); });
}

// Month/week grid pills are narrow, so a lecture that picked up a merged
// class time gets a short start-time prefix rather than the full range —
// enough to sort your day at a glance without crowding the cell.
function calItemDisplayTitle(item) {
  if (item.kind === 'lecture' && item.meetingStartTime) {
    return `${formatTimeShort(item.meetingStartTime)} · ${item.title}`;
  }
  return item.title;
}

function resourceStatusLabel(status) {
  if (status === 'done') return 'Done';
  if (status === 'in-progress') return 'In Progress';
  return 'Unread';
}

function cycleResourceStatus(status) {
  if (status === 'unread') return 'in-progress';
  if (status === 'in-progress') return 'done';
  return 'unread';
}

// ─── Calendar helpers ─────────────────────────────────────────────────────────

function makeISO(year, month1, day) {
  return `${year}-${String(month1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function addDaysISO(dateISO, n) {
  const d = new Date(dateISO + 'T12:00:00');
  d.setDate(d.getDate() + n);
  return makeISO(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

function getWeekStartISO(dateISO) {
  const d = new Date(dateISO + 'T12:00:00');
  const daysBack = (d.getDay() + 6) % 7; // Mon = 0
  return addDaysISO(dateISO, -daysBack);
}

// ISO-8601 week number: week 1 is the week containing the year's first
// Thursday (equivalently, the Monday-start week containing Jan 4th).
function getISOWeekNumber(dateISO) {
  const d = new Date(dateISO + 'T12:00:00');
  const dayNum = (d.getDay() + 6) % 7; // Mon = 0
  d.setDate(d.getDate() - dayNum + 3); // nearest Thursday
  const firstThursday = new Date(d.getFullYear(), 0, 4);
  const firstThursdayDayNum = (firstThursday.getDay() + 6) % 7;
  firstThursday.setDate(firstThursday.getDate() - firstThursdayDayNum + 3);
  return 1 + Math.round((d - firstThursday) / (7 * 86400000));
}

// An empty weekend day is skipped outright in the Week agenda rather than
// shown as its own "nothing here" box — most classes never meet weekends, so
// it's dead space most weeks. A weekend day WITH something on it (a
// rescheduled lecture, a Saturday due date) still shows normally.
function isWeekendDate(d) {
  const day = d.getDay();
  return day === 0 || day === 6;
}

// A class meets today by its recurring schedule only when every one of these
// is set and matches: meetingDays includes today's weekday, both times are
// set, and dateISO falls inside startDate/endDate inclusive. Any piece
// missing means no meeting today — this is what keeps every existing vault
// unchanged until all five §1.3 fields are filled in.
function classMeetsOnDate(cls, dateISO, weekdayName) {
  return !!(
    cls.meetingDays?.includes(weekdayName) &&
    cls.meetingStartTime && cls.meetingEndTime &&
    cls.startDate && cls.endDate &&
    dateISO >= cls.startDate && dateISO <= cls.endDate
  );
}

// #41 — a lecture's own meetingStartTime/meetingEndTime, when it has one,
// always wins: unlike the class-schedule stamp below (classMeetsOnDate),
// an explicit override applies regardless of whether the lecture's date
// falls on one of the class's recurring days — that's exactly the case for
// a rescheduled/makeup lecture. Falls back to the class's recurring-
// schedule time ONLY on a day that schedule actually covers; a lecture
// with neither has no time, same as before #41.
function getLectureMeeting(cls, lec, weekdayName) {
  if (lec.meetingStartTime && lec.meetingEndTime) {
    return { startTime: lec.meetingStartTime, endTime: lec.meetingEndTime };
  }
  if (weekdayName === undefined) {
    weekdayName = WEEKDAY_NAMES[new Date(lec.date + 'T12:00:00').getDay()];
  }
  if (lec.date && classMeetsOnDate(cls, lec.date, weekdayName)) {
    return { startTime: cls.meetingStartTime, endTime: cls.meetingEndTime };
  }
  return { startTime: '', endTime: '' };
}

// #41 — location/professor are treated as standing facts about the class
// ("this class meets in Room 214 with Prof. X"), not tied to a specific
// recurring day the way meeting time is — so unlike getLectureMeeting()
// above, these fall back to the class's value unconditionally, on any
// date, not just ones the class's weekly schedule covers.
function getLectureLocation(cls, lec) {
  return lec.location || cls.location || '';
}

function getLectureProfessor(cls, lec) {
  return lec.professorName || cls.professorName || '';
}

function getItemsForDate(sem, dateISO, filterClassId) {
  const items = [];
  const weekdayName = WEEKDAY_NAMES[new Date(dateISO + 'T12:00:00').getDay()];

  for (const cls of (sem.classes || [])) {
    if (filterClassId && cls.id !== filterClassId) continue;
    // Completed/dropped classes stop surfacing on every date-driven surface —
    // Today, Tomorrow, month, and week all read this same list.
    if (cls.status === 'completed' || cls.status === 'dropped') continue;

    for (const lec of (cls.lectures || [])) {
      if (lec.date === dateISO) {
        // #41 — each lecture resolves its own meeting time/location/
        // professor independently (own override, else the class's), rather
        // than stamping one shared class-schedule time onto only the
        // first lecture found for the date — a lecture with its own
        // override must not be overwritten with the class's default just
        // because another lecture happened to be found first.
        const meeting = getLectureMeeting(cls, lec, weekdayName);
        items.push({
          kind: 'lecture', title: lec.title, cls, lec,
          meetingStartTime: meeting.startTime,
          meetingEndTime: meeting.endTime,
          location: getLectureLocation(cls, lec),
          professorName: getLectureProfessor(cls, lec),
        });
      }
    }
    for (const a of (cls.assignments || [])) {
      if (a.dueDate === dateISO) {
        items.push({ kind: 'assignment', title: a.title, cls, assignment: a, lectureId: null });
      }
    }
    for (const lec of (cls.lectures || [])) {
      for (const a of (lec.assignments || [])) {
        if (a.dueDate === dateISO) {
          items.push({ kind: 'assignment', title: a.title, cls, assignment: a, lectureId: lec.id });
        }
      }
    }
    for (const exam of (cls.exams || [])) {
      if (exam.dueDate === dateISO) {
        items.push({ kind: 'exam', title: exam.title, cls, exam });
      }
    }

  }
  return items;
}

function getCalItemStyle(item) {
  if (item.kind === 'lecture') {
    const c = getColor(item.cls.colorIndex);
    return { color: c.accent, bg: c.bg };
  }
  if (item.kind === 'exam')       return getTypeStyle('Exam');
  if (item.kind === 'assignment') return getTypeStyle(item.assignment.type);
  return { color: '#666', bg: '#F0F0F0' };
}

// #58 — a day's items already arrive class-grouped (getItemsForDate loops
// classes outermost), so a run of ≥2 adjacent items sharing a class gets a
// colour rail down its left edge to read as one block. Returns a parallel
// array: null for a lone item, else 'first' | 'mid' | 'last' within its run.
function markClassRuns(items) {
  return items.map((it, i) => {
    const sameP = i > 0 && items[i - 1].cls.id === it.cls.id;
    const sameN = i < items.length - 1 && items[i + 1].cls.id === it.cls.id;
    if (!sameP && !sameN) return null;
    return !sameP ? 'first' : !sameN ? 'last' : 'mid';
  });
}

// Calendar legend-as-filter predicate — module-level and pure so it can be
// unit-tested without DOM (see test/_bootstrap.js). A class toggle gates
// every item from that class; a type toggle additionally gates
// assignment/exam items by their type ('Exam' is one of the type toggles,
// even though it's a separate item kind — see CAL_LEGEND_TYPES).
function calLegendFilterPasses(item, filterClassIds, filterTypes) {
  if (!filterClassIds[item.cls.id]) return false;
  if (item.kind === 'exam')       return !!filterTypes['Exam'];
  // #68 — fold a type with no legend dot ('Quiz' from external data, or none
  // at all) into 'Other'. Indexing on the raw type yielded undefined for those,
  // so they vanished from both grids with no toggle that could bring them back.
  // 'Other' is the same fallback getTypeStyle()/typeIcon() already use, and the
  // only key the user can actually reach. calItemTypeKey() itself stays as-is:
  // the calendar pill still draws Quiz's own icon through it.
  if (item.kind === 'assignment') {
    const key = calItemTypeKey(item);
    return !!filterTypes[CAL_LEGEND_TYPES.includes(key) ? key : 'Other'];
  }
  return true; // lecture — class check above is the only gate
}

// ─── Plugin ───────────────────────────────────────────────────────────────────

// #10: coerce a loaded device-settings blob into a complete object so
// callers never hit undefined, whatever shape the file (or a legacy inline
// block) was in. `null`/garbage → all defaults.
function normalizeSettings(obj, defaultScale) {
  const s = obj && typeof obj === 'object' ? obj : {};
  return {
    einkMode: s.einkMode === true,
    mobileScale: typeof s.mobileScale === 'number' ? s.mobileScale : defaultScale,
    timeFormat: ['auto', '12h', '24h'].includes(s.timeFormat) ? s.timeFormat : 'auto',
  };
}

// #130: backup + restore of data.json (ported from upstream 1.16.0, trimmed to this fork's
// data model). The wrapper is { holdCourseBackup: 1, pluginVersion, exported, data }.
// Device settings (device-settings.json, #10) are never in a backup and never touched by a
// restore: grayscale mode, view scale and time format stay as this device has them.
// A legacy inline `data.settings` block in a backup is dropped for the same reason.
// A backup with a higher format number or dataVersion came from a newer build and is refused:
// this build could drop what it doesn't know. pluginVersion is informational only, because the
// fork's version line (1.8.0-fm.N) isn't comparable with upstream's.
const BACKUP_FORMAT = 1;

function parseBackup(text) {
  let obj;
  try { obj = JSON.parse(text); } catch (e) { return { error: 'This file isn\u2019t a Hold Course backup: it isn\u2019t valid JSON.' }; }
  if (!obj || typeof obj !== 'object' || Array.isArray(obj) || !('holdCourseBackup' in obj)) {
    return { error: 'This file isn\u2019t a Hold Course backup. Make one with Export backup.' };
  }
  const data = obj.data;
  const newer = (typeof obj.holdCourseBackup === 'number' && obj.holdCourseBackup > BACKUP_FORMAT)
    || (!!data && typeof data.dataVersion === 'number' && data.dataVersion > CURRENT_DATA_VERSION);
  if (newer) {
    return { error: 'This backup was made by a newer Hold Course than the one installed. Update Hold Course first, then restore.' };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.semesters)) {
    return { error: 'This backup has no Hold Course data in it.' };
  }
  return { backup: { pluginVersion: String(obj.pluginVersion || ''), exported: String(obj.exported || ''), data } };
}

// What the restore preview counts. Removed (hidden) semesters count too: a restore brings them back.
function backupCounts(data) {
  const sems = (data && data.semesters) || [];
  const c = { semesters: sems.length, classes: 0, lectures: 0, assignments: 0, exams: 0, resources: 0 };
  for (const sem of sems) {
    c.resources += (sem.resources || []).length;
    for (const cls of (sem.classes || [])) {
      c.classes++;
      c.assignments += (cls.assignments || []).length;
      c.exams += (cls.exams || []).length;
      for (const lec of (cls.lectures || [])) {
        c.lectures++;
        c.assignments += (lec.assignments || []).length;
      }
    }
  }
  return c;
}

const BACKUP_COUNT_ROWS = [
  ['semesters', 'Semesters'], ['classes', 'Classes'], ['lectures', 'Lectures'],
  ['assignments', 'Assignments and readings'], ['exams', 'Exams'], ['resources', 'Library resources'],
];

// The backup's data as this device should hold it: a deep copy without device settings.
function dataFromBackup(backup) {
  const d = JSON.parse(JSON.stringify(backup.data));
  delete d.settings;
  return d;
}

class HoldCoursePlugin extends Plugin {
  // #86: the plugin id changed from 'hold-course' to 'its-hold-course', so Obsidian looks in a
  // new folder. If this one has no data.json yet, copy the old folder's files over raw (text in,
  // same text out; ItsWiz compares data.json as text). Never overwrites, never deletes the old folder.
  async _migrateLegacyData() {
    try {
      const adapter = this.app.vault.adapter;
      const dir = this.manifest.dir;
      const oldDir = dir.replace(/[^/]+$/, 'hold-course');
      if (oldDir === dir || await adapter.exists(`${dir}/data.json`)) return;
      for (const f of ['data.json', 'device-settings.json']) {
        if (await adapter.exists(`${oldDir}/${f}`) && !(await adapter.exists(`${dir}/${f}`))) {
          await adapter.write(`${dir}/${f}`, await adapter.read(`${oldDir}/${f}`));
        }
      }
    } catch (e) {
      console.error('Hold Course: legacy data migration failed', e);
    }
  }

  async onload() {
    await this._migrateLegacyData();
    this.data = await this.loadData() || { currentSemesterId: null, semesters: [] };
    const defaultScale = Platform.isMobile ? 1.1 : 1.0;

    // #10: device-local settings (grayscale mode, view scale) persist to
    // their own file, not inside data.json. That way viastudywiz's content
    // sync can rewrite data.json wholesale without clobbering per-device
    // prefs, and this plugin writing prefs can't clobber synced content.
    // Migrate a legacy inline `settings` block out on first load; the
    // migration save below then strips the now-dead key from data.json.
    const inlineSettings = this.data.settings;
    delete this.data.settings;
    const diskSettings = await this._loadSettingsFile();
    this.settings = normalizeSettings(diskSettings || inlineSettings, defaultScale);
    if (!diskSettings && inlineSettings) await this.saveSettings();

    this.applyEinkClass();
    this.applyMobileScale();
    this.applyTimeFormat();

    this.addSettingTab(new HoldCourseSettingTab(this.app, this));
    this.api = { version: EXTERNAL_API_VERSION, update: (mutate, opts) => this._externalUpdate(mutate, opts) };

    // Load-time schema guard (hold-course#63). A data.json stamped higher than
    // this build knows was written by a newer sync_hold_course.py — a field or
    // value in it may mean something this code doesn't expect. Warn loudly but
    // still load: locking the user out of their own course view over a version
    // skew is worse than rendering it with one unfamiliar key ignored. The
    // sibling guard in sync_hold_course.py is the strict half — it refuses to
    // write. Lower/absent versions fall through to _migrateDataVersion as before.
    if (typeof this.data.dataVersion === 'number' && this.data.dataVersion > CURRENT_DATA_VERSION) {
      const msg = `Hold Course: data.json is version ${this.data.dataVersion}, but this build only knows ${CURRENT_DATA_VERSION}. `
        + `It was written by a newer sync. Update the plugin (install.sh) — some fields may not render correctly until you do.`;
      console.warn(msg);
      new Notice(msg, 10000);
    }

    // Additive migrations: only ever write keys that were absent. saveData
    // directly rather than save() — no views exist yet at this point.
    let changed = this._migrateSemesters();
    if (this._migrateDataVersion()) changed = true;
    if (inlineSettings) changed = true; // drop the moved-out `settings` key
    if (changed) await this.saveData(this.data);

    this.registerEvent(this.app.vault.on('rename', async (file, oldPath) => {
      if (remapNotePaths(this.data, oldPath, file && file.path)) {
        await this.save();
        this.refreshMainView();
      }
    }));

    // #85 (from upstream 1.9.2): onExternalSettingsChange doesn't fire on
    // the receiving device when a sync tool writes data.json (seen on
    // Android), so check on resume and once a minute too.
    const check = () => this._reloadIfChanged();
    this.registerDomEvent(window, 'focus', check);
    this.registerDomEvent(document, 'visibilitychange', () => {
      if (document.visibilityState === 'visible') check();
    });
    this.registerInterval(window.setInterval(check, 60 * 1000));

    this.registerView(VIEW_TYPE, (leaf) => new HoldCourseView(leaf, this));
    this.registerView(TODAY_VIEW_TYPE, (leaf) => new HoldCourseTodayView(leaf, this));
    // Registered here too (not just by Horus itself) so the "Open in Horus"
    // button's icon renders correctly regardless of plugin load order.
    // addIcon() is idempotent — re-registering the same id is harmless. #22.
    addIcon(HORUS_ICON_ID, HORUS_ICON_SVG);

    this.addRibbonIcon('graduation-cap', 'Hold Course', () => this.activateView());
    this.addRibbonIcon('calendar-clock', 'Hold Course — Today', () => this.activateTodayView());

    this.addCommand({ id: 'export-backup', name: 'Export backup (JSON)', callback: () => this.exportBackup() });
    this.addCommand({ id: 'restore-backup', name: 'Restore backup (JSON)', callback: () => this.startRestore() });
    this.addCommand({
      id: 'open-hold-course',
      name: 'Open Hold Course',
      callback: () => this.activateView(),
    });

    this.addCommand({
      id: 'open-hold-course-today',
      name: 'Open Hold Course — Today',
      callback: () => this.activateTodayView(),
    });

    this.addCommand({
      id: 'hc-add-class',
      name: 'Add a class',
      callback: () => {
        const sem = this._getActiveSemester();
        if (!sem) { new Notice('No active semester. Create one in Hold Course first.'); return; }
        new AddClassModal(this.app, this, sem.id, () => this.save()).open();
      },
    });

    this.addCommand({
      id: 'hc-open-calendar',
      name: 'Open calendar',
      callback: () => this.activateAndNavigate('calendar'),
    });

    this.addCommand({
      id: 'hc-show-global-assignments',
      name: 'Show global assignments',
      callback: () => this.activateAndNavigate('assignments'),
    });

    // No hc-nav-back/hc-nav-forward commands: #35 replaced them with
    // Obsidian's own history, so Navigate back/forward (Mod+Alt+Left/Right),
    // the pane's header arrows and the mobile two-finger swipe all drive
    // Hold Course directly. Two commands doing the same job as the app's own
    // would just be a second, worse entry point.
    this.addCommand({
      id: 'hc-add-library-resource',
      name: 'Add a library resource',
      callback: () => {
        const sem = this._getActiveSemester();
        if (!sem) { new Notice('No active semester. Create one in Hold Course first.'); return; }
        new AddResourceModal(this.app, this, sem.id, sem.classes, () => this.save()).open();
      },
    });

    this.addCommand({
      id: 'hc-add-lecture',
      name: 'Add a lecture',
      callback: () => {
        const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
        const view = leaf?.view instanceof HoldCourseView ? leaf.view : null;
        if (!view || view.screen !== 'class' || !view.currentClassId) {
          new Notice('Navigate to a class first to add a lecture.');
          return;
        }
        // This command is class-scoped, so the semester must be the one the
        // class is actually in — which is not always the current semester once
        // Courses can show a class without switching terms.
        const sem = view._getViewedSemester();
        if (!sem) { new Notice('No active semester. Create one in Hold Course first.'); return; }
        new AddLectureModal(this.app, this, sem.id, view.currentClassId, () => {
          this.save();
          view.render();
        }).open();
      },
    });

    this.addCommand({
      id: 'hc-add-assignment',
      name: 'Add an assignment',
      callback: () => {
        const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
        const view = leaf?.view instanceof HoldCourseView ? leaf.view : null;
        if (!view || view.screen !== 'class' || !view.currentClassId) {
          new Notice('Navigate to a class first to add an assignment.');
          return;
        }
        // Class-scoped: resolve the semester the class is in, not the current one.
        const sem = view._getViewedSemester();
        if (!sem) { new Notice('No active semester. Create one in Hold Course first.'); return; }
        const cls = (sem.classes || []).find(c => c.id === view.currentClassId);
        if (!cls) { new Notice('Could not find the current class.'); return; }
        new AddAssignmentModal(this.app, this, sem.id, cls, () => {
          this.save();
          view.render();
        }).open();
      },
    });

    this.app.workspace.onLayoutReady(() => {
      this.activateTodayView();
    });
  }

  onunload() {
    document.body.classList.remove('hc-eink');
  }

  applyEinkClass() {
    einkActive = this.settings.einkMode;
    document.body.classList.toggle('hc-eink', einkActive);
  }

  applyTimeFormat() {
    timeFormatSetting = this.settings.timeFormat;
  }

  applyMobileScale() {
    document.body.style.setProperty('--hc-mobile-scale', this.settings.mobileScale);
  }

  refreshAllViews() {
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
      if (leaf.view instanceof HoldCourseView) leaf.view.refresh();
    }
    this.refreshTodayView();
  }

  // #2: fires when an external process (e.g. a user's own sync script)
  // modifies data.json on disk, so changes show up without an Obsidian
  // restart. Deliberately a plain reload, not a merge: if an in-app edit
  // is mid-flight — mutated in memory but not yet written to disk — at
  // the exact same instant this fires, it's silently discarded in favor
  // of the on-disk version. A "flush before reload" approach (save
  // current in-memory state first) was considered and rejected: it would
  // overwrite the external change with our own stale copy before ever
  // reading it, defeating the purpose of this hook. A real fix would mean
  // merging field-by-field instead of replacing this.data wholesale — a
  // genuine data-load redesign, not a small addition. Given nearly every
  // action in this plugin already saves immediately after mutating data,
  // the actual unsaved-edit window is already close to zero in practice.
  // Accepting this as a known, low-probability limitation rather than
  // building the merge path preemptively. (LiveAQuietLife/Claude,
  // 2026-08-30 — see issue #2)
  async onExternalSettingsChange() {
    const fresh = await this.loadData() || { currentSemesterId: null, semesters: [] };
    delete fresh.settings; // legacy key if an old-format data.json was synced in; prefs live in device-settings.json now (#10)
    // The sync script and Syncthing rewrite data.json often, usually with
    // nothing changed. Repainting on every write made the open screen jump
    // back to the top for no visible reason — it read as Obsidian
    // "restarting". Only repaint when the content actually differs.
    if (JSON.stringify(fresh) === JSON.stringify(this.data)) return;
    this._replaceData(fresh);
  }

  // One stat() per call; only a changed mtime/size reads the file, and
  // onExternalSettingsChange's content guard turns our own saves into no-ops.
  // Compares "different", not "newer": Syncthing keeps the source's mtime.
  // While a modal or a form field is open, a swap would leave it editing
  // stale objects, so the stamp isn't recorded and the next trigger retries.
  async _reloadIfChanged() {
    if (this._reloading) return; // focus + visibilitychange fire together on Android resume
    this._reloading = true;
    try {
      const st = await this.app.vault.adapter.stat(`${this.manifest.dir}/data.json`).catch(() => null);
      const stamp = st && `${st.mtime}:${st.size}`;
      if (!stamp || stamp === this._diskStamp) return;
      if (document.querySelector('.modal-container')) return;
      const a = document.activeElement;
      if (a && a.matches && a.matches('input, textarea, select') && a.closest('.hc-root, .hc-today-root')) return;
      this._diskStamp = stamp;
      await this.onExternalSettingsChange();
    } finally {
      this._reloading = false;
    }
  }

  // #73: capture any focused-but-unsaved notes field BEFORE the swap below
  // orphans the entity its blur handler points at, then reapply it to the
  // fresh graph after the repaint. See HoldCourseView's unsaved-notes block.
  _replaceData(fresh) {
    const views = this.app.workspace.getLeavesOfType(VIEW_TYPE)
      .map(leaf => leaf.view)
      .filter(view => view instanceof HoldCourseView);
    const pending = views.map(view => view._captureDirtyNote());
    this.data = fresh;
    this.refreshTodayView();
    this.refreshMainView();

    views.forEach((view, i) => { if (pending[i]) view._restoreDirtyNote(pending[i]); });
  }

  // #84: `mutate` gets a copy of the content and must be synchronous. From the
  // clone to the swap there is no await, so an edit the user makes while
  // ItsWiz works can't land in between and be overwritten. One save and one
  // repaint per call, and only when something changed.
  // `{ userEdits: true }` skips the guard: it is for replaying edits the user
  // made in Hold Course on another device (ItsWiz' Boox merge), which are the
  // user's own and so may touch status, grades and notes.
  async _externalUpdate(mutate, { userEdits = false } = {}) {
    const links = new Set();
    for (const { item } of indexById(this.data).values()) {
      if (item.vaultLink) links.add(item.vaultLink);
      if (item.linkedNote) links.add(item.linkedNote);
    }
    const exists = new Map(await Promise.all(
      [...links].map(async p => [p, await this.app.vault.adapter.exists(p)])));

    const draft = structuredClone(this.data);
    const result = mutate(draft);
    if (result instanceof Promise) throw new Error('Hold Course API: update() takes a synchronous function');
    const restored = userEdits ? [] : guardExternalUpdate(this.data, draft, p => exists.get(p) ?? true);
    if (restored.length) console.warn('Hold Course API: restored fields the writer does not own:', restored);
    if (JSON.stringify(draft) !== JSON.stringify(this.data)) {
      this._replaceData(draft);
      await this.saveData(this.data);
    }
    return { result, restored };
  }

  async activateView() {
    const { workspace } = this.app;
    let leaf = workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!leaf) {
      leaf = workspace.getLeaf('tab');
      await leaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    workspace.revealLeaf(leaf);
  }

  async activateTodayView() {
    const { workspace } = this.app;
    if (workspace.getLeavesOfType(TODAY_VIEW_TYPE).length) return;
    const leaf = workspace.getRightLeaf(false);
    await leaf.setViewState({ type: TODAY_VIEW_TYPE, active: true });
    workspace.revealLeaf(leaf);
  }

  async activateAndNavigate(screen) {
    await this.activateView();
    const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (leaf?.view instanceof HoldCourseView) leaf.view.navigate(screen);
  }

  _getActiveSemester() {
    const id = this.data.currentSemesterId;
    return this.data.semesters.find(s => s.id === id) || null;
  }

  refreshTodayView() {
    const leaves = this.app.workspace.getLeavesOfType(TODAY_VIEW_TYPE);
    for (const leaf of leaves) {
      if (leaf.view instanceof HoldCourseTodayView) leaf.view.render();
    }
  }

  // Companion to refreshTodayView() — same pattern, main dashboard view.
  // Used by onExternalSettingsChange (#2) since a reload from disk needs
  // to repaint whatever screen the user's currently looking at, not just
  // the Today sidebar.
  refreshMainView() {
    const leaves = this.app.workspace.getLeavesOfType(VIEW_TYPE);
    for (const leaf of leaves) {
      if (leaf.view instanceof HoldCourseView) leaf.view.refresh();
    }
  }

  async save() {
    await this.saveData(this.data);
    this.refreshTodayView();
  }

  // ─── #130 backup and restore ───────────────────────────────────────────────

  _backupText() {
    return JSON.stringify({
      holdCourseBackup: BACKUP_FORMAT,
      pluginVersion: (this.manifest && this.manifest.version) || '',
      exported: new Date().toISOString(),
      data: this.data,
    }, null, 2);
  }

  // A new file in the vault root; never overwrites ("name 2.json" when taken).
  async _writeNewExport(name, text) {
    const vault = this.app.vault;
    const base = name.replace(/\.json$/, '');
    let path = name;
    for (let i = 2; vault.getAbstractFileByPath(path); i++) path = `${base} ${i}.json`;
    await vault.create(path, text);
    return path;
  }

  async exportBackup() {
    try {
      const path = await this._writeNewExport('Hold Course backup ' + getTodayISO() + '.json', this._backupText());
      new Notice('Backup saved: ' + path);
      return path;
    } catch (e) {
      console.error('Hold Course: backup failed', e);
      new Notice('Backup failed: ' + (e.message || e));
      return null;
    }
  }

  // The vault's .json files that carry the backup wrapper, newest first. Newer-version
  // ones are listed too, so choosing one says why it can't be restored.
  async findBackupFiles() {
    const out = [];
    for (const f of this.app.vault.getFiles()) {
      if (f.extension !== 'json') continue;
      try {
        if ((await this.app.vault.cachedRead(f)).includes('"holdCourseBackup"')) out.push(f);
      } catch (e) { /* unreadable: not offered */ }
    }
    return out.sort((a, b) => ((b.stat && b.stat.mtime) || 0) - ((a.stat && a.stat.mtime) || 0));
  }

  async startRestore() {
    const files = await this.findBackupFiles();
    if (!files.length) {
      new Notice('No Hold Course backups in this vault. Export backup makes one. To use a backup from somewhere else, copy it into the vault first.', 10000);
      return;
    }
    new BackupPickSuggestModal(this.app, files, f => this.previewRestore(f)).open();
  }

  async previewRestore(file) {
    let text;
    try {
      text = await this.app.vault.read(file);
    } catch (e) {
      new Notice('Couldn\u2019t read ' + file.path + ': ' + (e.message || e));
      return;
    }
    const res = parseBackup(text);
    if (res.error) { new Notice(res.error, 10000); return; }
    new RestoreBackupModal(this.app, this, file, res.backup).open();
  }

  // Replaces data.json's content with the backup's. The current data is saved as a new
  // backup first; if that can't be written, nothing changes. device-settings.json is untouched.
  // Returns the snapshot's path, or null.
  async restoreBackup(backup) {
    let snapshot;
    try {
      snapshot = await this._writeNewExport('Hold Course backup before restore ' + getTodayISO() + '.json', this._backupText());
    } catch (e) {
      console.error('Hold Course: snapshot before restore failed', e);
      new Notice('Restore stopped: your current data couldn\u2019t be saved first (' + (e.message || e) + '). Nothing changed.', 10000);
      return null;
    }
    this.data = dataFromBackup(backup);
    this._migrateSemesters();
    this._migrateDataVersion();
    await this.save();
    this.refreshMainView();
    new Notice('Backup restored. Your data from before the restore is in ' + snapshot + '.', 10000);
    return snapshot;
  }

  // #10: device-local settings live beside data.json in their own file.
  // loadData()/saveData() only ever touch data.json, so these go through
  // the vault adapter directly. Read/parse failures fall back to null so
  // onload can apply defaults rather than crash on a hand-mangled file.
  _settingsFilePath() {
    return `${this.manifest.dir}/device-settings.json`;
  }

  async _loadSettingsFile() {
    try {
      const path = this._settingsFilePath();
      if (!(await this.app.vault.adapter.exists(path))) return null;
      return JSON.parse(await this.app.vault.adapter.read(path));
    } catch (e) {
      console.error('Hold Course: could not read device-settings.json', e);
      return null;
    }
  }

  async saveSettings() {
    try {
      await this.app.vault.adapter.write(
        this._settingsFilePath(),
        JSON.stringify(this.settings, null, 2),
      );
    } catch (e) {
      console.error('Hold Course: could not write device-settings.json', e);
    }
  }

  // ─── Semester helpers ──────────────────────────────────────────────────────

  // One-time parse of term + year out of existing semester names. Guarded on the
  // *presence* of the key, not its truthiness, so a semester that parsed to null
  // (or that the user deliberately cleared) is never re-guessed on a later load.
  // Returns true if anything changed.
  _migrateSemesters() {
    let changed = false;
    for (const sem of (this.data.semesters || [])) {
      if ('term' in sem) continue;
      const parsed = parseSemesterName(sem.name || '');
      sem.term = parsed.term;
      sem.year = parsed.year;
      changed = true;
    }
    return changed;
  }

  // Migration #2. There is deliberately nothing to rewrite: `removed` is
  // presence-based, so an unstamped file already reads correctly as
  // "every semester visible". This writes the stamp and only the stamp, so that
  // migration #3 has a shape number to branch on instead of guessing from keys.
  _migrateDataVersion() {
    if ('dataVersion' in this.data) return false;
    this.data.dataVersion = CURRENT_DATA_VERSION;
    return true;
  }

  getCurrentSemester() {
    const sems = this.data.semesters || [];
    const byId = sems.find(s => s.id === this.data.currentSemesterId);
    // A removed semester must never be the current one. The invariant is enforced
    // at removal time; re-checking on read self-heals a hand-edited data.json
    // rather than showing a semester the switcher refuses to list.
    if (byId && !isSemesterRemoved(byId)) return byId;
    // Rank the fallback by timeline, not array order. Falling back to sems[0]
    // here would reintroduce exactly the bug fixed in 1.5.1's deleteSemester.
    // sems[0] survives only as a last resort for the degenerate case where every
    // semester is removed — showing something beats showing nothing.
    const fallbackId = this._mostRecentSemesterId();
    return sems.find(s => s.id === fallbackId) || sems[0] || null;
  }

  // Semesters the switcher draws. Courses deliberately does NOT use this — it is
  // the cross-semester record and shows everything regardless.
  visibleSemesters() {
    return (this.data.semesters || []).filter(s => !isSemesterRemoved(s));
  }

  removedSemesters() {
    return (this.data.semesters || []).filter(s => isSemesterRemoved(s));
  }

  // Hides a semester from the switcher. Nothing else changes: the object stays in
  // semesters[] with all its contents, and Courses keeps showing its classes as
  // fully editable. Refuses to hide the last visible semester — that would leave
  // the switcher with nothing to name and no route back except the restore list.
  removeSemesterFromList(id) {
    const sem = (this.data.semesters || []).find(s => s.id === id);
    if (!sem || isSemesterRemoved(sem)) return false;
    if (this.visibleSemesters().length <= 1) return false;
    sem.removed = true;
    if (this.data.currentSemesterId === id) {
      this.data.currentSemesterId = this._mostRecentSemesterId();
    }
    return true;
  }

  // The way back. Restores and selects in one action — you came here to go there.
  restoreSemester(id) {
    const sem = (this.data.semesters || []).find(s => s.id === id);
    if (!sem) return false;
    delete sem.removed;
    this.data.currentSemesterId = id;
    return true;
  }

  setCurrentSemester(id) {
    this.data.currentSemesterId = id;
  }

  addSemester(name, term = null, year = null) {
    const sem = {
      id: generateId(),
      name: name.trim(),
      term: term || null,
      year: (typeof year === 'number' && !isNaN(year)) ? year : null,
      classes: [],
    };
    if (!this.data.semesters) this.data.semesters = [];
    this.data.semesters.push(sem);
    if (!this.data.currentSemesterId) this.data.currentSemesterId = sem.id;
    return sem;
  }

  updateSemester(id, updates) {
    const sem = (this.data.semesters || []).find(s => s.id === id);
    if (!sem) return;
    if (typeof updates.name === 'string') sem.name = updates.name.trim();
    if ('term' in updates) sem.term = updates.term || null;
    if ('year' in updates) {
      sem.year = (typeof updates.year === 'number' && !isNaN(updates.year))
        ? updates.year
        : null;
    }
  }

  deleteSemester(id) {
    this.data.semesters = (this.data.semesters || []).filter(s => s.id !== id);
    if (this.data.currentSemesterId === id) {
      this.data.currentSemesterId = this._mostRecentSemesterId();
    }
  }

  // Which semester to land on after the current one goes away — by deletion or by
  // removal from the list. Most recent by timeline position, matching how Courses
  // orders them. Undated semesters lose to any dated one; if every survivor is
  // undated there is no basis to prefer one, so the first is as good an answer as
  // any. Only visible semesters are candidates: landing on a removed one would put
  // the switcher on a semester it refuses to list.
  _mostRecentSemesterId() {
    const sems = this.visibleSemesters();
    if (!sems.length) return null;
    let best = sems[0];
    let bestRank = semesterRank(best);
    for (let i = 1; i < sems.length; i++) {
      const rank = semesterRank(sems[i]);
      if (rank === null) continue;
      if (bestRank === null || rank > bestRank) {
        best = sems[i];
        bestRank = rank;
      }
    }
    return best.id;
  }

  // ─── Class helpers ─────────────────────────────────────────────────────────

  addClass(semesterId, classData) {
    const sem = this.data.semesters.find(s => s.id === semesterId);
    if (!sem) return null;
    const colorIndex = sem.classes.length % COLOR_PALETTE.length;
    const cls = {
      id: generateId(),
      colorIndex,
      code: classData.code.trim(),
      name: classData.name.trim(),
      courseUrl: (classData.courseUrl || '').trim(),
      meetingLink: (classData.meetingLink || '').trim(),
      professorName: classData.professorName.trim(),
      professorEmail: classData.professorEmail.trim(),
      officeHours: (classData.officeHours || '').trim(),
      taName: (classData.taName || '').trim(),
      taEmail: (classData.taEmail || '').trim(),
      taOfficeHours: (classData.taOfficeHours || '').trim(),
      meetingDays: classData.meetingDays || [],
      location: (classData.location || '').trim(),
      startDate: classData.startDate || '',
      endDate: classData.endDate || '',
      meetingStartTime: classData.meetingStartTime || '',
      meetingEndTime: classData.meetingEndTime || '',
      icon: (classData.icon || '').trim(),
      lectures: [],
      assignments: [],
      exams: [],
      resources: [],
    };
    sem.classes.push(cls);
    return cls;
  }

  updateClass(semesterId, classId, updates) {
    const cls = this.findClass(semesterId, classId);
    if (cls) Object.assign(cls, updates);
  }

  // #85 (from upstream 1.9.2/1.9.3): ids of resources that a class other
  // than classId still needs by linkedBook, tagged to it or not.
  _linkedElsewhere(sem, classId) {
    const out = new Set();
    for (const c of (sem.classes || [])) {
      if (c.id === classId) continue;
      for (const a of this._allClassAssignments(c)) if (a.linkedBook) out.add(a.linkedBook);
    }
    return out;
  }

  // Resources tagged to classId, split by what deleting the class does to
  // them: used only by this class → deleted; still tagged to another live
  // class or linked from one → kept, just untagged.
  _classResourcePlan(semesterId, classId) {
    const sem = (this.data.semesters || []).find(s => s.id === semesterId);
    if (!sem) return { toDelete: [], toUntag: [] };
    const liveIds = new Set((sem.classes || []).map(c => c.id));
    const linked = this._linkedElsewhere(sem, classId);
    const toDelete = [], toUntag = [];
    for (const r of (sem.resources || [])) {
      const ids = r.classIds || [];
      if (!ids.includes(classId)) continue;
      const others = ids.filter(id => id !== classId && liveIds.has(id));
      (others.length === 0 && !linked.has(r.id) ? toDelete : toUntag).push(r);
    }
    return { toDelete, toUntag };
  }

  deleteClass(semesterId, classId) {
    const sem = this.data.semesters.find(s => s.id === semesterId);
    if (!sem) return;
    const { toDelete, toUntag } = this._classResourcePlan(semesterId, classId);
    for (const r of toUntag) r.classIds = (r.classIds || []).filter(id => id !== classId);
    const gone = new Set(toDelete.map(r => r.id));
    sem.resources = (sem.resources || []).filter(r => !gone.has(r.id));
    sem.classes = sem.classes.filter(c => c.id !== classId);
  }

  findClass(semesterId, classId) {
    const sem = this.data.semesters.find(s => s.id === semesterId);
    return sem ? sem.classes.find(c => c.id === classId) : null;
  }

  // Every assignment on a class, class-level and lecture-nested alike. Both
  // places hold real assignments and both can carry a linkedBook.
  _allClassAssignments(cls) {
    const out = [...(cls.assignments || [])];
    for (const lec of (cls.lectures || [])) out.push(...(lec.assignments || []));
    return out;
  }

  // Semesters a class can be moved into. Removed semesters are deliberately
  // absent: removal takes away routes to a semester, and the answer is always
  // "restore it first". A move target list including them would be a second
  // route, reintroducing exactly what removal exists to prevent.
  moveTargetsFor(sourceSemesterId) {
    return this.visibleSemesters().filter(s => s.id !== sourceSemesterId);
  }

  // Moves a class, with everything inside it, into another semester.
  //
  // lectures/assignments/exams live *on* the class object and travel for free.
  // Resources do not: they live at sem.resources[] and only point at classes via
  // classIds, so they have to be handled explicitly or the class arrives with an
  // empty Library and its linkedBook references stop resolving.
  moveClass(sourceSemesterId, targetSemesterId, classId) {
    if (sourceSemesterId === targetSemesterId) return false;
    const source = (this.data.semesters || []).find(s => s.id === sourceSemesterId);
    const target = (this.data.semesters || []).find(s => s.id === targetSemesterId);
    if (!source || !target || isSemesterRemoved(target)) return false;

    const idx = (source.classes || []).findIndex(c => c.id === classId);
    if (idx === -1) return false;
    const cls = source.classes[idx];

    // Which resources this class actually depends on: the ones tagged to it, plus
    // any it links to without being tagged (possible if a tag was removed after
    // the link was made). Catching both means no linkedBook is left behind.
    const linked = new Set(
      this._allClassAssignments(cls).map(a => a.linkedBook).filter(Boolean)
    );
    const relevant = (source.resources || []).filter(
      r => (r.classIds || []).includes(classId) || linked.has(r.id)
    );

    if (!target.resources) target.resources = [];
    const idMap = new Map();
    // #85 (from upstream 1.9.3): a staying class's reading can link a book
    // without tagging it; moving that record broke the reading's link.
    const liveIds = new Set((source.classes || []).map(c => c.id));
    const linkedElsewhere = this._linkedElsewhere(source, classId);

    for (const res of relevant) {
      const remaining = (res.classIds || []).filter(id => id !== classId);
      if (!remaining.some(id => liveIds.has(id)) && !linkedElsewhere.has(res.id)) {
        // Nothing left behind needs it — move the record itself. Same id, so
        // linkedBook keeps resolving with no remap.
        source.resources = source.resources.filter(r => r.id !== res.id);
        res.classIds = [classId];
        target.resources.push(res);
      } else {
        // Classes staying behind still reference it. Copy so neither side loses
        // anything. A NEW id, deliberately: reusing it would work today only
        // because every lookup is semester-scoped, and would be a landmine for a
        // future cross-semester Library.
        const copy = { ...res, id: generateId(), classIds: [classId] };
        res.classIds = remaining;
        target.resources.push(copy);
        idMap.set(res.id, copy.id);
      }
    }

    // Point the moved class's assignments at whichever record travelled with them.
    if (idMap.size) {
      for (const a of this._allClassAssignments(cls)) {
        if (a.linkedBook && idMap.has(a.linkedBook)) a.linkedBook = idMap.get(a.linkedBook);
      }
    }

    // colorIndex is positional by design, so it is reassigned on arrival —
    // carrying the old one over risks two classes rendering identically in the
    // target semester's dashboard grid.
    source.classes.splice(idx, 1);
    if (!target.classes) target.classes = [];
    cls.colorIndex = target.classes.length % COLOR_PALETTE.length;
    target.classes.push(cls);
    return true;
  }

  // ─── Lecture helpers ───────────────────────────────────────────────────────

  addLecture(semesterId, classId, lectureData) {
    const cls = this.findClass(semesterId, classId);
    if (!cls) return null;
    const lec = {
      id: generateId(),
      title: lectureData.title.trim(),
      date: lectureData.date || '',
      status: 'not-started',
      notes: '',
      vaultLink: '',
      assignments: [],
      // #41 — per-lecture overrides of the class's own meetingStartTime/
      // meetingEndTime/location/professorName. Empty means "inherit the
      // class's value" (see getLectureMeeting/getLectureLocation/
      // getLectureProfessor); not a separate "unset" sentinel, matching
      // every other optional string field in this schema.
      meetingStartTime: (lectureData.meetingStartTime || '').trim(),
      meetingEndTime: (lectureData.meetingEndTime || '').trim(),
      location: (lectureData.location || '').trim(),
      professorName: (lectureData.professorName || '').trim(),
    };
    cls.lectures.push(lec);
    return lec;
  }

  updateLecture(semesterId, classId, lectureId, updates) {
    const lec = this.findLecture(semesterId, classId, lectureId);
    if (lec) Object.assign(lec, updates);
  }

  deleteLecture(semesterId, classId, lectureId) {
    const cls = this.findClass(semesterId, classId);
    if (cls) cls.lectures = cls.lectures.filter(l => l.id !== lectureId);
  }

  findLecture(semesterId, classId, lectureId) {
    const cls = this.findClass(semesterId, classId);
    return cls ? cls.lectures.find(l => l.id === lectureId) : null;
  }

  // ─── Assignment helpers ────────────────────────────────────────────────────

  addAssignment(semesterId, classId, lectureId, data) {
    const cls = this.findClass(semesterId, classId);
    if (!cls) return null;
    const assign = {
      id: generateId(),
      title: data.title.trim(),
      type: data.type || 'Other',
      dueDate: data.dueDate || '',
      status: 'not-started',
      notes: '',
      grade: '',
      linkedBook: '',
      linkedNote: '',
    };
    if (lectureId) {
      const lec = (cls.lectures || []).find(l => l.id === lectureId);
      if (lec) { lec.assignments.push(assign); return assign; }
    }
    cls.assignments.push(assign);
    return assign;
  }

  updateAssignment(semesterId, classId, assignmentId, updates) {
    const result = this.findAssignment(semesterId, classId, assignmentId);
    if (result) Object.assign(result.assignment, updates);
  }

  deleteAssignment(semesterId, classId, assignmentId) {
    const cls = this.findClass(semesterId, classId);
    if (!cls) return;
    const clsIdx = (cls.assignments || []).findIndex(a => a.id === assignmentId);
    if (clsIdx !== -1) { cls.assignments.splice(clsIdx, 1); return; }
    for (const lec of (cls.lectures || [])) {
      const lecIdx = (lec.assignments || []).findIndex(a => a.id === assignmentId);
      if (lecIdx !== -1) { lec.assignments.splice(lecIdx, 1); return; }
    }
  }

  findAssignment(semesterId, classId, assignmentId) {
    const cls = this.findClass(semesterId, classId);
    if (!cls) return null;
    const classLevel = (cls.assignments || []).find(a => a.id === assignmentId);
    if (classLevel) return { assignment: classLevel, lectureId: null };
    for (const lec of (cls.lectures || [])) {
      const found = (lec.assignments || []).find(a => a.id === assignmentId);
      if (found) return { assignment: found, lectureId: lec.id };
    }
    return null;
  }

  moveAssignment(semesterId, classId, assignmentId, newLectureId) {
    const cls = this.findClass(semesterId, classId);
    if (!cls) return;

    // Find and remove from current location
    let assignment = null;
    const clsIdx = (cls.assignments || []).findIndex(a => a.id === assignmentId);
    if (clsIdx !== -1) {
      assignment = cls.assignments.splice(clsIdx, 1)[0];
    } else {
      for (const lec of (cls.lectures || [])) {
        const lecIdx = (lec.assignments || []).findIndex(a => a.id === assignmentId);
        if (lecIdx !== -1) {
          assignment = lec.assignments.splice(lecIdx, 1)[0];
          break;
        }
      }
    }

    if (!assignment) return;

    // Place in new location
    if (newLectureId) {
      const targetLec = (cls.lectures || []).find(l => l.id === newLectureId);
      if (targetLec) { targetLec.assignments.push(assignment); return; }
    }
    cls.assignments.push(assignment);
  }

  // ─── Exam helpers ──────────────────────────────────────────────────────────

  addExam(semesterId, classId, data) {
    const cls = this.findClass(semesterId, classId);
    if (!cls) return null;
    if (!cls.exams) cls.exams = [];
    const exam = {
      id: generateId(),
      title: data.title.trim(),
      dueDate: data.dueDate || '',
      notes: '',
      grade: '',
      status: 'not-started',
    };
    cls.exams.push(exam);
    return exam;
  }

  updateExam(semesterId, classId, examId, updates) {
    const exam = this.findExam(semesterId, classId, examId);
    if (exam) Object.assign(exam, updates);
  }

  deleteExam(semesterId, classId, examId) {
    const cls = this.findClass(semesterId, classId);
    if (cls) cls.exams = (cls.exams || []).filter(e => e.id !== examId);
  }

  findExam(semesterId, classId, examId) {
    const cls = this.findClass(semesterId, classId);
    return cls ? (cls.exams || []).find(e => e.id === examId) : null;
  }

  // ─── Resource helpers ──────────────────────────────────────────────────────

  addResource(semesterId, data) {
    const sem = this.data.semesters.find(s => s.id === semesterId);
    if (!sem) return null;
    if (!sem.resources) sem.resources = [];
    const resource = {
      id: generateId(),
      title: data.title.trim(),
      author: (data.author || '').trim(),
      type: (data.type || '').trim(),
      classIds: data.classIds || [],
      status: data.status || 'unread',
      vaultLink: (data.vaultLink || '').trim(),
      url: (data.url || '').trim(),
      notes: '',
    };
    sem.resources.push(resource);
    return resource;
  }

  updateResource(semesterId, resourceId, updates) {
    const resource = this.findResource(semesterId, resourceId);
    if (resource) Object.assign(resource, updates);
  }

  // Readings that use resourceId as their linked book.
  _resourceBookRefs(semesterId, resourceId) {
    const sem = this.data.semesters.find(s => s.id === semesterId);
    const refs = [];
    for (const c of (sem ? sem.classes || [] : [])) {
      for (const a of this._allClassAssignments(c)) if (a.linkedBook === resourceId) refs.push(a);
    }
    return refs;
  }

  // #85 (from upstream 1.9.3): readings that linked the deleted book used to
  // show "Book missing from Library"; now they just lose the link.
  deleteResource(semesterId, resourceId) {
    const sem = this.data.semesters.find(s => s.id === semesterId);
    if (!sem) return;
    for (const a of this._resourceBookRefs(semesterId, resourceId)) a.linkedBook = '';
    sem.resources = (sem.resources || []).filter(r => r.id !== resourceId);
  }

  findResource(semesterId, resourceId) {
    const sem = this.data.semesters.find(s => s.id === semesterId);
    return sem ? (sem.resources || []).find(r => r.id === resourceId) : null;
  }
}

// ─── Settings ─────────────────────────────────────────────────────────────────

class HoldCourseSettingTab extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName('Grayscale display mode')
      .setDesc('Increases text contrast and size, and swaps class/type colors for a true grayscale palette. For e-ink displays (e.g. Boox tablets), where low-contrast text can wash out under fast refresh — also useful if you run your phone or tablet in grayscale for fewer distractions.')
      .addToggle((toggle) => toggle
        .setValue(this.plugin.settings.einkMode)
        .onChange(async (value) => {
          this.plugin.settings.einkMode = value;
          this.plugin.applyEinkClass();
          this.plugin.refreshAllViews();
          await this.plugin.saveSettings();
        }));

    new Setting(containerEl)
      .setName('Time format')
      .setDesc('How lecture/meeting times are displayed. "Match system" follows your OS/Obsidian locale (e.g. English usually means AM/PM) — override it here if you want 24h regardless of locale, or vice versa.')
      .addDropdown((dropdown) => dropdown
        .addOption('auto', 'Match system')
        .addOption('24h', '24-hour')
        .addOption('12h', '12-hour (AM/PM)')
        .setValue(this.plugin.settings.timeFormat)
        .onChange(async (value) => {
          this.plugin.settings.timeFormat = value;
          this.plugin.applyTimeFormat();
          this.plugin.refreshAllViews();
          await this.plugin.saveSettings();
        }));

    const scaleSetting = new Setting(containerEl)
      .setName('Hold Course view size')
      .setDesc('Scales the Hold Course panel — text, spacing and icons together — up or down in 10% steps. Applies on this device only.');

    const minusBtn = scaleSetting.controlEl.createEl('button', { cls: 'clickable-icon', text: '−' });
    const label = scaleSetting.controlEl.createSpan({
      cls: 'hc-settings-scale-label',
      text: `${Math.round(this.plugin.settings.mobileScale * 100)}%`,
    });
    const plusBtn = scaleSetting.controlEl.createEl('button', { cls: 'clickable-icon', text: '+' });

    const step = async (delta) => {
      const next = Math.min(1.5, Math.max(0.9, Math.round((this.plugin.settings.mobileScale + delta) * 10) / 10));
      this.plugin.settings.mobileScale = next;
      this.plugin.applyMobileScale();
      await this.plugin.saveSettings();
      label.setText(`${Math.round(next * 100)}%`);
    };
    minusBtn.addEventListener('click', () => step(-0.1));
    plusBtn.addEventListener('click', () => step(0.1));

    new Setting(containerEl)
      .setName('Backup')
      .setDesc('All of Hold Course\'s data in one JSON file at the top of the vault. Restore replaces your data with a backup from this vault; your current data is saved as a backup first. Display settings on this device are not part of a backup.')
      .addButton((b) => b.setButtonText('Export backup').onClick(() => this.plugin.exportBackup()))
      .addButton((b) => b.setButtonText('Restore\u2026').onClick(() => this.plugin.startRestore()));

    // #5b: opt-in. Off (default) keeps every resource note in data.json as a
    // plain string. On, a resource's notes live in a vault markdown file Hold
    // Course creates and owns — edit it here or in Obsidian, the file wins.
    // Stored in data.json (not device-settings.json): the note files sync
    // between devices, so this decision has to travel with them.
    new Setting(containerEl)
      .setName('Notes as vault files')
      .setDesc('Store each reading\'s and lecture\'s notes in their own markdown file instead of inside the plugin\'s data. The file is the source of truth; existing notes are moved into it the first time you edit. Hold Course only ever writes files it created itself.')
      .addToggle((toggle) => toggle
        .setValue(this.plugin.data.fileIsTruth === true)
        .onChange(async (value) => {
          this.plugin.data.fileIsTruth = value;
          await this.plugin.save();
          this.plugin.refreshAllViews();
        }));

    new Setting(containerEl)
      .setName('Notes folder')
      .setDesc('Where auto-created note files go, relative to the vault root — a Readings/ subfolder for resource notes and a Lectures/ subfolder for lecture notes are created under it.')
      .addText((text) => text
        .setPlaceholder(DEFAULT_NOTES_FOLDER)
        .setValue(this.plugin.data.notesFolder || '')
        .onChange(async (value) => {
          this.plugin.data.notesFolder = value.trim();
          await this.plugin.save();
        }));
  }
}

// ─── View ─────────────────────────────────────────────────────────────────────

class HoldCourseView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
    this.screen = 'dashboard';
    this.currentClassId = null;
    this.currentLectureId = null;
    this.currentAssignmentId = null;
    this.currentExamId = null;
    this.currentResourceId = null;
    // Which semester the current detail screens resolve against. Transient view
    // state, NOT plugin.data.currentSemesterId — deliberately a different name so
    // the two can never be confused. null = fall back to the current semester.
    this.viewedSemesterId = null;
    // Whether the CURRENT CLASS SUBTREE (not just the current screen — this
    // stays true all the way down through lecture/assignment/exam/resource,
    // same lifetime as viewedSemesterId above) was entered via a Courses
    // click. Kept as its own field rather than read off viewedSemesterId's
    // truthiness (which #14 found the breadcrumb root used to do) — that
    // reused a field whose real job is "which semester do detail screens
    // resolve against" as a second, undocumented signal for "which route did
    // you take," the same smuggling #14 also removed from `previousScreen`.
    // Not derived from `origin` either: origin only remembers ONE screen
    // back and gets replaced at every level, while this question needs to
    // survive the whole subtree — a different lifetime, so it needs its own
    // field, not reuse of either existing mechanism.
    this.enteredViaCourses = false;
    this.currentTab = 'Lectures';
    // The navigation layer has three separate concerns, deliberately kept
    // separate rather than collapsed into one mechanism (#14):
    //  - "Up": the breadcrumb, pure hierarchy derived from the data — always
    //    the same answer regardless of how you got here.
    //  - "Along": `origin` below — the list screen a detail screen was opened
    //    from (the filtered global Assignments list, a class tab, a lecture),
    //    surfaced as a named "back to X" plus prev/next *scoped to that same
    //    list* (see _originSequence()). A stack pop has no name and, for list
    //    work (open/back/open/back), leaves a meaningless "forward" — a named
    //    place is the better fit here even though it's not what a browser does.
    //  - "Back"/"forward" as an actual undo history: Obsidian's OWN leaf
    //    history, driven by getState()/setState() below (#35). Surfaced by
    //    the pane's native back/forward arrows, Mod+Alt+Left/Right and the
    //    mobile two-finger swipe — never by a button of ours, so it still
    //    never competes with the named `origin` back button. #14 kept a
    //    private `history`/`histIndex` stack here; it was the same stack
    //    Obsidian already maintains per leaf, minus the native entry points.
    //
    // Replaces the old `previousScreen`, which stored only the single most
    // recent screen *name* and was silently overwritten by the first
    // prev/next click — the exact bug that made Assignment detail's old
    // contextual back button degrade after one chevron press.
    this.origin = null;   // { screen, classId, lectureId, assignmentId, examId, resourceId, tab, scrollTop } | null
    // Gates ALL of Obsidian's navigation surface — the header arrows, the
    // app:go-back/go-forward commands and the mobile swipe each check
    // view.navigation before doing anything, and leaf.recordHistory() drops
    // entries for a view that doesn't set it.
    this.navigation = true;
    this._inRender = false;
    // Filter/sort state rule (#14 audit, not yet fully applied — see #16):
    // *screen-shaped* state (which filter, which tab, which month) belongs
    // on the history entry and is restored on return via _restore(); the
    // fields below currently live here on the view instance instead, so
    // they die on reload and don't survive back()/forward() the way
    // `tab` does. *Preference-shaped* state (sort order, show-done) belongs
    // in data.json and survives restart — sem.assignSort/assignShowDone and
    // cls.assignShowDone/readingsShowDone/examShowDone already follow this
    // half of the rule correctly.
    this.globalAssignFilterClassId = null;
    this.globalAssignFilterType = null;
    this.classAssignFilterType = null;
    this.libraryFilterClassId = null;
    this.coursesFilterYear = null;
    this.coursesFilterTerm = null;
    this.coursesSortKey = 'semester';
    this.coursesSortDir = 'desc';
    // Calendar session state
    this.calView = 'month';
    this.calYear = null;
    this.calMonth = null;
    this.calWeekStart = null; // ISO; Monday of the shown week
    this.calFilterClassIds = null; // lazily populated: { classId: true }, default all-on
    this.calFilterTypes = null;    // lazily populated: { 'Reading': true, ... }, default all-on
    // Track open dropdown cleanup
    this._semDropEl = null;
    this._semCloseHandler = null;
    this._calPopoverEl = null;
    this._calPopoverCloseHandler = null;
  }

  getViewType() { return VIEW_TYPE; }
  getDisplayText() { return 'Hold Course'; }
  getIcon() { return 'graduation-cap'; }

  async onOpen() { this.render(); }
  async onClose() { this._closeSemDrop(); this._closeCalPopover(); }

  // opts.record === false: move without leaving a history entry. Used by the
  // prev/next chevrons (#154), so stepping through a list of items is still ONE
  // Back press from the list you opened them from, not one per item.
  navigate(screen, classId = null, lectureId = null, assignmentId = null, examId = null, resourceId = null, semesterId = null, opts = null) {
    // Record where we're leaving BEFORE any state changes: Obsidian's leaf
    // history stores the OUTGOING state, and reads it off this view's
    // getState()/getEphemeralState() at exactly this moment. Skipped when the
    // destination is where we already are, so re-clicking the current screen
    // doesn't leave behind a back press that visibly does nothing.
    if (!(opts && opts.record === false) && !this._identityEqual(this._identity(), {
      screen, classId, lectureId, assignmentId, examId, resourceId,
    }, false)) this._recordHistory();

    // Which semester the detail screens resolve against. Deliberately gated on
    // classId alone, NOT on screen === 'class': the calendar and the Today
    // sidebar navigate straight to 'lecture'/'assignment' without ever passing
    // through a class screen, so a screen-gated reset would let a stale id from
    // an earlier Courses click survive and resolve the wrong semester.
    //
    // Same class = staying inside one class's subtree (back, prev/next, tabs),
    // where call sites pass cls.id straight back in and never carry the
    // semester — so the value must persist untouched. Different class = a real
    // context change; take whatever was passed, or null to fall back.
    if (classId !== this.currentClassId) {
      this.viewedSemesterId = semesterId;
      // Set independently from viewedSemesterId above — see the constructor
      // comment. Today only the Courses list's class click ever passes a
      // semesterId, so the two happen to agree, but this field's value
      // should keep meaning "you came from Courses" even if that stops
      // being true.
      this.enteredViaCourses = !!semesterId;
      // #72: the Library tab opens scoped to the class you're in ("All
      // classes" stays one click away in its filter). Set on every class
      // change, not just on the class screen, so arriving via a detail
      // screen (Today, Calendar) can't leave another class's filter behind.
      this.libraryFilterClassId = classId || null;
    }
    // Reset tab and type filter when moving to a different class
    if (screen === 'class' && classId !== this.currentClassId) {
      this.currentTab = 'Lectures';
      this.classAssignFilterType = null;
    }

    // `origin` — see the constructor comment. Snapshot the screen we're
    // LEAVING, but only when the destination is a detail screen (there's
    // something to "go back to" only once you've opened one). Navigating to
    // a list/hub screen means you've arrived somewhere with its own list, so
    // origin clears. Same screen (prev/next) leaves origin untouched.
    if (screen === this.screen) {
      // no change
    } else if (DETAIL_SCREENS.includes(screen)) {
      // scrollTop: where the working set was scrolled to when this detail was
      // opened — read now because navigate() always pushes a fresh history
      // entry (scrollTop 0) for the destination, so _navigateToOrigin()'s own
      // trip through navigate() can't recover it from `history` afterward.
      const originScrollEl = this._getScrollEl();
      this.origin = {
        screen: this.screen, classId: this.currentClassId, lectureId: this.currentLectureId,
        assignmentId: this.currentAssignmentId, examId: this.currentExamId, resourceId: this.currentResourceId,
        tab: this.currentTab, scrollTop: originScrollEl ? originScrollEl.scrollTop : 0,
      };
    } else {
      this.origin = null;
    }

    this.screen = screen;
    this.currentClassId = classId;
    this.currentLectureId = lectureId;
    this.currentAssignmentId = assignmentId;
    this.currentExamId = examId;
    this.currentResourceId = resourceId;
    this.render();
  }

  // ─── History (back/forward) ──────────────────────────────────────────────
  // Obsidian's own per-leaf stack, not ours — see the constructor comment.

  // Shared by _snapshot() and render()'s _identity() calls below — one 7-field
  // shape, one place it's built.
  _identity() {
    return {
      screen: this.screen, classId: this.currentClassId, lectureId: this.currentLectureId,
      assignmentId: this.currentAssignmentId, examId: this.currentExamId, resourceId: this.currentResourceId,
      tab: this.currentTab,
    };
  }

  // `includeTab` differs by caller: navigate()'s record-dedup ignores tab —
  // a tab switch alone isn't a navigation, see navigateTab. render()'s
  // same-screen check includes it — switching tabs should reset scroll like
  // any other screen change.
  _identityEqual(a, b, includeTab) {
    if (!a || !b) return false;
    return a.screen === b.screen && a.classId === b.classId && a.lectureId === b.lectureId &&
      a.assignmentId === b.assignmentId && a.examId === b.examId && a.resourceId === b.resourceId &&
      (!includeTab || a.tab === b.tab);
  }

  _snapshot() {
    return {
      ...this._identity(), origin: this.origin,
      // Both class-subtree-scoped, same lifetime as classId itself — without
      // these, a back/forward press into a class reached via Courses would
      // silently resolve against the wrong semester (see _getViewedSemester).
      viewedSemesterId: this.viewedSemesterId, enteredViaCourses: this.enteredViaCourses,
    };
  }

  // Obsidian records a leaf history entry only when a view asks it to.
  // Routing navigate() through leaf.setViewState() — the obvious guess — does
  // NOT work: setViewState only records when it had to construct a NEW view
  // (it sets result.history in the type-changed branch alone, and a popstate
  // clears it again), so a same-type call reuses this instance and records
  // nothing. Verified against Obsidian 1.13.1's app.js; core's own Web viewer
  // pushes its entries this way for the same reason.
  //
  // recordHistory()/getHistoryState() are not in obsidian.d.ts. Feature-detect
  // rather than trust them: an Obsidian that drops them costs us back/forward,
  // never a crash.
  _recordHistory() {
    // A missing/deleted-data guard inside a renderer calls navigate() to
    // redirect while render() is still executing (render -> renderer ->
    // navigate -> render, recursively). The screen it's leaving is one the
    // user never saw, so it must not become a back target — skip rather than
    // record. #14's stack replaced the top entry here for the same reason;
    // skipping is the same fix against a stack whose current position isn't
    // an entry at all (Obsidian reads the live state instead).
    if (this._inRender) return;
    const leaf = this.leaf;
    if (!leaf || typeof leaf.recordHistory !== 'function' || typeof leaf.getHistoryState !== 'function') return;
    leaf.recordHistory(leaf.getHistoryState());
  }

  // ─── Obsidian view state ─────────────────────────────────────────────────
  // What the native back/forward buttons actually move through:
  // leaf.history.go() pops an entry and hands its `state` back via
  // setViewState(), which — same view type — reuses this instance and calls
  // setState() alone. Nothing is torn down, so listeners, the `_inRender`
  // guard and the DOM all survive a back press.
  //
  // Obsidian also writes getState() into workspace.json (leaf.serialize), so
  // this is also what makes the open screen survive a reload (#15).

  getState() { return this._snapshot(); }

  async setState(state, result) {
    // A leaf restored from a layout saved before #35 has no screen — leave
    // the constructor's default (dashboard) alone rather than blanking it.
    if (!state || !state.screen) return;
    this._restore(state);
  }

  // Scroll position is *ephemeral* state in Obsidian's model: carried on the
  // history entry beside `state`, and re-applied by setViewState() AFTER
  // setState(). That ordering is why render() can drop a navigated-to screen
  // at 0 and a back press still lands on the offset you left.
  getEphemeralState() {
    const scrollEl = this._getScrollEl();
    return { scrollTop: scrollEl ? scrollEl.scrollTop : 0 };
  }

  setEphemeralState(state) {
    // Obsidian also calls this with unrelated payloads ({ focus: true }).
    if (!state || typeof state.scrollTop !== 'number') return;
    const scrollEl = this._getScrollEl();
    if (scrollEl) scrollEl.scrollTop = Math.min(state.scrollTop, scrollEl.scrollHeight);
  }

  // Applies a state object and re-renders WITHOUT going through navigate() —
  // going through it would record a fresh entry and, since a push clears
  // Obsidian's forwardHistory, wipe the very forward branch a back press
  // exists to move back along.
  _restore(snap) {
    // #72: same class-change rule as navigate() — back/forward or a restart
    // into another class must not keep the previous class's Library filter.
    if (snap.classId !== this.currentClassId) this.libraryFilterClassId = snap.classId || null;
    this.screen = snap.screen;
    this.currentClassId = snap.classId;
    this.currentLectureId = snap.lectureId;
    this.currentAssignmentId = snap.assignmentId;
    this.currentExamId = snap.examId;
    this.currentResourceId = snap.resourceId;
    this.currentTab = snap.tab;
    this.origin = snap.origin;
    this.viewedSemesterId = snap.viewedSemesterId;
    this.enteredViaCourses = snap.enteredViaCourses;
    this.render();
  }

  // The semester the detail screens resolve against. Falls back to the current
  // semester whenever no transient id is set, which is every route except a
  // click through from Courses. Detail renderers use this; genuinely
  // current-semester surfaces (dashboard, assignments, calendar, Today) call
  // plugin.getCurrentSemester() directly and should keep doing so.
  _getViewedSemester() {
    if (this.viewedSemesterId) {
      const sem = (this.plugin.data.semesters || []).find(s => s.id === this.viewedSemesterId);
      if (sem) return sem;
    }
    return this.plugin.getCurrentSemester();
  }

  // A tab switch is state ON the current screen, not a navigation to a new
  // one — see the constructor comment's "screen-shaped state" rule. It
  // records no history entry: back always means "somewhere else", never
  // "same place, other tab". Returning to this screen still lands on the tab
  // you left it on, because the entry recorded when you eventually navigate
  // AWAY reads `tab` live off getState().
  navigateTab(tab) {
    this.currentTab = tab;
    this.render();
  }

  // Repaint in place, keeping the scroll position — an external data
  // change shouldn't throw the reader back to the top of a long list.
  refresh() {
    const scrollEl = this._getScrollEl();
    const top = scrollEl ? scrollEl.scrollTop : 0;
    this.render();
    const after = this._getScrollEl();
    if (after && top) after.scrollTop = Math.min(top, after.scrollHeight);
  }

  // ─── Unsaved-notes protection (#73) ──────────────────────────────────────
  //
  // Every notes <textarea> in this view persists its text on `blur` only.
  // Two things pull the DOM out from under a focused, still-unsaved field:
  //
  //   1. render() → contentEl.empty() removes the element, and empty() does
  //      not fire blur. Reached without a preceding in-pane click via
  //      refreshAllViews() — an eink / time-format / mobile-scale toggle in
  //      the settings tab while this view sits in another pane.
  //   2. onExternalSettingsChange() replaces plugin.data wholesale when the
  //      user's sync script rewrites data.json (its normal per-minute
  //      rhythm), then repaints. After that swap the blur handler's captured
  //      entity is an orphan of the discarded graph, so even a blur that
  //      does fire writes the text where no save() will pick it up.
  //
  // _flushFocusedNote() covers (1): blur the field so its own handler runs
  // before empty(). It also fully covers file-backed notes (_renderFileNote)
  // in both paths — those write to the vault, not plugin.data, so the swap
  // never touches them.
  //
  // _captureDirtyNote()/_restoreDirtyNote() cover (2) for the JSON-backed
  // fields: read the pending text before the swap, then re-resolve the
  // entity in the fresh graph and write it back. Only the one focused field
  // can hold unsaved text — every other field is already on disk — so this
  // is a single-field merge, not the full field-by-field data-load rework
  // that #2 deliberately deferred.

  _focusedNoteEl() {
    return this.contentEl
      ? this.contentEl.querySelector('textarea.hc-lecture-notes:focus')
      : null;
  }

  _flushFocusedNote() {
    const el = this._focusedNoteEl();
    if (el) el.blur();
  }

  // The JSON-backed notes field on the current screen as { obj, key }, or
  // null when the screen's note is file-backed or can't be resolved. Reads
  // live plugin.data on every call, so it is valid on either side of a swap.
  _resolveNoteTarget() {
    const sem = this._getViewedSemester();
    if (!sem) return null;
    const cls = (sem.classes || []).find(c => c.id === this.currentClassId);
    const fileMode = this.plugin.data.fileIsTruth === true;
    switch (this.screen) {
      case 'assignment': {
        if (!cls) return null;
        const r = this.plugin.findAssignment(sem.id, cls.id, this.currentAssignmentId);
        return r ? { obj: r.assignment, key: 'notes' } : null;
      }
      case 'exam': {
        if (!cls) return null;
        const exam = this.plugin.findExam(sem.id, cls.id, this.currentExamId);
        return exam ? { obj: exam, key: 'notes' } : null;
      }
      case 'lecture': {
        if (fileMode || !cls) return null; // file-backed: written straight to the vault
        const lec = (cls.lectures || []).find(l => l.id === this.currentLectureId);
        return lec ? { obj: lec, key: 'notes' } : null;
      }
      case 'resource': {
        if (fileMode) return null;
        const res = this.plugin.findResource(sem.id, this.currentResourceId);
        return res ? { obj: res, key: 'notes' } : null;
      }
      default:
        return null;
    }
  }

  _captureDirtyNote() {
    const el = this._focusedNoteEl();
    if (!el) return null;
    const target = this._resolveNoteTarget();
    if (!target) return null;                                      // file-backed: nothing to carry
    if ((target.obj[target.key] || '') === el.value) return null;  // unchanged since last blur
    return {
      screen: this.screen,
      value: el.value,
      selStart: el.selectionStart,
      selEnd: el.selectionEnd,
    };
  }

  _restoreDirtyNote(pending) {
    if (!pending || this.screen !== pending.screen) return;        // navigated away during the reload
    const target = this._resolveNoteTarget();
    if (!target) return;
    if ((target.obj[target.key] || '') === pending.value) return;  // fresh data already matches
    target.obj[target.key] = pending.value;
    this.plugin.save();
    const el = this._focusedNoteEl()
      || (this.contentEl && this.contentEl.querySelector('textarea.hc-lecture-notes'));
    if (el) {
      el.value = pending.value;
      el.focus();
      try { el.setSelectionRange(pending.selStart, pending.selEnd); } catch (e) { /* detached */ }
    }
  }

  _getScrollEl() {
    // Guards a view that hasn't rendered yet — navigate() can in principle
    // run before the first render() (and does, under test, where contentEl
    // is never set at all).
    return this.contentEl ? this.contentEl.querySelector('.hc-content') : null;
  }

  render() {
    this._closeSemDrop();
    this._closeCalPopover();

    // Scroll bookkeeping happens against the OLD DOM, before empty() below
    // removes it. Same-screen re-renders (a status toggle, a filter change —
    // any of the ~70 call sites that call render() directly rather than
    // navigate()) restore `outgoingTop` once the new DOM exists; a genuine
    // navigation lands at 0. A back/forward press is a genuine navigation
    // too, but Obsidian applies its saved offset through setEphemeralState()
    // after this call returns, so it overrides the 0 rather than racing it.
    const outgoingScrollEl = this._getScrollEl();
    const outgoingTop = outgoingScrollEl ? outgoingScrollEl.scrollTop : 0;
    const priorIdentity = this._lastRenderedIdentity;
    const targetIdentity = this._identity();
    const sameScreen = this._identityEqual(priorIdentity, targetIdentity, true);

    // Re-entrancy guard: a missing/deleted-data redirect inside a renderer
    // below calls navigate(), which calls render() again before this call
    // has returned. `_recordHistory()` uses this flag to skip rather than
    // stack a dead entry (see there); this call restores it afterward
    // rather than just clearing it, so a redirect nested inside an outer
    // recursive call doesn't prematurely un-flag the outer one.
    const wasInRender = this._inRender;
    this._inRender = true;

    this._flushFocusedNote(); // #73: blur a focused notes field so it saves before empty() removes it
    this.contentEl.empty();
    const root = this.contentEl.createDiv('hc-root');

    // Toolbar + subheader share one sticky wrapper (`hc-header`) so their
    // combined height can vary — e.g. with the mobile-scale zoom setting —
    // without a hardcoded `top` offset on the subheader drifting out of sync.
    const header = root.createDiv('hc-header');
    this._renderToolbar(header);
    const subheader = header.createDiv('hc-subheader');
    this._renderSubheader(subheader);

    const content = root.createDiv('hc-content');
    // Calendar fills .hc-content's box itself (see .hc-cal-root) down to the
    // last pixel, so the view's usual generous bottom scroll-padding just
    // reads as dead space under it instead — trimmed to match the top here.
    if (this.screen === 'calendar') content.addClass('hc-content--calendar');

    switch (this.screen) {
      case 'dashboard':    this._renderDashboard(content); break;
      case 'class':        this._renderClassView(content); break;
      case 'lecture':      this._renderLectureDetail(content); break;
      case 'assignment':   this._renderAssignmentDetail(content); break;
      case 'exam':         this._renderExamDetail(content); break;
      case 'resource':     this._renderResourceDetail(content); break;
      case 'assignments':  this._renderAssignmentsView(content); break;
      case 'calendar':     this._renderCalendarView(content); break;
      case 'courses':      this._renderCoursesView(content); break;
      default:             this._renderDashboard(content);
    }

    this._inRender = wasInRender;

    // If a nested render() already ran (the redirect case above), state has
    // moved on since this call started and that nested call already painted
    // and scrolled the real, redirected screen — stop here rather than
    // overwrite it with bookkeeping computed for the screen we never
    // actually rendered.
    if (!this._identityEqual(targetIdentity, this._identity(), true)) return;

    this._lastRenderedIdentity = targetIdentity;
    const restoreTo = sameScreen ? outgoingTop : 0;
    const scrollEl = this._getScrollEl();
    if (scrollEl) scrollEl.scrollTop = Math.min(restoreTo, scrollEl.scrollHeight);
  }

  // ─── Toolbar ──────────────────────────────────────────────────────────────

  _renderToolbar(root) {
    const toolbar = root.createDiv('hc-toolbar');

    // Logo — acts as a home/Overview link, same target as the "Overview" nav
    // button below (not the breadcrumb root's Courses-aware target: a logo
    // click is a website convention for "take me home", not "take me back
    // to wherever I entered from").
    const logo = toolbar.createDiv('hc-logo');
    logo.createSpan({ text: 'Hold' });
    logo.createSpan({ cls: 'hc-logo-accent', text: 'Course' });
    logo.addEventListener('click', () => this.navigate('dashboard'));

    // Breadcrumb
    const bc = toolbar.createDiv('hc-breadcrumb');
    this._renderBreadcrumb(bc);

    // Nav buttons
    const nav = toolbar.createDiv('hc-nav');
    const navItems = [
      { screen: 'dashboard',   icon: 'layout-grid', label: 'Overview' },
      { screen: 'assignments', icon: 'list',         label: 'Assignments' },
      { screen: 'calendar',    icon: 'calendar',     label: 'Calendar' },
      { screen: 'courses',     icon: 'graduation-cap', label: 'Courses' },
    ];

    for (const item of navItems) {
      const btn = nav.createEl('button', { cls: 'hc-nav-btn' });
      if (this.screen === item.screen) btn.addClass('hc-nav-btn--active');
      const iconSpan = btn.createSpan({ cls: 'hc-nav-icon' });
      setIcon(iconSpan, item.icon);
      btn.createSpan({ text: item.label });
      btn.addEventListener('click', () => this.navigate(item.screen));
    }
  }

  _renderBreadcrumb(bc) {
    const sem = this._getViewedSemester();
    if (!sem || ['dashboard', 'assignments', 'calendar', 'courses'].includes(this.screen)) return;

    // #44: class crumb = icon + code, one representation everywhere a class is
    // named. `onClick` null → non-navigating span (the current-class crumb).
    const classCrumb = (cls, onClick) => {
      bc.createSpan({ cls: 'hc-bc-sep', text: '›' });
      const el = onClick
        ? bc.createEl('button', { cls: 'hc-bc-link hc-bc-class' })
        : bc.createSpan({ cls: 'hc-bc-class' });
      renderClassIcon(el, cls);
      const codeSpan = el.createSpan({ text: cls.code });
      codeSpan.style.color = accentText(getColor(cls.colorIndex));
      codeSpan.style.fontWeight = '500';
      if (!onClick) codeSpan.style.fontSize = '12px';
      if (onClick) el.addEventListener('click', onClick);
      return el;
    };

    // The root names the route you actually took, for the whole class
    // subtree — see enteredViaCourses in the constructor for why this reads
    // its own field rather than any other navigation-state proxy.
    const fromCourses = this.enteredViaCourses;
    const rootLabel = fromCourses ? 'Courses' : 'Overview';
    const ovBtn = bc.createEl('button', { cls: 'hc-bc-link', text: rootLabel });
    ovBtn.addEventListener('click', () => this.navigate(fromCourses ? 'courses' : 'dashboard'));

    // Semester, always — never conditionally. The switcher is drawn only on the
    // dashboard, so on a detail screen this is the one place the term appears. A
    // segment that came and went would mean "whatever the switcher said last time
    // you were on Overview", which is a memory task rather than a reading task.
    // Plain text: there is nowhere sensible for it to navigate.
    bc.createSpan({ cls: 'hc-bc-sep', text: '›' });
    bc.createSpan({ cls: 'hc-bc-sem', text: sem.name });

    if (this.screen === 'class' && this.currentClassId) {
      const cls = sem.classes.find(c => c.id === this.currentClassId);
      if (cls) classCrumb(cls, null);
    }

    if (this.screen === 'lecture' && this.currentClassId && this.currentLectureId) {
      const cls = sem.classes.find(c => c.id === this.currentClassId);
      if (cls) {
        classCrumb(cls, () => this.navigate('class', cls.id));

        const sorted = getLecturesSorted(cls);
        const idx = sorted.findIndex(l => l.id === this.currentLectureId);
        if (idx !== -1) {
          bc.createSpan({ cls: 'hc-bc-sep', text: '›' });
          bc.createSpan({ cls: 'hc-bc-link', text: `Lecture ${idx + 1}` });
        }
      }
    }

    if (this.screen === 'assignment' && this.currentClassId && this.currentAssignmentId) {
      const cls = sem.classes.find(c => c.id === this.currentClassId);
      if (cls) {
        // #9: land back on Readings, not Assignments, for a Reading item —
        // it doesn't live in the Assignments list anymore. (LiveAQuietLife, 2026-09-01)
        const bcResult = this.plugin.findAssignment(sem.id, cls.id, this.currentAssignmentId);
        const bcIsReading = !!(bcResult && bcResult.assignment && bcResult.assignment.type === 'Reading');
        classCrumb(cls, () => {
          this.currentTab = bcIsReading ? 'Readings' : 'Assignments';
          this.navigate('class', cls.id);
        });
        bc.createSpan({ cls: 'hc-bc-sep', text: '›' });
        bc.createSpan({ cls: 'hc-bc-link', text: 'Assignment' });
      }
    }

    if (this.screen === 'exam' && this.currentClassId && this.currentExamId) {
      const cls = sem.classes.find(c => c.id === this.currentClassId);
      if (cls) {
        classCrumb(cls, () => {
          this.currentTab = 'Exams';
          this.navigate('class', cls.id);
        });
        bc.createSpan({ cls: 'hc-bc-sep', text: '›' });
        bc.createSpan({ cls: 'hc-bc-link', text: 'Exam' });
      }
    }

    if (this.screen === 'resource' && this.currentClassId && this.currentResourceId) {
      const cls = sem.classes.find(c => c.id === this.currentClassId);
      if (cls) {
        classCrumb(cls, () => {
          this.currentTab = 'Library';
          this.navigate('class', cls.id);
        });
        bc.createSpan({ cls: 'hc-bc-sep', text: '›' });
        bc.createSpan({ cls: 'hc-bc-link', text: 'Resource' });
      }
    }
  }

  // ─── Subheader ("along" axis) ────────────────────────────────────────────
  // Named back-to-the-working-set button + prev/next scoped to that same
  // set. Populated once here, before the screen switch, rather than by each
  // detail renderer — one rule instead of four near-duplicates.

  _renderSubheader(subheader) {
    if (!this.origin) return; // list screens: stays empty, CSS hides the row

    const backBtn = subheader.createEl('button', { cls: 'hc-btn hc-nav-back-btn' });
    const backIcon = backBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(backIcon, 'arrow-left');
    const backEntry = this._historyBackEntry();
    backBtn.createSpan({ text: this._originLabel((backEntry && backEntry.state && backEntry.state.state) || this.origin) });
    backBtn.addEventListener('click', () => this._goBack());

    const seq = this._originSequence();
    if (!seq) return;
    const { items, index } = seq;
    const prevItem = items[index - 1] || null;
    const nextItem = items[index + 1] || null;

    const navEl = subheader.createDiv('hc-detail-nav');
    const prevBtn = navEl.createEl('button', { cls: 'hc-detail-nav-btn' });
    setIcon(prevBtn, 'chevron-left');
    prevBtn.disabled = !prevItem;
    prevBtn.addEventListener('click', () => {
      if (prevItem) this.navigate(prevItem.screen, prevItem.classId, prevItem.lectureId || null, prevItem.assignmentId || null, prevItem.examId || null, prevItem.resourceId || null, null, { record: false });
    });
    navEl.createSpan({ cls: 'hc-detail-nav-pos', text: `${index + 1} / ${items.length}` });
    const nextBtn = navEl.createEl('button', { cls: 'hc-detail-nav-btn' });
    setIcon(nextBtn, 'chevron-right');
    nextBtn.disabled = !nextItem;
    nextBtn.addEventListener('click', () => {
      if (nextItem) this.navigate(nextItem.screen, nextItem.classId, nextItem.lectureId || null, nextItem.assignmentId || null, nextItem.examId || null, nextItem.resourceId || null, null, { record: false });
    });
  }

  // #154: the subheader's back button is Obsidian's own Back (the same entry
  // the pane arrow and the swipe use), labelled with where that lands. Falls
  // back to the named-origin jump when there is nothing in the history to go
  // back to (fresh after a restart) or Obsidian's history API is missing.
  // backHistory is not in obsidian.d.ts: feature-detected like recordHistory.
  _historyBackEntry() {
    const h = this.leaf && this.leaf.history;
    const stack = h && h.backHistory;
    if (!h || typeof h.back !== 'function' || !Array.isArray(stack) || !stack.length) return null;
    return stack[stack.length - 1];
  }

  _goBack() {
    if (this._historyBackEntry()) this.leaf.history.back();
    else this._navigateToOrigin();
  }

  // Restores the tab BEFORE navigate() so the class-unchanged branch of
  // navigate()'s own tab-reset logic (which only fires when the class
  // itself changes) leaves it alone — landing back on the tab you left
  // rather than always "Lectures".
  _navigateToOrigin() {
    if (!this.origin) return;
    const o = this.origin;
    if (o.screen === 'today') { this.navigate('dashboard'); return; }
    if (o.tab) this.currentTab = o.tab;
    this.navigate(o.screen, o.classId || null, o.lectureId || null, o.assignmentId || null, o.examId || null, o.resourceId || null, o.classId ? this.viewedSemesterId : null);
    // navigate() lands the destination at scrollTop 0 — override with the
    // offset captured when this origin was set, same clamp render()'s own
    // restore uses.
    const scrollEl = this._getScrollEl();
    if (scrollEl) scrollEl.scrollTop = Math.min(o.scrollTop || 0, scrollEl.scrollHeight);
  }

  _originLabel(origin) {
    const sem = this._getViewedSemester();
    switch (origin.screen) {
      case 'assignments': return 'All Assignments';
      case 'today':        return 'Today';
      case 'calendar':      return 'Calendar';
      case 'lecture': {
        const cls = sem && sem.classes.find(c => c.id === origin.classId);
        const lec = cls && cls.lectures.find(l => l.id === origin.lectureId);
        if (!cls) return 'Back';
        if (!lec) return cls.code;
        const sorted = getLecturesSorted(cls);
        const num = sorted.indexOf(lec) + 1;
        return `Lecture ${num}`;
      }
      case 'class': {
        const cls = sem && sem.classes.find(c => c.id === origin.classId);
        if (!cls) return 'Back';
        return origin.tab && origin.tab !== 'Lectures' ? `${cls.code} · ${origin.tab}` : cls.code;
      }
      case 'assignment': return 'Assignment';
      default: return 'Back';
    }
  }

  // Prev/next targets for the CURRENT detail screen, scoped to the list it
  // was actually opened from — not always "this class's full list", which
  // is the bug #14 exists to fix (open a filtered global-Assignments row,
  // and the old chevrons walked the class's whole set instead of the 8 rows
  // you were looking at). Returns { items, index } or null when there's no
  // sequence defined for this origin (see #17) or the current item isn't in it.
  _originSequence() {
    if (!this.origin) return null;
    const sem = this._getViewedSemester();
    if (!sem) return null;
    const o = this.origin;

    if (o.screen === 'assignments') {
      const sorted = getGlobalAssignments(sem, {
        classId: this.globalAssignFilterClassId,
        type: this.globalAssignFilterType,
        showDone: !!sem.assignShowDone,
        sort: sem.assignSort,
      });
      const items = sorted.map(a => ({ screen: 'assignment', classId: a.classId, lectureId: a.lectureId || null, assignmentId: a.id }));
      const index = items.findIndex(it => it.assignmentId === this.currentAssignmentId);
      return index === -1 ? null : { items, index };
    }

    if (o.screen === 'lecture') {
      const cls = sem.classes.find(c => c.id === o.classId);
      const lec = cls && cls.lectures.find(l => l.id === o.lectureId);
      if (!lec) return null;
      // Mirrors the lecture detail screen's own two hide-done toggles
      // (readingsShowDone/assignShowDone, added alongside this fix) — same
      // reasoning as the class-tab branch below: a "next" click must not
      // land on a row the screen you were looking at had actually hidden.
      // #70: Readings section first, then Assignments, as rendered.
      const { readings, assignments } = getLectureAssignmentSections(cls, lec);
      const items = [...readings, ...assignments]
        .map(a => ({ screen: 'assignment', classId: cls.id, lectureId: lec.id, assignmentId: a.id }));
      const index = items.findIndex(it => it.assignmentId === this.currentAssignmentId);
      return index === -1 ? null : { items, index };
    }

    if (o.screen === 'class') {
      const cls = sem.classes.find(c => c.id === o.classId);
      if (!cls) return null;

      if (!o.tab || o.tab === 'Lectures') {
        // Mirrors _renderLectureList's own cls.lectureShowDone filter — same
        // "found on-device" gap as the two branches above: this one already
        // had a working toggle, it just wasn't being read here.
        // #69: and its cls.lectureSort direction, via the same helper.
        const items = getLecturesDisplayed(cls).map(l => ({ screen: 'lecture', classId: cls.id, lectureId: l.id }));
        const index = items.findIndex(it => it.lectureId === this.currentLectureId);
        return index === -1 ? null : { items, index };
      }

      if (o.tab === 'Assignments' || o.tab === 'Readings') {
        // #9: Assignments and Readings partition the same underlying sorted
        // list by type (Reading vs. everything else) — mirrors
        // _renderAssignmentList/_renderReadingsList exactly, including each
        // tab's own show-done flag, or a "next" click could land on a row
        // that's actually hidden by the tab's own filter.
        const showDone = o.tab === 'Readings' ? cls.readingsShowDone !== false : cls.assignShowDone !== false;
        let sorted = getAssignmentsSorted(cls).filter(item => {
          const isReading = (item.assignment.type || 'Other') === 'Reading';
          return o.tab === 'Readings' ? isReading : !isReading;
        });
        if (!showDone) sorted = sorted.filter(item => item.assignment.status !== 'done');
        if (o.tab === 'Assignments' && this.classAssignFilterType) {
          sorted = sorted.filter(item => (item.assignment.type || 'Other') === this.classAssignFilterType);
        }
        const items = sorted.map(item => ({ screen: 'assignment', classId: cls.id, lectureId: item.lectureId, assignmentId: item.assignment.id }));
        const index = items.findIndex(it => it.assignmentId === this.currentAssignmentId);
        return index === -1 ? null : { items, index };
      }

      if (o.tab === 'Exams') {
        const showDone = cls.examShowDone !== false;
        let sorted = getExamsSorted(cls);
        if (!showDone) sorted = sorted.filter(e => e.status !== 'done');
        const items = sorted.map(e => ({ screen: 'exam', classId: cls.id, examId: e.id }));
        const index = items.findIndex(it => it.examId === this.currentExamId);
        return index === -1 ? null : { items, index };
      }

      // ponytail: Library has no pagination sequence — resource detail never
      // had prev/next even before #14, so this matches existing behaviour.
      return null;
    }

    // ponytail: calendar/courses/today origins have no defined sequence —
    // per-lens ordering (chronological across kinds? between classes?) needs
    // its own design, not a bolt-on here. See #17.
    return null;
  }

  // ─── Dashboard ────────────────────────────────────────────────────────────

  _renderDashboard(content) {
    const sem = this.plugin.getCurrentSemester();

    // Header row
    const header = content.createDiv('hc-dash-header');
    const titleWrap = header.createDiv('hc-dash-title-wrap');

    // Semester switcher
    const semWrap = titleWrap.createDiv('hc-sem-wrap');
    const semBtn = semWrap.createEl('button', { cls: 'hc-sem-btn' });
    semBtn.createSpan({ cls: 'hc-sem-btn-text', text: sem ? sem.name : 'No semester' });
    const chevronSpan = semBtn.createSpan({ cls: 'hc-sem-chevron' });
    setIcon(chevronSpan, 'chevron-down');

    // Stats subtitle
    if (sem) {
      const cls = sem.classes;
      const parts = [`${cls.length} ${cls.length === 1 ? 'class' : 'classes'}`];
      titleWrap.createDiv({ cls: 'hc-dash-subtitle', text: parts.join(' · ') });
    }

    // Semester dropdown logic
    semBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this._semDropEl) { this._closeSemDrop(); return; }

      const drop = semWrap.createDiv('hc-sem-drop');
      this._semDropEl = drop;

      // Chronological, oldest at top — you read down through time. Previously
      // this was creation order, which put a semester wherever you happened to
      // add it. Undated semesters fall to the bottom.
      const switcherSems = [...this.plugin.visibleSemesters()]
        .sort((a, b) => compareSemestersByTimeline(a, b, 1));
      for (const s of switcherSems) {
        const item = drop.createDiv('hc-sem-drop-item');
        if (s.id === sem?.id) item.addClass('hc-sem-drop-item--active');
        const iconSpan = item.createSpan({ cls: 'hc-sem-drop-icon' });
        if (s.id === sem?.id) setIcon(iconSpan, 'check');
        item.createSpan({ text: s.name });
        item.addEventListener('click', () => {
          this.plugin.setCurrentSemester(s.id);
          this.plugin.save();
          this._closeSemDrop();
          this.render();
        });
      }

      drop.createDiv('hc-sem-drop-divider');

      const newItem = drop.createDiv('hc-sem-drop-item');
      const plusSpan = newItem.createSpan({ cls: 'hc-sem-drop-icon' });
      setIcon(plusSpan, 'plus');
      newItem.createSpan({ text: 'New semester' });
      newItem.addEventListener('click', () => {
        this._closeSemDrop();
        new AddSemesterModal(this.app, this.plugin, () => {
          this.plugin.save();
          this.render();
        }).open();
      });

      // Appears only when there is something to show. A permanent entry here would
      // advertise a state you are not in.
      const removedCount = this.plugin.removedSemesters().length;
      if (removedCount > 0) {
        const showRemovedItem = drop.createDiv('hc-sem-drop-item');
        const eyeSpan = showRemovedItem.createSpan({ cls: 'hc-sem-drop-icon' });
        setIcon(eyeSpan, 'eye');
        showRemovedItem.createSpan({ text: 'Show removed semesters' });
        showRemovedItem.addEventListener('click', () => {
          this._closeSemDrop();
          new RemovedSemestersModal(this.app, this.plugin, () => {
            this.plugin.save();
            this.render();
          }).open();
        });
      }

      if (sem) {
        drop.createDiv('hc-sem-drop-divider');

        const renameItem = drop.createDiv('hc-sem-drop-item');
        const renameIcon = renameItem.createSpan({ cls: 'hc-sem-drop-icon' });
        setIcon(renameIcon, 'pencil');
        renameItem.createSpan({ text: 'Edit semester' });
        renameItem.addEventListener('click', () => {
          this._closeSemDrop();
          new EditSemesterModal(this.app, this.plugin, sem, () => {
            this.plugin.save();
            this.render();
          }).open();
        });

        // Only when there is somewhere to land. Hiding the last visible semester
        // would leave the switcher naming nothing.
        if (this.plugin.visibleSemesters().length > 1) {
          const removeItem = drop.createDiv('hc-sem-drop-item');
          const removeIcon = removeItem.createSpan({ cls: 'hc-sem-drop-icon' });
          setIcon(removeIcon, 'eye-off');
          removeItem.createSpan({ text: 'Remove from list' });
          removeItem.addEventListener('click', () => {
            this._closeSemDrop();
            const commit = () => {
              const name = sem.name;
              if (this.plugin.removeSemesterFromList(sem.id)) {
                this.plugin.save();
                this.render();
                new Notice(`"${name}" removed from the switcher. Its classes are still in Courses.`);
              }
            };
            // Light explainer, once. It is reversible, so it does not need to
            // frighten anyone — after the first time the action just happens.
            if (this.plugin.data.seenRemoveExplainer) {
              commit();
            } else {
              new RemoveSemesterModal(this.app, this.plugin, sem, () => {
                this.plugin.data.seenRemoveExplainer = true;
                commit();
              }).open();
            }
          });
        }

        const deleteItem = drop.createDiv('hc-sem-drop-item hc-sem-drop-item--danger');
        const deleteIcon = deleteItem.createSpan({ cls: 'hc-sem-drop-icon' });
        setIcon(deleteIcon, 'trash-2');
        deleteItem.createSpan({ text: 'Delete semester' });
        deleteItem.addEventListener('click', () => {
          this._closeSemDrop();
          new DeleteSemesterModal(this.app, this.plugin, sem, () => {
            this.plugin.save();
            this.render();
          }).open();
        });
      }

      this._semCloseHandler = (ev) => {
        if (!semWrap.contains(ev.target)) this._closeSemDrop();
      };
      setTimeout(() => document.addEventListener('click', this._semCloseHandler, true), 0);
    });

    // Add class button
    const addBtn = header.createEl('button', { cls: 'hc-btn' });
    const addIcon = addBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(addIcon, 'plus');
    addBtn.createSpan({ text: 'Add class' });
    addBtn.addEventListener('click', () => {
      if (!sem) { new Notice('Create a semester first.'); return; }
      new AddClassModal(this.app, this.plugin, sem.id, () => {
        this.plugin.save();
        this.render();
      }).open();
    });

    // Empty state — no semester
    if (!sem) {
      const empty = content.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'Create a semester to get started.' });
      const btn = empty.createEl('button', { cls: 'hc-btn', text: 'Create semester' });
      btn.addEventListener('click', () => {
        new AddSemesterModal(this.app, this.plugin, () => {
          this.plugin.save();
          this.render();
        }).open();
      });
      return;
    }

    // Today strip
    this._renderTodayStrip(content, sem);

    // Classes section
    const section = content.createDiv('hc-section');
    section.createDiv({ cls: 'hc-section-label', text: 'Classes' });

    if (sem.classes.length === 0) {
      const empty = section.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'No classes yet. Add your first class above.' });
      return;
    }

    const grid = section.createDiv('hc-class-grid');
    for (const cls of sem.classes) {
      this._renderClassCard(grid, cls, sem.id);
    }
  }

  _renderTodayStrip(content, sem) {
    const today = getTodayISO();

    // #57: assignments + readings + exams; never lectures. Caps stay at 5 —
    // exams are few, so the mix doesn't warrant a bigger list or a collapse.
    const items = getAllDeadlineItems(sem).filter(a => a.status !== 'done' && a.dueDate);

    const dueToday = items
      .filter(a => a.dueDate === today)
      .sort((a, b) => a.title.localeCompare(b.title));

    const comingUp = items
      .filter(a => a.dueDate > today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 5);

    const overdue = items
      .filter(a => a.dueDate < today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    const strip = content.createDiv('hc-today-strip');

    // #44: urgency lives on the column now (top rule + tinted label), not on a
    // per-row dot. #57: mixed-class item context → [class][type] — the type
    // icon tells a reading from a hand-in from an exam at a glance.
    const addRow = (col, a, withDate) => {
      const row = col.createDiv('hc-today-row hc-today-row--clickable');
      renderClassIcon(row, { icon: a.classIcon, colorIndex: a.colorIndex }, { extraCls: 'hc-today-row-icon' });
      renderTypeIcon(row, a.kind === 'exam' ? 'Exam' : (a.type || 'Other'), 'hc-today-row-icon');
      row.createSpan({ text: withDate ? `${a.title} · ${formatDate(a.dueDate)}` : a.title });
      row.addEventListener('click', () => {
        if (a.kind === 'exam') this.navigate('exam', a.classId, null, null, a.id);
        else this.navigate('assignment', a.classId, a.lectureId || null, a.id);
      });
    };

    // Overdue — only rendered when something is actually overdue
    if (overdue.length) {
      const overdueCol = strip.createDiv('hc-today-col hc-today-col--overdue');
      overdueCol.createDiv({ cls: 'hc-today-label hc-today-label--overdue', text: 'Overdue' });
      const shown = overdue.slice(0, 5);
      for (const a of shown) addRow(overdueCol, a, true);
      if (overdue.length > shown.length) {
        const moreRow = overdueCol.createDiv('hc-today-row hc-today-empty');
        moreRow.createSpan({ text: `+${overdue.length - shown.length} more overdue` });
      }
    }

    // Left: Due today — always shown, empty state if nothing
    const leftCol = strip.createDiv('hc-today-col hc-today-col--today');
    leftCol.createDiv({ cls: 'hc-today-label hc-today-label--today', text: 'Due today' });
    if (dueToday.length) {
      for (const a of dueToday) addRow(leftCol, a, false);
    } else {
      const emptyRow = leftCol.createDiv('hc-today-row hc-today-empty');
      emptyRow.createSpan({ text: 'No assignments due today.' });
    }

    // Right: Coming up — always shown, empty state if nothing
    const rightCol = strip.createDiv('hc-today-col hc-today-col--soon');
    rightCol.createDiv({ cls: 'hc-today-label hc-today-label--soon', text: 'Coming up' });
    if (comingUp.length) {
      for (const a of comingUp) addRow(rightCol, a, true);
    } else {
      const emptyRow = rightCol.createDiv('hc-today-row hc-today-empty');
      emptyRow.createSpan({ text: 'Nothing coming up.' });
    }
  }

  _renderClassCard(container, cls, semesterId) {
    const color = getColor(cls.colorIndex);
    const next = getNextAssignmentDue(cls);

    const card = container.createDiv('hc-class-card');

    // Color bar
    const bar = card.createDiv('hc-class-bar');
    bar.style.background = color.fill;

    // Card body
    const body = card.createDiv('hc-class-body');

    // Code row with more button
    const codeRow = body.createDiv('hc-class-card-header');
    const codeWrap = codeRow.createDiv('hc-class-code-wrap');
    renderClassIcon(codeWrap, cls);
    const codeEl = codeWrap.createDiv({ cls: 'hc-class-code', text: cls.code });
    codeEl.style.color = accentText(color);

    const moreBtn = codeRow.createEl('button', { cls: 'hc-card-more-btn' });
    setIcon(moreBtn, 'more-horizontal');
    moreBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const menu = new Menu();
      menu.addItem(item => item.setTitle('Edit class').setIcon('pencil').onClick(() => {
        new EditClassModal(this.app, this.plugin, semesterId, cls, () => {
          this.plugin.save();
          this.render();
        }).open();
      }));
      // Reversible, so it groups with Edit above the separator rather than with
      // Delete below it. Hidden when there is nowhere to move to.
      if (this.plugin.moveTargetsFor(semesterId).length) {
        menu.addItem(item => item.setTitle('Move to semester…').setIcon('arrow-right-left').onClick(() => {
          new MoveClassModal(this.app, this.plugin, semesterId, cls, () => {
            this.plugin.save();
            this.render();
          }).open();
        }));
      }
      menu.addSeparator();
      menu.addItem(item => item.setTitle('Delete class').setIcon('trash-2').onClick(() => {
        new DeleteClassModal(this.app, this.plugin, semesterId, cls, () => {
          this.plugin.save();
          this.navigate('dashboard');
        }).open();
      }));
      menu.showAtMouseEvent(e);
    });

    // Class name
    const nameRow = body.createDiv('hc-class-name-row');
    nameRow.createSpan({ cls: 'hc-class-name', text: cls.name });
    const inactive = isClassInactive(cls);
    if (inactive) {
      nameRow.createSpan({ cls: 'hc-class-status-tag', text: classStatusLabel(cls.status).toUpperCase() });
    }
    if (cls.courseUrl) {
      const urlBtn = nameRow.createEl('a', { cls: 'hc-class-url-btn', href: cls.courseUrl });
      urlBtn.setAttribute('target', '_blank');
      urlBtn.setAttribute('rel', 'noopener noreferrer');
      const urlIcon = urlBtn.createSpan({ cls: 'hc-inline-icon' });
      setIcon(urlIcon, 'external-link');
      urlBtn.addEventListener('click', e => e.stopPropagation());
    }

    // Professor
    if (cls.professorName) {
      const prof = body.createDiv('hc-class-prof');
      const icon = prof.createSpan({ cls: 'hc-inline-icon' });
      setIcon(icon, 'user');
      prof.createSpan({ text: cls.professorName });
    }

    // Meeting days (+ time, when set — same row, no extra height)
    if (cls.meetingDays?.length) {
      const daysRow = body.createDiv('hc-class-days');
      for (const day of cls.meetingDays) {
        daysRow.createSpan({ cls: 'hc-day-chip', text: day });
      }
      if (cls.meetingStartTime && cls.meetingEndTime) {
        daysRow.createSpan({ cls: 'hc-class-days-time', text: formatTimeRange(cls.meetingStartTime, cls.meetingEndTime) });
      }
    }

    // Location + date range — only when at least one is set. Matters most
    // for partial-term classes and a mix of in-person/online classes, where
    // "is this the one I drive to, and is it even running right now" is a
    // daily-glance fact, not just term-level trivia.
    if (cls.location || (cls.startDate && cls.endDate)) {
      const scheduleRow = body.createDiv('hc-class-schedule-row');
      if (cls.location) {
        const loc = scheduleRow.createDiv('hc-class-schedule-item');
        const locIcon = loc.createSpan({ cls: 'hc-inline-icon' });
        setIcon(locIcon, 'map-pin');
        loc.createSpan({ text: cls.location });
      }
      if (cls.startDate && cls.endDate) {
        const dates = scheduleRow.createDiv('hc-class-schedule-item');
        const dateIcon = dates.createSpan({ cls: 'hc-inline-icon' });
        setIcon(dateIcon, 'calendar');
        dates.createSpan({ text: `${formatDate(cls.startDate)} – ${formatDate(cls.endDate)}` });
      }
    }

    body.createDiv('hc-class-divider');

    // Next assignment — #56: this block names a specific assignment, so it
    // opens that assignment, not the class the rest of the card opens.
    // An inactive class has nothing to chase, so no red due date.
    if (inactive) {
      body.createDiv({ cls: 'hc-class-next-label', text: `Class ${classStatusLabel(cls.status).toLowerCase()}` });
      body.createDiv({ cls: 'hc-class-next-title', text: '—' });
    } else if (next) {
      const info = getDueInfo(next.dueDate);
      const nextBlock = body.createDiv('hc-class-next hc-class-next--clickable');
      nextBlock.createDiv({ cls: 'hc-class-next-label', text: 'Next assignment due' });
      nextBlock.createDiv({ cls: 'hc-class-next-title', text: next.title });
      if (info) {
        const dueEl = nextBlock.createDiv({ cls: 'hc-class-next-due', text: info.label });
        dueEl.style.color = info.color;
      }
      nextBlock.addEventListener('click', (e) => {
        e.stopPropagation();
        this.navigate('assignment', cls.id, null, next.id);
      });
    } else {
      body.createDiv({ cls: 'hc-class-next-label', text: 'No assignments due' });
      body.createDiv({ cls: 'hc-class-next-title', text: '—' });
    }

    // Lecture progress — only shown once at least one lecture is marked done
    const totalLectures = (cls.lectures || []).length;
    const doneLectures  = (cls.lectures || []).filter(l => l.status === 'done').length;
    if (totalLectures > 0 && doneLectures > 0) {
      body.createDiv('hc-class-divider');
      const progRow = body.createDiv('hc-class-lec-progress');
      const icon = progRow.createSpan({ cls: 'hc-inline-icon' });
      setIcon(icon, 'book-open');
      icon.style.color = accentText(color);
      progRow.createSpan({ cls: 'hc-class-lec-progress-text', text: `${doneLectures} / ${totalLectures} lectures` });
    }

    card.addEventListener('click', () => this.navigate('class', cls.id));
  }

  // ─── Class view ───────────────────────────────────────────────────────────

  _renderClassView(content) {
    const sem = this._getViewedSemester();
    if (!sem) { this.navigate('dashboard'); return; }
    const cls = sem.classes.find(c => c.id === this.currentClassId);
    if (!cls) { this.navigate('dashboard'); return; }

    const color = getColor(cls.colorIndex);

    // Class header
    const header = content.createDiv('hc-class-header');

    const codeRow = header.createDiv('hc-class-header-code-row');
    const accent = codeRow.createDiv('hc-class-header-accent');
    accent.style.background = color.fill;
    renderClassIcon(codeRow, cls);
    const codeEl = codeRow.createSpan({ cls: 'hc-class-header-code', text: cls.code });
    codeEl.style.color = accentText(color);

    const editBtn = codeRow.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const editIcon = editBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(editIcon, 'pencil');
    editBtn.createSpan({ text: 'Edit' });
    editBtn.addEventListener('click', () => {
      new EditClassModal(this.app, this.plugin, sem.id, cls, () => {
        this.plugin.save();
        this.render();
      }).open();
    });

    const nameRow = header.createDiv('hc-class-header-name');
    nameRow.createSpan({ cls: 'hc-class-header-name-text', text: cls.name });
    // Renders only for completed / dropped. Ongoing is the quiet common case;
    // unset has nothing to say.
    const clsStatus = cls.status || null;
    if (clsStatus === 'completed' || clsStatus === 'dropped') {
      nameRow.createSpan({
        cls: 'hc-class-status-tag',
        text: classStatusLabel(clsStatus).toUpperCase(),
      });
    }

    // Logistics row — when and how class happens
    const meta = header.createDiv('hc-class-header-meta');

    if (cls.meetingDays?.length) {
      const item = meta.createDiv('hc-class-meta-item');
      const icon = item.createSpan({ cls: 'hc-inline-icon' });
      setIcon(icon, 'clock');
      icon.style.color = accentText(color);
      let clockText = cls.meetingDays.join(' · ');
      if (cls.meetingStartTime && cls.meetingEndTime) {
        clockText += ' · ' + formatTimeRange(cls.meetingStartTime, cls.meetingEndTime);
      }
      item.createSpan({ text: clockText });
    }

    if (cls.location) {
      const item = meta.createDiv('hc-class-meta-item');
      const icon = item.createSpan({ cls: 'hc-inline-icon' });
      setIcon(icon, 'map-pin');
      icon.style.color = accentText(color);
      item.createSpan({ text: cls.location });
    }

    if (cls.meetingLink) {
      const item = meta.createDiv('hc-class-meta-item');
      const icon = item.createSpan({ cls: 'hc-inline-icon' });
      setIcon(icon, 'video');
      icon.style.color = accentText(color);
      const link = item.createEl('a', { text: 'Meeting link', href: cls.meetingLink });
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
      link.style.color = accentText(color);
    }

    if (cls.courseUrl) {
      const item = meta.createDiv('hc-class-meta-item');
      const icon = item.createSpan({ cls: 'hc-inline-icon' });
      setIcon(icon, 'external-link');
      icon.style.color = accentText(color);
      const link = item.createEl('a', { text: 'Course page', href: cls.courseUrl });
      link.setAttribute('target', '_blank');
      link.setAttribute('rel', 'noopener noreferrer');
      link.style.color = accentText(color);
    }

    if (!meta.hasChildNodes()) meta.remove();

    // People row — professor and TA, equal weight
    this._renderPeopleRow(header, cls, color);

    // Tab row — functional
    const tabRow = content.createDiv('hc-tab-row');
    // #9: Readings split out of Assignments — a reading is prep tied to a
    // lecture, not graded work, and mixing the two made the Assignments tab
    // read like a to-do list instead of "what's due and graded." (LiveAQuietLife, 2026-09-01)
    const tabs = ['Lectures', 'Assignments', 'Readings', 'Exams', 'Library'];
    // Readings/Exams/Lectures reuse #45's type icons so the two systems stay
    // consistent; Assignments matches the nav bar's own 'list' icon.
    const tabIcons = {
      Lectures: 'presentation', Assignments: 'list', Readings: 'book-open',
      Exams: 'file-check', Library: 'library-big',
    };
    for (const tab of tabs) {
      const btn = tabRow.createEl('button', { cls: 'hc-tab' });
      const tabIcon = btn.createSpan({ cls: 'hc-tab-icon' });
      setIcon(tabIcon, tabIcons[tab]);
      btn.createSpan({ text: tab });
      if (tab === this.currentTab) {
        btn.addClass('hc-tab--active');
        btn.style.color = accentText(color);
        btn.style.borderBottomColor = accentText(color);
      }
      btn.addEventListener('click', () => this.navigateTab(tab));
    }

    if (this.currentTab === 'Lectures') {
      this._renderLectureList(content, sem, cls, color);
    } else if (this.currentTab === 'Assignments') {
      this._renderAssignmentList(content, sem, cls, color);
    } else if (this.currentTab === 'Readings') {
      this._renderReadingsList(content, sem, cls, color);
    } else if (this.currentTab === 'Exams') {
      this._renderExamList(content, sem, cls, color);
    } else if (this.currentTab === 'Library') {
      this._renderLibraryList(content, sem, cls, color);
    }
  }

  _renderPeopleRow(header, cls, color) {
    const hasProf = !!(cls.professorName || cls.professorEmail || cls.officeHours);
    const hasTa = !!(cls.taName || cls.taEmail || cls.taOfficeHours);
    if (!hasProf && !hasTa) return;

    const row = header.createDiv('hc-class-people-row');
    if (hasProf) {
      this._renderPersonBlock(row, 'Professor', cls.professorName, cls.professorEmail, cls.officeHours, color);
    }
    if (hasTa) {
      this._renderPersonBlock(row, 'TA', cls.taName, cls.taEmail, cls.taOfficeHours, color);
    }
  }

  _renderPersonBlock(row, label, name, email, officeHours, color) {
    const block = row.createDiv('hc-class-person');
    block.createDiv({ cls: 'hc-class-person-label', text: label });
    const items = block.createDiv('hc-class-person-items');

    if (name) {
      const item = items.createDiv('hc-class-meta-item');
      const icon = item.createSpan({ cls: 'hc-inline-icon' });
      setIcon(icon, 'user');
      icon.style.color = accentText(color);
      item.createSpan({ text: name });
    }

    if (email) {
      const item = items.createDiv('hc-class-meta-item');
      const icon = item.createSpan({ cls: 'hc-inline-icon' });
      setIcon(icon, 'mail');
      icon.style.color = accentText(color);
      const link = item.createEl('a', { text: email, href: `mailto:${email}` });
      link.style.color = accentText(color);
    }

    if (officeHours) {
      const item = items.createDiv('hc-class-meta-item');
      const icon = item.createSpan({ cls: 'hc-inline-icon' });
      setIcon(icon, 'door-open');
      icon.style.color = accentText(color);
      item.createSpan({ text: officeHours });
    }
  }

  _renderLectureList(content, sem, cls, color) {
    if (cls.lectureShowDone === undefined) cls.lectureShowDone = true;
    const showDone = cls.lectureShowDone;
    const sortDesc = cls.lectureSort === 'desc';
    const sorted = getLecturesSorted(cls); // chronological numbering below
    const displayed = getLecturesDisplayed(cls);

    const controlRow = content.createDiv('hc-lecture-controls');

    const leftControls = controlRow.createDiv('hc-lecture-left-controls');

    const sortBtn = leftControls.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const sortIcon = sortBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(sortIcon, sortDesc ? 'arrow-down-narrow-wide' : 'arrow-up-narrow-wide');
    sortBtn.createSpan({ text: sortDesc ? 'Newest first' : 'Oldest first' });
    sortBtn.addEventListener('click', () => {
      cls.lectureSort = sortDesc ? 'asc' : 'desc';
      this.plugin.save();
      this.render();
    });

    const doneToggle = leftControls.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const doneIcon = doneToggle.createSpan({ cls: 'hc-btn-icon' });
    setIcon(doneIcon, showDone ? 'eye-off' : 'eye');
    doneToggle.createSpan({ text: showDone ? 'Hide done' : 'Show done' });
    doneToggle.addEventListener('click', () => {
      cls.lectureShowDone = !cls.lectureShowDone;
      this.plugin.save();
      this.render();
    });

    const rightControls = controlRow.createDiv('hc-lecture-controls-right');

    const bulkBtn = rightControls.createEl('button', { cls: 'hc-btn' });
    const bulkIcon = bulkBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(bulkIcon, 'list-plus');
    bulkBtn.createSpan({ text: 'Bulk add' });
    bulkBtn.addEventListener('click', () => {
      new BulkAddLecturesModal(this.app, this.plugin, sem.id, cls.id, () => {
        this.plugin.save();
        this.render();
      }).open();
    });

    const addBtn = rightControls.createEl('button', { cls: 'hc-btn' });
    const addIcon = addBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(addIcon, 'plus');
    addBtn.createSpan({ text: 'Add lecture' });
    addBtn.addEventListener('click', () => {
      new AddLectureModal(this.app, this.plugin, sem.id, cls.id, () => {
        this.plugin.save();
        this.render();
      }).open();
    });

    // Lecture list
    const list = content.createDiv('hc-lecture-list');

    if (sorted.length === 0) {
      const empty = list.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'No lectures yet. Add your first one above.' });
    } else if (displayed.length === 0) {
      const empty = list.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'All lectures marked done.' });
    } else {
      for (const lec of displayed) {
        const chronNum = sorted.indexOf(lec) + 1;
        this._renderLectureRow(list, lec, chronNum, color, sem, cls);
      }
    }
  }

  _renderLectureRow(list, lec, num, color, sem, cls) {
    const row = list.createDiv('hc-lecture-row');
    if (lec.status === 'done') row.addClass('hc-lecture-row--done');

    // Number badge
    const badge = row.createDiv('hc-lecture-badge');
    badge.setText(String(num));
    badge.style.background = color.bg;
    badge.style.color = color.accent;

    // Title + date
    const info = row.createDiv('hc-lecture-info');
    info.createDiv({ cls: 'hc-lecture-title', text: lec.title });
    if (lec.date) {
      info.createDiv({ cls: 'hc-lecture-date', text: formatDateWithDay(lec.date) });
    }

    // Status + chevron
    const right = row.createDiv('hc-lecture-right');

    // Linked-note flag. Silent when absent — no placeholder, no greyed state.
    // Reads lec.vaultLink (the Browse/Open note/Remove field on the lecture
    // detail), not lec.notes (the Key Concepts textarea).
    if ((lec.vaultLink || '').trim()) {
      right.createDiv({ cls: 'hc-lecture-note-flag', text: 'Linked note' });
      const openBtn = right.createEl('button', { cls: 'hc-resource-open-btn', attr: { 'aria-label': 'Open linked note' } });
      setIcon(openBtn, 'external-link');
      openBtn.addEventListener('click', (evt) => {
        evt.stopPropagation();
        openVaultNote(this.app, lec.vaultLink);
      });
      const horusBtn = right.createEl('button', { cls: 'hc-resource-open-btn hc-resource-open-btn--horus', attr: { 'aria-label': 'Open in Horus' } });
      setIcon(horusBtn, HORUS_ICON_ID);
      horusBtn.addEventListener('click', (evt) => {
        evt.stopPropagation();
        openInHorus(this.app, lec.vaultLink);
      });
    }

    // #9: broken out by Reading vs. everything else — "2 assignments" was
    // misleading when a lecture's items were actually readings; the Lectures
    // tab overview should match what the Readings/Assignments split means
    // everywhere else now. (LiveAQuietLife, 2026-09-01)
    const lecItems = lec.assignments || [];
    const lecReadingCount = lecItems.filter(a => a.type === 'Reading').length;
    const lecOtherCount = lecItems.length - lecReadingCount;
    const countParts = [];
    if (lecReadingCount > 0) countParts.push(`${lecReadingCount} ${lecReadingCount === 1 ? 'reading' : 'readings'}`);
    if (lecOtherCount > 0) countParts.push(`${lecOtherCount} ${lecOtherCount === 1 ? 'assignment' : 'assignments'}`);
    if (countParts.length > 0) {
      right.createDiv({ cls: 'hc-lecture-assign-count', text: countParts.join(', ') });
    }

    const statusEl = right.createDiv({ cls: `hc-lecture-status hc-lecture-status--${lec.status} hc-status-clickable` });
    statusEl.setText(statusLabel(lec.status));
    renderStatusIcon(statusEl, lec.status);
    statusEl.setAttribute('aria-label', 'Click to change status');
    statusEl.addEventListener('click', (e) => {
      e.stopPropagation();
      lec.status = cycleStatus(lec.status);
      this.plugin.save();
      this.render();
    });

    const chev = right.createDiv('hc-lecture-chevron');
    setIcon(chev, 'chevron-right');

    row.addEventListener('click', () => this.navigate('lecture', cls.id, lec.id));
  }

  // ─── Lecture detail ───────────────────────────────────────────────────────

  _renderLectureDetail(content) {
    const sem = this._getViewedSemester();
    if (!sem) { this.navigate('dashboard'); return; }
    const cls = sem.classes.find(c => c.id === this.currentClassId);
    if (!cls) { this.navigate('dashboard'); return; }
    const lec = cls.lectures.find(l => l.id === this.currentLectureId);
    if (!lec) { this.navigate('class', cls.id); return; }

    const color = getColor(cls.colorIndex);
    const sorted = getLecturesSorted(cls);
    const num = sorted.indexOf(lec) + 1;

    // Back button and prev/next: rendered once, uniformly, by _renderSubheader
    // (see the constructor comment for the "along axis" rationale).

    // Lecture label
    const labelEl = content.createDiv('hc-lecture-detail-label');
    labelEl.setText(`Lecture ${num}`);
    labelEl.style.color = accentText(color);

    // Title
    content.createDiv({ cls: 'hc-lecture-detail-title', text: lec.title });

    // #41 — time/location/instructor: this lecture's own override if it has
    // one, else the class's (see getLectureMeeting/getLectureLocation/
    // getLectureProfessor) — same effective-value logic the calendar uses,
    // so this screen and the calendar never disagree about what applies.
    // Computed before the Date div below so it can pick the right spacing
    // depending on whether a meta line will actually follow it.
    const meeting = getLectureMeeting(cls, lec);
    const metaParts = [];
    if (meeting.startTime && meeting.endTime) metaParts.push(formatTimeRange(meeting.startTime, meeting.endTime));
    const effectiveLocation = getLectureLocation(cls, lec);
    if (effectiveLocation) metaParts.push(effectiveLocation);
    const effectiveProfessor = getLectureProfessor(cls, lec);
    if (effectiveProfessor) metaParts.push(effectiveProfessor);

    // Date
    if (lec.date) {
      content.createDiv({
        cls: metaParts.length ? 'hc-lecture-detail-date hc-lecture-detail-date--tight' : 'hc-lecture-detail-date',
        text: formatDateLong(lec.date),
      });
    }
    if (metaParts.length) {
      content.createDiv({ cls: 'hc-lecture-detail-meta', text: metaParts.join(' · ') });
    }

    // Status + actions row
    const actionsRow = content.createDiv('hc-lecture-detail-actions');

    const statusBtn = actionsRow.createEl('button', { cls: `hc-lecture-status-btn hc-lecture-status-btn--${lec.status}` });
    statusBtn.setText(statusLabel(lec.status));
    renderStatusIcon(statusBtn, lec.status);
    statusBtn.addEventListener('click', () => {
      lec.status = cycleStatus(lec.status);
      this.plugin.save();
      this.render();
    });

    const editBtn = actionsRow.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const editIcon = editBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(editIcon, 'pencil');
    editBtn.createSpan({ text: 'Edit' });
    editBtn.addEventListener('click', () => {
      new EditLectureModal(this.app, this.plugin, sem.id, cls.id, lec, () => {
        this.plugin.save();
        this.render();
      }).open();
    });

    // Quick-open button for the linked note — same icon-button pattern as
    // the lecture ROW's one-click open, so it's available up here too
    // instead of only down in the Lecture Notes section below. Horus sits
    // next to it here too: #22 first kept Horus to books, widened to every
    // linked note on FasterMadman's call (2026-10-11).
    if ((lec.vaultLink || '').trim()) {
      const openBtn = actionsRow.createEl('button', { cls: 'hc-resource-open-btn', attr: { 'aria-label': 'Open linked note' } });
      setIcon(openBtn, 'external-link');
      openBtn.addEventListener('click', () => openVaultNote(this.app, lec.vaultLink));

      const horusBtn = actionsRow.createEl('button', { cls: 'hc-resource-open-btn hc-resource-open-btn--horus', attr: { 'aria-label': 'Open in Horus' } });
      setIcon(horusBtn, HORUS_ICON_ID);
      horusBtn.addEventListener('click', () => openInHorus(this.app, lec.vaultLink));
    }

    const deleteBtn = actionsRow.createEl('button', { cls: 'hc-btn hc-btn--sm hc-btn--danger' });
    const deleteIcon = deleteBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(deleteIcon, 'trash-2');
    deleteBtn.createSpan({ text: 'Delete' });
    deleteBtn.addEventListener('click', () => {
      new DeleteLectureModal(this.app, this.plugin, sem.id, cls.id, lec, () => {
        this.plugin.save();
        this.navigate('class', cls.id);
      }).open();
    });

    // #5b Del B / viastudywiz#172: the teachers' `beskrivelse:` used to be
    // written into lec.notes, which mixed their text with Valdemar's own and
    // meant an emptied notes field got refilled on the next sync. It now has
    // its own sync-owned field, shown read-only — the sync owns description,
    // Valdemar owns notes, and neither clobbers the other.
    if ((lec.description || '').trim()) {
      content.createDiv({ cls: 'hc-lecture-section-label', text: 'Lesson Description' });
      const desc = content.createDiv('hc-lecture-description');
      MarkdownRenderer.render(this.app, lec.description, desc, lec.vaultLink || '', this);
    }

    // Notes section
    content.createDiv({ cls: 'hc-lecture-section-label', text: 'Key Concepts & Lesson Goal' });
    this._renderLectureNote(content, lec, cls);

    // Vault link section
    content.createDiv({ cls: 'hc-lecture-section-label', text: 'Lecture Notes' });
    const vaultLinkSection = content.createDiv('hc-assign-note-section');

    const renderVaultLinkSection = () => {
      vaultLinkSection.empty();
      const path = lec.vaultLink || '';

      const linkRow = vaultLinkSection.createDiv('hc-assign-note-row');
      const textWrap = linkRow.createDiv('hc-assign-note-input-wrap');

      if (path) {
        // #8: once a note is linked, show the friendly filename as
        // read-only text instead of an editable input. This field's value
        // used to be saved directly from whatever text sat in the box on
        // blur — showing just the filename there would let an unrelated
        // edit silently overwrite the real path with a folder-less
        // fragment, breaking the link. Browse/Remove are now the only way
        // to change an existing link, matching how the Resource detail
        // page's vault link already behaves. (LiveAQuietLife/Claude, 2026-08-30)
        textWrap.createDiv({ cls: 'hc-assign-link-display', text: path.split('/').pop() });
      } else {
        const linkInput = textWrap.createEl('input', { cls: 'hc-assign-link-input', type: 'text' });
        linkInput.placeholder = 'path/to/notes.md';
        linkInput.value = path;
        linkInput.addEventListener('blur', () => {
          lec.vaultLink = linkInput.value.trim();
          this.plugin.save();
          renderVaultLinkSection();
        });
      }

      const browseBtn = linkRow.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Browse' });
      browseBtn.addEventListener('click', () => {
        new VaultLinkSuggestModal(this.app, (selectedPath) => {
          lec.vaultLink = selectedPath;
          this.plugin.save();
          renderVaultLinkSection();
        }).open();
      });

      if (path) {
        const openBtn = linkRow.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Open note' });
        openBtn.addEventListener('click', () => openVaultNote(this.app, path));

        const removeBtn = linkRow.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Remove' });
        removeBtn.addEventListener('click', () => {
          lec.vaultLink = '';
          this.plugin.save();
          renderVaultLinkSection();
        });
      }
    };
    renderVaultLinkSection();

    // #9: split into Readings and Assignments, mirroring the class-level
    // tabs — "Assignments" here used to mean "everything for this lecture,"
    // which no longer matches what "Assignments" means on the class tab
    // (not readings). Both groups render with the same row treatment as
    // before; only the grouping and labels changed. Both show an explicit
    // empty state rather than disappearing, so the structure is visible
    // even before anything's been added. (LiveAQuietLife, 2026-09-01)

    // Hide-done reuses the SAME flags as the class's Readings/Assignments
    // tabs (cls.readingsShowDone/cls.assignShowDone) rather than a new,
    // lecture-local field — toggling either one is "hide done work for this
    // class", true regardless of which screen you're looking at it from.
    // Was previously missing here entirely (the lecture screen always showed
    // everything); found on-device as an inconsistency between this screen's
    // chevrons and the class tab's.
    if (cls.readingsShowDone === undefined) cls.readingsShowDone = true;
    if (cls.assignShowDone === undefined) cls.assignShowDone = true;
    const readingsShowDone = cls.readingsShowDone;
    const assignShowDone = cls.assignShowDone;

    const readingsLabelRow = content.createDiv('hc-lecture-section-label-row');
    readingsLabelRow.createDiv({ cls: 'hc-lecture-section-label', text: 'Readings' });
    const readingsDoneToggle = readingsLabelRow.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    setIcon(readingsDoneToggle.createSpan({ cls: 'hc-btn-icon' }), readingsShowDone ? 'eye-off' : 'eye');
    readingsDoneToggle.createSpan({ text: readingsShowDone ? 'Hide done' : 'Show done' });
    readingsDoneToggle.addEventListener('click', () => {
      cls.readingsShowDone = !cls.readingsShowDone;
      this.plugin.save();
      this.render();
    });
    const { readings, assignments } = getLectureAssignmentSections(cls, lec);
    const readingList = content.createDiv('hc-lecture-assign-list');
    this._renderLectureAssignRows(
      readingList,
      readings,
      cls, lec,
      'No readings for this lecture.'
    );

    // Assignments section
    const assignLabelRow = content.createDiv('hc-lecture-section-label-row');
    assignLabelRow.createDiv({ cls: 'hc-lecture-section-label', text: 'Assignments' });
    const assignDoneToggle = assignLabelRow.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    setIcon(assignDoneToggle.createSpan({ cls: 'hc-btn-icon' }), assignShowDone ? 'eye-off' : 'eye');
    assignDoneToggle.createSpan({ text: assignShowDone ? 'Hide done' : 'Show done' });
    assignDoneToggle.addEventListener('click', () => {
      cls.assignShowDone = !cls.assignShowDone;
      this.plugin.save();
      this.render();
    });
    const assignList = content.createDiv('hc-lecture-assign-list');
    this._renderLectureAssignRows(
      assignList,
      assignments,
      cls, lec,
      'No assignments for this lecture.'
    );

    const assignActions = content.createDiv('hc-lecture-assign-actions');

    const addAssignBtn = assignActions.createEl('button', { cls: 'hc-btn' });
    const addAssignIcon = addAssignBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(addAssignIcon, 'plus');
    addAssignBtn.createSpan({ text: 'Add assignment' });
    addAssignBtn.addEventListener('click', () => {
      new AddAssignmentModal(this.app, this.plugin, sem.id, cls, () => {
        this.plugin.save();
        this.render();
      }, lec.id).open();
    });

    const bulkAssignBtn = assignActions.createEl('button', { cls: 'hc-btn' });
    const bulkAssignIcon = bulkAssignBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(bulkAssignIcon, 'list-plus');
    bulkAssignBtn.createSpan({ text: 'Bulk add' });
    bulkAssignBtn.addEventListener('click', () => {
      new BulkAddAssignmentsModal(this.app, this.plugin, sem.id, cls.id, lec.id, () => {
        this.plugin.save();
        this.render();
      }).open();
    });
  }

  // Row rendering for one of the two lecture-detail groups (Readings /
  // Assignments) — pulled out of _renderLectureDetail so both groups share
  // exactly the same row markup and empty-state handling. #9 (LiveAQuietLife, 2026-09-01)
  _renderLectureAssignRows(container, items, cls, lec, emptyText) {
    if (items.length === 0) {
      container.createDiv({ cls: 'hc-empty-text hc-lecture-assign-empty', text: emptyText });
      return;
    }
    for (const a of items) {
      const aRow = container.createDiv('hc-lecture-assign-row hc-lecture-assign-row--clickable');
      aRow.addEventListener('click', () => this.navigate('assignment', cls.id, lec.id, a.id));
      if (a.type) {
        const typePill = aRow.createSpan({ cls: 'hc-assign-type-pill' });
        renderTypeIcon(typePill, a.type);
        typePill.createSpan({ text: a.type });
      }
      const aInfo = aRow.createDiv('hc-lecture-assign-info');
      aInfo.createDiv({ cls: 'hc-lecture-assign-title', text: a.title });
      if (a.status) aInfo.createDiv({ cls: 'hc-lecture-assign-status', text: a.status });

      // #22 — quick-open pair, its own flex row (not inside aInfo, which
      // stacks its children as block text) so the two buttons sit side by
      // side instead of on top of each other, next to the due-date column.
      // Horus for every linked note, not just Readings (widened from #22).
      const openPath = getAssignmentOpenPath(this._getViewedSemester(), a);
      if (openPath) {
        const iconActions = aRow.createDiv('hc-row-icon-actions');
        const openBtn = iconActions.createEl('button', { cls: 'hc-resource-open-btn', attr: { 'aria-label': 'Open linked note' } });
        setIcon(openBtn, 'external-link');
        openBtn.addEventListener('click', (evt) => {
          evt.stopPropagation();
          openVaultNote(this.app, openPath);
        });

        const horusBtn = iconActions.createEl('button', { cls: 'hc-resource-open-btn hc-resource-open-btn--horus', attr: { 'aria-label': 'Open in Horus' } });
        setIcon(horusBtn, HORUS_ICON_ID);
        horusBtn.addEventListener('click', (evt) => {
          evt.stopPropagation();
          openInHorus(this.app, openPath);
        });
      }

      if (a.dueDate) {
        const info = getDueInfo(a.dueDate);
        const dueEl = aRow.createDiv('hc-lecture-assign-due');
        dueEl.createDiv({ cls: 'hc-lecture-assign-due-label', text: 'Due' });
        const dueDate = dueEl.createDiv({ cls: 'hc-lecture-assign-due-date', text: formatDate(a.dueDate) });
        if ((info?.urgency === 'overdue' || info?.urgency === 'today') && a.status !== 'done') {
          dueDate.style.color = einkActive ? EINK_URGENT_COLOR : '#E24B4A';
          if (info.urgency === 'overdue') {
            dueEl.createDiv({ cls: 'hc-lecture-assign-overdue', text: 'Overdue' });
          }
        }
      }
    }
  }

  // ─── Assignment list ──────────────────────────────────────────────────────

  _renderAssignmentList(content, sem, cls, color) {
    if (cls.assignShowDone === undefined) cls.assignShowDone = true;
    const showDone = cls.assignShowDone;

    // Collect all assignments with lecture context.
    // #9: Reading-type items are excluded here — they live in the Readings
    // tab now, not mixed in with graded/deadline work. (LiveAQuietLife, 2026-09-01)
    const items = [];
    for (const a of (cls.assignments || [])) {
      if (a.type === 'Reading') continue;
      items.push({ assignment: a, lectureLabel: null });
    }
    const sorted = getLecturesSorted(cls);
    sorted.forEach((lec, i) => {
      for (const a of (lec.assignments || [])) {
        if (a.type === 'Reading') continue;
        items.push({ assignment: a, lectureLabel: `L${i + 1} — ${lec.title}` });
      }
    });

    // Sort by due date
    items.sort((a, b) => {
      if (!a.assignment.dueDate && !b.assignment.dueDate) return 0;
      if (!a.assignment.dueDate) return 1;
      if (!b.assignment.dueDate) return -1;
      return a.assignment.dueDate.localeCompare(b.assignment.dueDate);
    });

    // Fixed type list for filter dropdown (matches ASSIGNMENT_TYPES).
    // #9: Reading dropped — nothing in this list is ever type Reading anymore. (LiveAQuietLife, 2026-09-01)
    const presentTypes = ASSIGNMENT_TYPES.filter(t => t !== 'Reading');

    // Apply filters
    let displayed = showDone ? items : items.filter(i => i.assignment.status !== 'done');
    if (this.classAssignFilterType) {
      displayed = displayed.filter(i => (i.assignment.type || 'Other') === this.classAssignFilterType);
    }

    const controlRow = content.createDiv('hc-assign-controls');

    // Hide done toggle
    const doneToggle = controlRow.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const doneIcon = doneToggle.createSpan({ cls: 'hc-btn-icon' });
    setIcon(doneIcon, showDone ? 'eye-off' : 'eye');
    doneToggle.createSpan({ text: showDone ? 'Hide done' : 'Show done' });
    doneToggle.addEventListener('click', () => {
      cls.assignShowDone = !cls.assignShowDone;
      this.plugin.save();
      this.render();
    });

    // Type filter dropdown
    const typeFilterWrap = controlRow.createDiv('hc-cal-filter-wrap');
    const typeFilterBtn = typeFilterWrap.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const typeFilterIcon = typeFilterBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(typeFilterIcon, 'filter');
    typeFilterBtn.createSpan({ cls: 'hc-global-filter-label', text: this.classAssignFilterType || 'All types' });
    const typeChevron = typeFilterBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(typeChevron, 'chevron-down');

    let typeDropEl = null;
    const closeTypeDrop = () => { if (typeDropEl) { typeDropEl.remove(); typeDropEl = null; } };

    typeFilterBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeDropEl) { closeTypeDrop(); return; }
      typeDropEl = typeFilterWrap.createDiv('hc-sem-drop hc-cal-filter-drop');

      const allItem = typeDropEl.createDiv('hc-sem-drop-item');
      if (!this.classAssignFilterType) allItem.addClass('hc-sem-drop-item--active');
      const allIcon = allItem.createSpan({ cls: 'hc-sem-drop-icon' });
      if (!this.classAssignFilterType) setIcon(allIcon, 'check');
      allItem.createSpan({ text: 'All types' });
      allItem.addEventListener('click', () => { this.classAssignFilterType = null; closeTypeDrop(); this.render(); });

      typeDropEl.createDiv('hc-sem-drop-divider');

      for (const type of presentTypes) {
        const item = typeDropEl.createDiv('hc-sem-drop-item');
        if (type === this.classAssignFilterType) item.addClass('hc-sem-drop-item--active');
        const icon = item.createSpan({ cls: 'hc-sem-drop-icon' });
        if (type === this.classAssignFilterType) setIcon(icon, 'check');
        renderTypeIcon(item, type);
        const lbl = item.createSpan({ text: type });
        lbl.style.color = typeText(getTypeStyle(type));
        item.addEventListener('click', () => { this.classAssignFilterType = type; closeTypeDrop(); this.render(); });
      }

      setTimeout(() => document.addEventListener('click', () => closeTypeDrop(), { once: true }), 0);
    });

    // Add assignment button
    const addBtn = controlRow.createEl('button', { cls: 'hc-btn' });
    const addIcon = addBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(addIcon, 'plus');
    addBtn.createSpan({ text: 'Add assignment' });
    addBtn.addEventListener('click', () => {
      // #9: Reading dropped from the Type choices here — this button is
      // scoped to the Assignments tab, and Reading has its own tab and its
      // own button now. (LiveAQuietLife, 2026-09-01)
      new AddAssignmentModal(this.app, this.plugin, sem.id, cls, () => {
        this.plugin.save();
        this.render();
      }, null, 'Writing', null, ['Reading']).open();
    });

    const list = content.createDiv('hc-assign-list');

    if (items.length === 0) {
      const empty = list.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'No assignments yet.' });
    } else if (displayed.length === 0) {
      const empty = list.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: this.classAssignFilterType ? `No ${this.classAssignFilterType} assignments.` : 'All assignments done.' });
    } else {
      for (const { assignment, lectureLabel } of displayed) {
        this._renderAssignmentRow(list, assignment, lectureLabel, sem, cls);
      }
    }
  }

  _renderAssignmentRow(container, assignment, lectureLabel, sem, cls) {
    const info = assignment.dueDate ? getDueInfo(assignment.dueDate) : null;

    const row = container.createDiv('hc-assign-row');
    if (assignment.status === 'done') row.addClass('hc-assign-row--done');
    if (assignment.type === 'Writing') row.addClass('hc-assign-row--writing');

    // Left: type pill
    renderTypePill(row, assignment.type);

    // Middle: title, lecture, grade (once done)
    const mid = row.createDiv('hc-assign-mid');
    mid.createDiv({ cls: 'hc-assign-title', text: assignment.title });
    mid.createDiv({
      cls: 'hc-assign-lecture',
      text: lectureLabel ? lectureLabel : 'Class-level',
    });
    if (assignment.status === 'done' && (assignment.grade || '').trim()) {
      mid.createSpan({ cls: 'hc-grade-chip', text: assignment.grade.trim() });
    }
    if ((assignment.linkedNote || '').trim()) {
      const openBtn = mid.createEl('button', { cls: 'hc-resource-open-btn', attr: { 'aria-label': 'Open linked note' } });
      setIcon(openBtn, 'external-link');
      openBtn.addEventListener('click', (evt) => {
        evt.stopPropagation();
        openVaultNote(this.app, assignment.linkedNote);
      });
      const horusBtn = mid.createEl('button', { cls: 'hc-resource-open-btn hc-resource-open-btn--horus', attr: { 'aria-label': 'Open in Horus' } });
      setIcon(horusBtn, HORUS_ICON_ID);
      horusBtn.addEventListener('click', (evt) => {
        evt.stopPropagation();
        openInHorus(this.app, assignment.linkedNote);
      });
    }

    // Right: status (matches the lecture/exam position), then due date
    const right = row.createDiv('hc-assign-due');
    const isDone = assignment.status === 'done';

    const statusEl = right.createDiv({ cls: `hc-assign-status hc-assign-status--${assignment.status} hc-status-clickable` });
    statusEl.setText(statusLabel(assignment.status));
    renderStatusIcon(statusEl, assignment.status);
    statusEl.setAttribute('aria-label', 'Click to change status');
    statusEl.addEventListener('click', (e) => {
      e.stopPropagation();
      assignment.status = cycleStatus(assignment.status);
      this.plugin.save();
      this.render();
    });

    if (info) {
      right.createDiv({ cls: 'hc-assign-due-label', text: 'Due' });
      const dateEl = right.createDiv({ cls: 'hc-assign-due-date', text: formatDate(assignment.dueDate) });
      if (!isDone) {
        dateEl.style.color = info.color;
        if (info.urgency === 'overdue') {
          right.createDiv({ cls: 'hc-assign-due-note', text: 'Overdue' }).style.color = info.color;
        } else if (info.urgency !== 'upcoming') {
          right.createDiv({ cls: 'hc-assign-due-note', text: info.note }).style.color = info.color;
        } else {
          right.createDiv({ cls: 'hc-assign-due-note', text: info.note });
        }
      }
    }

    row.addEventListener('click', () => this.navigate('assignment', cls.id, null, assignment.id));
  }

  // ─── Readings list ───────────────────────────────────────────────────────
  // #9: split out of Assignments — a reading is prep tied to a lecture
  // ("have it done before Thursday"), not graded/deadline work, and the two
  // don't read as the same kind of item in one list. Same underlying
  // assignment records (type: 'Reading'), just a dedicated view. Grade never
  // applied here, so no field for it to begin with. (LiveAQuietLife, 2026-09-01)

  _renderReadingsList(content, sem, cls, color) {
    if (cls.readingsShowDone === undefined) cls.readingsShowDone = true;
    const showDone = cls.readingsShowDone;

    const items = [];
    for (const a of (cls.assignments || [])) {
      if (a.type !== 'Reading') continue;
      items.push({ assignment: a, lectureLabel: null });
    }
    const sorted = getLecturesSorted(cls);
    sorted.forEach((lec, i) => {
      for (const a of (lec.assignments || [])) {
        if (a.type !== 'Reading') continue;
        items.push({ assignment: a, lectureLabel: `Before Lecture ${i + 1} — ${lec.title}` });
      }
    });

    // Sort by due date — same ordering as the Assignments list, so a
    // reading's place in the list still tracks when it's actually due.
    items.sort((a, b) => {
      if (!a.assignment.dueDate && !b.assignment.dueDate) return 0;
      if (!a.assignment.dueDate) return 1;
      if (!b.assignment.dueDate) return -1;
      return a.assignment.dueDate.localeCompare(b.assignment.dueDate);
    });

    const displayed = showDone ? items : items.filter(i => i.assignment.status !== 'done');

    const controlRow = content.createDiv('hc-assign-controls');

    const doneToggle = controlRow.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const doneIcon = doneToggle.createSpan({ cls: 'hc-btn-icon' });
    setIcon(doneIcon, showDone ? 'eye-off' : 'eye');
    doneToggle.createSpan({ text: showDone ? 'Hide done' : 'Show done' });
    doneToggle.addEventListener('click', () => {
      cls.readingsShowDone = !cls.readingsShowDone;
      this.plugin.save();
      this.render();
    });

    const addBtn = controlRow.createEl('button', { cls: 'hc-btn' });
    const addIcon = addBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(addIcon, 'plus');
    addBtn.createSpan({ text: 'Add reading' });
    addBtn.addEventListener('click', () => {
      // #9: locked to Reading — this button is scoped to the Readings tab,
      // so there's no Type choice to offer. (LiveAQuietLife, 2026-09-01)
      new AddAssignmentModal(this.app, this.plugin, sem.id, cls, () => {
        this.plugin.save();
        this.render();
      }, null, 'Reading', 'Reading').open();
    });

    const list = content.createDiv('hc-reading-list');

    if (items.length === 0) {
      const empty = list.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'No readings yet.' });
    } else if (displayed.length === 0) {
      const empty = list.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'All readings done.' });
    } else {
      for (const { assignment, lectureLabel } of displayed) {
        this._renderReadingRow(list, assignment, lectureLabel, sem, cls);
      }
    }
  }

  _renderReadingRow(container, assignment, lectureLabel, sem, cls) {
    const info = assignment.dueDate ? getDueInfo(assignment.dueDate) : null;
    const linkedResource = assignment.linkedBook
      ? (sem.resources || []).find(r => r.id === assignment.linkedBook)
      : null;

    const row = container.createDiv('hc-reading-row');
    if (assignment.status === 'done') row.addClass('hc-reading-row--done');

    const iconWrap = row.createDiv('hc-reading-icon');
    setIcon(iconWrap, 'book-open');

    const mid = row.createDiv('hc-reading-mid');
    mid.createDiv({ cls: 'hc-reading-title', text: assignment.title });
    mid.createDiv({ cls: 'hc-reading-context', text: lectureLabel || 'Class-level' });

    const bookLine = mid.createDiv('hc-reading-book');
    if (linkedResource) {
      bookLine.setText(linkedResource.author ? `${linkedResource.title} — ${linkedResource.author}` : linkedResource.title);
    } else {
      bookLine.addClass('hc-reading-book--orphan');
      bookLine.setText(assignment.linkedBook ? 'Book not found in Library' : 'No linked book');
    }

    // Linked-note flag — same silent-when-absent treatment as the Lectures
    // tab's own vaultLink flag: nothing rendered when there's no linked
    // note, a quiet label when there is. #9 (LiveAQuietLife, 2026-09-01)
    //
    // #22 — the quick-open/Horus buttons are their own flex sibling (not
    // inside `mid`, which stacks its children as block text) so they sit
    // side by side next to the due-date column instead of on top of each
    // other. Every Reading here is a book, so Horus always applies.
    const openPath = getAssignmentOpenPath(sem, assignment);
    if (openPath) {
      if ((assignment.linkedNote || '').trim()) {
        mid.createDiv({ cls: 'hc-lecture-note-flag', text: 'Linked note' });
      }

      const iconActions = row.createDiv('hc-row-icon-actions');
      const openBtn = iconActions.createEl('button', { cls: 'hc-resource-open-btn', attr: { 'aria-label': 'Open linked note' } });
      setIcon(openBtn, 'external-link');
      openBtn.addEventListener('click', (evt) => {
        evt.stopPropagation();
        openVaultNote(this.app, openPath);
      });

      const horusBtn = iconActions.createEl('button', { cls: 'hc-resource-open-btn hc-resource-open-btn--horus', attr: { 'aria-label': 'Open in Horus' } });
      setIcon(horusBtn, HORUS_ICON_ID);
      horusBtn.addEventListener('click', (evt) => {
        evt.stopPropagation();
        openInHorus(this.app, openPath);
      });
    }

    // Right: status + due date — identical pattern to the Assignments row,
    // just without the type pill or grade chip (neither applies to Reading).
    const right = row.createDiv('hc-assign-due');
    const isDone = assignment.status === 'done';

    const statusEl = right.createDiv({ cls: `hc-assign-status hc-assign-status--${assignment.status} hc-status-clickable` });
    statusEl.setText(statusLabel(assignment.status));
    renderStatusIcon(statusEl, assignment.status);
    statusEl.setAttribute('aria-label', 'Click to change status');
    statusEl.addEventListener('click', (e) => {
      e.stopPropagation();
      assignment.status = cycleStatus(assignment.status);
      this.plugin.save();
      this.render();
    });

    if (info) {
      right.createDiv({ cls: 'hc-assign-due-label', text: 'Due' });
      const dateEl = right.createDiv({ cls: 'hc-assign-due-date', text: formatDate(assignment.dueDate) });
      if (!isDone) {
        dateEl.style.color = info.color;
        if (info.urgency === 'overdue') {
          right.createDiv({ cls: 'hc-assign-due-note', text: 'Overdue' }).style.color = info.color;
        } else if (info.urgency !== 'upcoming') {
          right.createDiv({ cls: 'hc-assign-due-note', text: info.note }).style.color = info.color;
        } else {
          right.createDiv({ cls: 'hc-assign-due-note', text: info.note });
        }
      }
    }

    row.addEventListener('click', () => this.navigate('assignment', cls.id, null, assignment.id));
  }

  // ─── Assignment detail ────────────────────────────────────────────────────

  _renderAssignmentDetail(content) {
    const sem = this._getViewedSemester();
    if (!sem) { this.navigate('dashboard'); return; }
    const cls = sem.classes.find(c => c.id === this.currentClassId);
    if (!cls) { this.navigate('dashboard'); return; }
    const result = this.plugin.findAssignment(sem.id, cls.id, this.currentAssignmentId);
    if (!result) { this.currentTab = 'Assignments'; this.navigate('class', cls.id); return; }

    const { assignment, lectureId } = result;
    const color = getColor(cls.colorIndex);
    // Back button and prev/next: rendered once, uniformly, by _renderSubheader.
    // This screen's back button used to be hand-built here as a 3-way branch
    // on previousScreen (All Assignments / the originating lecture / the
    // class) — that's exactly what `origin` now captures generically for
    // every detail screen, not just this one.

    // Type pill + title
    const titleRow = content.createDiv('hc-assign-detail-title-row');
    renderTypePill(titleRow, assignment.type, { lg: true });

    content.createDiv({ cls: 'hc-lecture-detail-title', text: assignment.title });

    // Lecture context
    let lecTitle = 'Class-level';
    if (lectureId) {
      const lec = cls.lectures.find(l => l.id === lectureId);
      if (lec) {
        const sorted = getLecturesSorted(cls);
        const num = sorted.indexOf(lec) + 1;
        lecTitle = `Lecture ${num} — ${lec.title}`;
      }
    }
    content.createDiv({ cls: 'hc-assign-detail-lecture', text: lecTitle });

    // Due date
    if (assignment.dueDate) {
      const info = getDueInfo(assignment.dueDate);
      const dueRow = content.createDiv('hc-assign-detail-due');
      dueRow.createSpan({ text: `Due ${formatDateLong(assignment.dueDate)}` });
      if (info && info.urgency !== 'upcoming' && assignment.status !== 'done') {
        const chip = dueRow.createSpan({ cls: 'hc-assign-detail-due-chip', text: info.note });
        chip.style.color = info.color;
      }
    }

    // Actions row
    const actionsRow = content.createDiv('hc-lecture-detail-actions');

    const statusBtn = actionsRow.createEl('button', { cls: `hc-lecture-status-btn hc-lecture-status-btn--${assignment.status}` });
    statusBtn.setText(statusLabel(assignment.status));
    renderStatusIcon(statusBtn, assignment.status);
    statusBtn.addEventListener('click', () => {
      assignment.status = cycleStatus(assignment.status);
      this.plugin.save();
      this.render();
    });

    const editBtn = actionsRow.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const editIcon = editBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(editIcon, 'pencil');
    editBtn.createSpan({ text: 'Edit' });
    editBtn.addEventListener('click', () => {
      new EditAssignmentModal(this.app, this.plugin, sem.id, cls, assignment, () => {
        this.plugin.save();
        this.render();
      }).open();
    });

    const moveBtn = actionsRow.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const moveIcon = moveBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(moveIcon, 'move');
    moveBtn.createSpan({ text: 'Move' });
    moveBtn.addEventListener('click', () => {
      new MoveAssignmentModal(this.app, this.plugin, sem.id, cls, assignment, lectureId, () => {
        this.plugin.save();
        // #14: return to wherever this screen was opened from, same as the
        // back button — falls back to the class (Readings for a Reading
        // item, #9) only when there's no origin to return to.
        if (this.origin) {
          this._navigateToOrigin();
        } else {
          this.currentTab = assignment.type === 'Reading' ? 'Readings' : 'Assignments';
          this.navigate('class', cls.id);
        }
      }).open();
    });

    // Quick-open + Horus buttons for the linked note (#22), on every
    // assignment type — widened from Readings-only on FasterMadman's call.
    const openPath = getAssignmentOpenPath(sem, assignment);
    if (openPath) {
      const openBtn = actionsRow.createEl('button', { cls: 'hc-resource-open-btn', attr: { 'aria-label': 'Open linked note' } });
      setIcon(openBtn, 'external-link');
      openBtn.addEventListener('click', () => openVaultNote(this.app, openPath));

      const horusBtn = actionsRow.createEl('button', { cls: 'hc-resource-open-btn hc-resource-open-btn--horus', attr: { 'aria-label': 'Open in Horus' } });
      setIcon(horusBtn, HORUS_ICON_ID);
      horusBtn.addEventListener('click', () => openInHorus(this.app, openPath));
    }

    const deleteBtn = actionsRow.createEl('button', { cls: 'hc-btn hc-btn--sm hc-btn--danger' });
    const deleteIcon = deleteBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(deleteIcon, 'trash-2');
    deleteBtn.createSpan({ text: 'Delete' });
    deleteBtn.addEventListener('click', () => {
      new DeleteAssignmentModal(this.app, this.plugin, sem.id, cls.id, assignment, () => {
        this.plugin.save();
        // #14: return to wherever this screen was opened from, same as the
        // back button — falls back to the class (Readings for a Reading
        // item, #9) only when there's no origin to return to.
        if (this.origin) {
          this._navigateToOrigin();
        } else {
          this.currentTab = assignment.type === 'Reading' ? 'Readings' : 'Assignments';
          this.navigate('class', cls.id);
        }
      }).open();
    });

    // Notes
    content.createDiv({ cls: 'hc-lecture-section-label', text: 'Notes' });
    const textarea = content.createEl('textarea', { cls: 'hc-lecture-notes' });
    textarea.value = assignment.notes || '';
    textarea.placeholder = 'Add notes…';
    textarea.addEventListener('blur', () => {
      assignment.notes = textarea.value;
      this.plugin.save();
    });

    // Grade (not Reading — mirrors the Linked Book gate just below, opposite
    // condition, same mechanism. A reading is never graded, so the field
    // never renders for one; existing data in assignment.grade, if any, is
    // left untouched, just not shown. #9 (LiveAQuietLife, 2026-09-01)
    if (assignment.type !== 'Reading') {
      content.createDiv({ cls: 'hc-lecture-section-label', text: 'Grade' });
      const gradeInput = content.createEl('input', { cls: 'hc-assign-link-input', type: 'text' });
      gradeInput.placeholder = 'e.g. A, 92%, Pass';
      gradeInput.value = assignment.grade || '';
      gradeInput.addEventListener('blur', () => {
        assignment.grade = gradeInput.value;
        this.plugin.save();
      });
    }

    // Linked book (Reading only)
    if (assignment.type === 'Reading') {
      content.createDiv({ cls: 'hc-lecture-section-label', text: 'Linked Book' });
      const bookSection = content.createDiv('hc-assign-book-section');

      const classResources = (sem.resources || []).filter(r => (r.classIds || []).includes(cls.id));
      const linkedResource = assignment.linkedBook ? (sem.resources || []).find(r => r.id === assignment.linkedBook) : null;
      const isOrphaned = assignment.linkedBook && !linkedResource;

      const renderBookSection = () => {
        bookSection.empty();
        const res = assignment.linkedBook ? (sem.resources || []).find(r => r.id === assignment.linkedBook) : null;

        if (res) {
          const bookRow = bookSection.createDiv('hc-assign-book-row');
          const bookLink = bookRow.createDiv('hc-assign-book-link');
          bookLink.createDiv({ cls: 'hc-assign-book-title', text: res.title });
          if (res.author) bookLink.createDiv({ cls: 'hc-assign-book-author', text: res.author });
          bookLink.addEventListener('click', () => this.navigate('resource', cls.id, null, null, null, res.id));

          const bookActions = bookRow.createDiv('hc-assign-book-actions');
          if (res.vaultLink) {
            const openBtn = bookActions.createEl('button', { cls: 'hc-resource-open-btn', attr: { 'aria-label': 'Open linked note' } });
            setIcon(openBtn, 'external-link');
            openBtn.addEventListener('click', () => openVaultNote(this.app, res.vaultLink));

            const horusBtn = bookActions.createEl('button', { cls: 'hc-resource-open-btn hc-resource-open-btn--horus', attr: { 'aria-label': 'Open in Horus' } });
            setIcon(horusBtn, HORUS_ICON_ID);
            horusBtn.addEventListener('click', () => openInHorus(this.app, res.vaultLink));
          }
          const changeBtn = bookActions.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Change' });
          changeBtn.addEventListener('click', () => {
            new ResourcePickSuggestModal(this.app, classResources, (resource) => {
              assignment.linkedBook = resource.id;
              this.plugin.save();
              renderBookSection();
            }, (titleHint) => {
              new QuickAddResourceModal(this.app, this.plugin, sem.id, cls.id, titleHint, (resource) => {
                assignment.linkedBook = resource.id;
                this.plugin.save();
                renderBookSection();
              }).open();
            }).open();
          });
          const removeBtn = bookActions.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Remove' });
          removeBtn.addEventListener('click', () => {
            assignment.linkedBook = '';
            this.plugin.save();
            renderBookSection();
          });
        } else {
          const emptyRow = bookSection.createDiv('hc-assign-book-empty');
          if (isOrphaned) emptyRow.createSpan({ cls: 'hc-assign-book-orphan', text: 'Book not found in Library. ' });
          const selectBtn = emptyRow.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Select from Library' });
          selectBtn.addEventListener('click', () => {
            new ResourcePickSuggestModal(this.app, classResources, (resource) => {
              assignment.linkedBook = resource.id;
              this.plugin.save();
              renderBookSection();
            }, (titleHint) => {
              new QuickAddResourceModal(this.app, this.plugin, sem.id, cls.id, titleHint, (resource) => {
                assignment.linkedBook = resource.id;
                this.plugin.save();
                renderBookSection();
              }).open();
            }).open();
          });
        }
      };
      renderBookSection();
    }

    // Linked note (all types)
    {
      content.createDiv({ cls: 'hc-lecture-section-label', text: 'Linked Note' });
      const noteSection = content.createDiv('hc-assign-note-section');

      const renderNoteSection = () => {
        noteSection.empty();
        const path = assignment.linkedNote || '';

        const noteRow = noteSection.createDiv('hc-assign-note-row');
        const textWrap = noteRow.createDiv('hc-assign-note-input-wrap');

        if (path) {
          // #8: same treatment as the Lecture Notes field — once a note is
          // linked, show the friendly filename as read-only text instead
          // of an editable input, so an unrelated edit can't silently save
          // a folder-less path over the real one. Browse/Remove are the
          // only way to change an existing link. (LiveAQuietLife/Claude, 2026-08-30)
          textWrap.createDiv({ cls: 'hc-assign-link-display', text: path.split('/').pop() });
        } else {
          const noteInput = textWrap.createEl('input', { cls: 'hc-assign-link-input', type: 'text' });
          noteInput.placeholder = 'path/to/note.md';
          noteInput.value = path;
          noteInput.addEventListener('blur', () => {
            assignment.linkedNote = noteInput.value.trim();
            this.plugin.save();
            renderNoteSection();
          });
        }

        const browseBtn = noteRow.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Browse' });
        browseBtn.addEventListener('click', () => {
          new VaultLinkSuggestModal(this.app, (selectedPath) => {
            assignment.linkedNote = selectedPath;
            this.plugin.save();
            renderNoteSection();
          }).open();
        });

        if (path) {
          const openBtn = noteRow.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Open note' });
          openBtn.addEventListener('click', () => openVaultNote(this.app, path));

          const removeBtn = noteRow.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Remove' });
          removeBtn.addEventListener('click', () => {
            assignment.linkedNote = '';
            this.plugin.save();
            renderNoteSection();
          });
        }
      };
      renderNoteSection();
    }
  }

  // ─── Exam list ────────────────────────────────────────────────────────────

  _renderExamList(content, sem, cls, color) {
    if (cls.examShowDone === undefined) cls.examShowDone = true;
    const showDone = cls.examShowDone;

    const exams = [...(cls.exams || [])].sort((a, b) => {
      if (!a.dueDate && !b.dueDate) return 0;
      if (!a.dueDate) return 1;
      if (!b.dueDate) return -1;
      return a.dueDate.localeCompare(b.dueDate);
    });

    const displayed = showDone ? exams : exams.filter(e => e.status !== 'done');

    const controlRow = content.createDiv('hc-assign-controls');
    const doneToggle = controlRow.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const doneIcon = doneToggle.createSpan({ cls: 'hc-btn-icon' });
    setIcon(doneIcon, showDone ? 'eye-off' : 'eye');
    doneToggle.createSpan({ text: showDone ? 'Hide done' : 'Show done' });
    doneToggle.addEventListener('click', () => {
      cls.examShowDone = !cls.examShowDone;
      this.plugin.save();
      this.render();
    });

    const addBtn = controlRow.createEl('button', { cls: 'hc-btn' });
    const addIcon = addBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(addIcon, 'plus');
    addBtn.createSpan({ text: 'Add exam' });
    addBtn.addEventListener('click', () => {
      new AddExamModal(this.app, this.plugin, sem.id, cls, () => {
        this.plugin.save();
        this.render();
      }).open();
    });

    const list = content.createDiv('hc-exam-list');

    if (exams.length === 0) {
      const empty = list.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'No exams yet.' });
    } else if (displayed.length === 0) {
      const empty = list.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'All exams done.' });
    } else {
      for (const exam of displayed) {
        this._renderExamRow(list, exam, sem, cls);
      }
    }
  }

  _renderExamRow(container, exam, sem, cls) {
    const row = container.createDiv('hc-exam-row');

    // Stacked date block
    const dateBlock = row.createDiv('hc-exam-date-block');
    if (exam.dueDate) {
      const d = new Date(exam.dueDate + 'T12:00:00');
      dateBlock.createDiv({
        cls: 'hc-exam-month',
        text: d.toLocaleDateString('en-US', { month: 'short' }).toUpperCase(),
      });
      dateBlock.createDiv({ cls: 'hc-exam-day', text: String(d.getDate()) });
    } else {
      dateBlock.createDiv({ cls: 'hc-exam-month', text: '—' });
    }

    // Name + countdown
    const info = row.createDiv('hc-exam-info');
    info.createDiv({ cls: 'hc-exam-name', text: exam.title });

    if (exam.status === 'done') {
      if ((exam.grade || '').trim()) {
        info.createSpan({ cls: 'hc-grade-chip hc-grade-chip--exam', text: exam.grade.trim() });
      }
    } else if (exam.dueDate) {
      const diff = getDaysUntil(exam.dueDate);
      let countdownText = '';
      if (diff === 0) countdownText = 'Today';
      else if (diff === 1) countdownText = 'Tomorrow';
      else if (diff > 0) countdownText = `${diff} days away`;
      else countdownText = `${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'} ago`;

      const chip = info.createSpan({ cls: 'hc-exam-countdown' });
      chip.setText(countdownText);
      if (diff !== null && diff <= 0) chip.addClass('hc-exam-countdown--past');
      else if (diff !== null && diff <= 7) chip.addClass('hc-exam-countdown--soon');
    }

    // Exams are two-state (matches the detail view's done toggle) — no 'in progress'
    const statusEl = row.createDiv({
      cls: `hc-assign-status hc-assign-status--${exam.status === 'done' ? 'done' : 'not-started'} hc-status-clickable hc-exam-status`,
    });
    statusEl.setText(exam.status === 'done' ? 'Done' : 'Mark done');
    renderStatusIcon(statusEl, exam.status === "done" ? "done" : "not-started");
    statusEl.setAttribute('aria-label', 'Click to change status');
    statusEl.addEventListener('click', (e) => {
      e.stopPropagation();
      exam.status = exam.status === 'done' ? 'not-started' : 'done';
      this.plugin.save();
      this.render();
    });

    row.addEventListener('click', () => this.navigate('exam', cls.id, null, null, exam.id));
  }

  // ─── Exam detail ──────────────────────────────────────────────────────────

  _renderExamDetail(content) {
    const sem = this._getViewedSemester();
    if (!sem) { this.navigate('dashboard'); return; }
    const cls = sem.classes.find(c => c.id === this.currentClassId);
    if (!cls) { this.navigate('dashboard'); return; }
    const exam = this.plugin.findExam(sem.id, cls.id, this.currentExamId);
    if (!exam) { this.currentTab = 'Exams'; this.navigate('class', cls.id); return; }

    const color = getColor(cls.colorIndex);

    // Back button and prev/next: rendered once, uniformly, by _renderSubheader.

    // Title
    content.createDiv({ cls: 'hc-lecture-detail-title', text: exam.title });

    // Due date
    if (exam.dueDate) {
      content.createDiv({ cls: 'hc-lecture-detail-date', text: formatDateLong(exam.dueDate) });
    }

    // Actions row
    const actionsRow = content.createDiv('hc-lecture-detail-actions');

    const doneBtn = actionsRow.createEl('button', {
      cls: `hc-lecture-status-btn hc-lecture-status-btn--${exam.status === 'done' ? 'done' : 'not-started'}`,
    });
    doneBtn.setText(exam.status === 'done' ? 'Done' : 'Mark done');
    renderStatusIcon(doneBtn, exam.status === "done" ? "done" : "not-started");
    doneBtn.addEventListener('click', () => {
      exam.status = exam.status === 'done' ? 'not-started' : 'done';
      this.plugin.save();
      this.render();
    });

    const editBtn = actionsRow.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const editIcon = editBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(editIcon, 'pencil');
    editBtn.createSpan({ text: 'Edit' });
    editBtn.addEventListener('click', () => {
      new EditExamModal(this.app, this.plugin, sem.id, cls.id, exam, () => {
        this.plugin.save();
        this.render();
      }).open();
    });

    const deleteBtn = actionsRow.createEl('button', { cls: 'hc-btn hc-btn--sm hc-btn--danger' });
    const deleteIcon = deleteBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(deleteIcon, 'trash-2');
    deleteBtn.createSpan({ text: 'Delete' });
    deleteBtn.addEventListener('click', () => {
      new DeleteExamModal(this.app, this.plugin, sem.id, cls.id, exam, () => {
        this.plugin.save();
        // #14: return to wherever this screen was opened from (falls back
        // to the class's Exams tab when there's no origin to return to).
        if (this.origin) {
          this._navigateToOrigin();
        } else {
          this.currentTab = 'Exams';
          this.navigate('class', cls.id);
        }
      }).open();
    });

    // Notes
    content.createDiv({ cls: 'hc-lecture-section-label', text: 'Notes' });
    const textarea = content.createEl('textarea', { cls: 'hc-lecture-notes' });
    textarea.value = exam.notes || '';
    textarea.placeholder = 'Study scope, topics to review, location…';
    textarea.addEventListener('blur', () => {
      exam.notes = textarea.value;
      this.plugin.save();
    });

    // Grade
    content.createDiv({ cls: 'hc-lecture-section-label', text: 'Grade' });
    const gradeInput = content.createEl('input', { cls: 'hc-assign-link-input', type: 'text' });
    gradeInput.placeholder = 'e.g. A, 92%, Pass';
    gradeInput.value = exam.grade || '';
    gradeInput.addEventListener('blur', () => {
      exam.grade = gradeInput.value;
      this.plugin.save();
    });
  }

  // ─── Library list ─────────────────────────────────────────────────────────

  _renderLibraryList(content, sem, cls, color) {
    let resources = [...(sem.resources || [])];

    // Migrate stale 'class' sort key
    if (sem.librarySort === 'class') sem.librarySort = 'alpha-asc';
    const sortKey = sem.librarySort || 'alpha-asc';

    // Apply class filter
    if (this.libraryFilterClassId) {
      resources = resources.filter(r => (r.classIds || []).includes(this.libraryFilterClassId));
    }

    const statusOrder = { 'in-progress': 0, 'unread': 1, 'done': 2 };
    if (sortKey === 'alpha-asc') {
      resources.sort((a, b) => a.title.localeCompare(b.title));
    } else if (sortKey === 'alpha-desc') {
      resources.sort((a, b) => b.title.localeCompare(a.title));
    } else if (sortKey === 'status') {
      resources.sort((a, b) => {
        const sa = statusOrder[a.status] ?? 1;
        const sb = statusOrder[b.status] ?? 1;
        return sa !== sb ? sa - sb : a.title.localeCompare(b.title);
      });
    }

    const sortLabels = { 'alpha-asc': 'A–Z', 'alpha-desc': 'Z–A', 'status': 'By status' };
    const sortCycle  = { 'alpha-asc': 'alpha-desc', 'alpha-desc': 'status', 'status': 'alpha-asc' };
    const sortIcons  = { 'alpha-asc': 'arrow-up-narrow-wide', 'alpha-desc': 'arrow-down-narrow-wide', 'status': 'layers' };

    const controlRow = content.createDiv('hc-resource-controls');

    // Left: class filter
    const libFilterWrap = controlRow.createDiv('hc-global-filter-wrap');
    const libFilterBtn  = libFilterWrap.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const libFilterIcon = libFilterBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(libFilterIcon, 'filter');
    const libFilterLabel = this.libraryFilterClassId
      ? (sem.classes.find(c => c.id === this.libraryFilterClassId)?.code || 'All classes')
      : 'All classes';
    libFilterBtn.createSpan({ cls: 'hc-global-filter-label', text: libFilterLabel });
    const libFilterChev = libFilterBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(libFilterChev, 'chevron-down');

    let libDropEl = null;
    const closeLibDrop = () => { if (libDropEl) { libDropEl.remove(); libDropEl = null; } };
    libFilterBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (libDropEl) { closeLibDrop(); return; }
      libDropEl = libFilterWrap.createDiv('hc-sem-drop');

      const allItem = libDropEl.createDiv('hc-sem-drop-item');
      if (!this.libraryFilterClassId) allItem.addClass('hc-sem-drop-item--active');
      const allIcon = allItem.createSpan({ cls: 'hc-sem-drop-icon' });
      if (!this.libraryFilterClassId) setIcon(allIcon, 'check');
      allItem.createSpan({ text: 'All classes' });
      allItem.addEventListener('click', () => { this.libraryFilterClassId = null; closeLibDrop(); this.render(); });

      libDropEl.createDiv('hc-sem-drop-divider');

      for (const c of (sem.classes || [])) {
        const item = libDropEl.createDiv('hc-sem-drop-item');
        if (c.id === this.libraryFilterClassId) item.addClass('hc-sem-drop-item--active');
        const icon = item.createSpan({ cls: 'hc-sem-drop-icon' });
        if (c.id === this.libraryFilterClassId) setIcon(icon, 'check');
        const lbl = item.createSpan({ text: c.code });
        lbl.style.color = accentText(getColor(c.colorIndex));
        item.addEventListener('click', () => { this.libraryFilterClassId = c.id; closeLibDrop(); this.render(); });
      }

      setTimeout(() => document.addEventListener('click', () => closeLibDrop(), { once: true }), 0);
    });

    // Right: sort + add
    const libRightControls = controlRow.createDiv('hc-global-right-controls');

    const sortBtn = libRightControls.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const sortIcon = sortBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(sortIcon, sortIcons[sortKey]);
    sortBtn.createSpan({ text: sortLabels[sortKey] });
    sortBtn.addEventListener('click', () => {
      sem.librarySort = sortCycle[sortKey];
      this.plugin.save();
      this.render();
    });

    const addBtn = libRightControls.createEl('button', { cls: 'hc-btn' });
    const addIcon = addBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(addIcon, 'plus');
    addBtn.createSpan({ text: 'Add resource' });
    addBtn.addEventListener('click', () => {
      new AddResourceModal(this.app, this.plugin, sem.id, sem.classes, () => {
        this.plugin.save();
        this.render();
      }).open();
    });

    const list = content.createDiv('hc-resource-list');

    if ((sem.resources || []).length === 0) {
      const empty = list.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'No resources yet. Add your first one above.' });
    } else if (resources.length === 0) {
      // #72: resources exist, the class filter hid them all.
      const empty = list.createDiv('hc-empty');
      const filterCls = (sem.classes || []).find(c => c.id === this.libraryFilterClassId);
      empty.createDiv({ cls: 'hc-empty-text', text: filterCls ? `No ${filterCls.code} resources.` : 'No resources for this class.' });
    } else {
      for (const resource of resources) {
        this._renderLibraryRow(list, resource, sem, cls);
      }
    }
  }

  _renderLibraryRow(container, resource, sem, cls) {
    const row = container.createDiv('hc-resource-row');

    const main = row.createDiv('hc-resource-main');
    main.createDiv({ cls: 'hc-resource-title', text: resource.title });
    if (resource.author) {
      main.createDiv({ cls: 'hc-resource-author', text: resource.author });
    }

    const right = row.createDiv('hc-resource-right');

    if (resource.vaultLink) {
      const openBtn = right.createEl('button', { cls: 'hc-resource-open-btn', attr: { 'aria-label': 'Open linked note' } });
      setIcon(openBtn, 'external-link');
      openBtn.addEventListener('click', (evt) => {
        evt.stopPropagation();
        openVaultNote(this.app, resource.vaultLink);
      });

      const horusBtn = right.createEl('button', { cls: 'hc-resource-open-btn hc-resource-open-btn--horus', attr: { 'aria-label': 'Open in Horus' } });
      setIcon(horusBtn, HORUS_ICON_ID);
      horusBtn.addEventListener('click', (evt) => {
        evt.stopPropagation();
        openInHorus(this.app, resource.vaultLink);
      });
    }

    if (resource.classIds && resource.classIds.length > 0) {
      const chipsEl = right.createDiv('hc-resource-class-chips');
      for (const classId of resource.classIds) {
        const c = sem.classes.find(x => x.id === classId);
        if (c) {
          const chip = chipsEl.createSpan({ cls: 'hc-resource-class-chip' });
          renderClassIcon(chip, c);
          chip.createSpan({ text: c.code });
          chip.style.color = accentText(getColor(c.colorIndex));
          chip.style.background = getColor(c.colorIndex).bg;
        }
      }
    }

    const statusEl = right.createDiv({ cls: `hc-resource-status hc-resource-status--${resource.status || 'unread'}` });
    statusEl.setText(resourceStatusLabel(resource.status || 'unread'));

    row.addEventListener('click', () => this.navigate('resource', cls.id, null, null, null, resource.id));
  }

  // ─── Resource detail ──────────────────────────────────────────────────────

  _renderResourceDetail(content) {
    const sem = this._getViewedSemester();
    if (!sem) { this.navigate('dashboard'); return; }
    const cls = sem.classes.find(c => c.id === this.currentClassId);
    if (!cls) { this.navigate('dashboard'); return; }
    const resource = this.plugin.findResource(sem.id, this.currentResourceId);
    if (!resource) { this.currentTab = 'Library'; this.navigate('class', cls.id); return; }

    this._syncResourceFromNoteFrontmatter(resource);

    const color = getColor(cls.colorIndex);

    // Back button: rendered once, uniformly, by _renderSubheader. No
    // prev/next sequence defined for the Library tab yet (see #17), so the
    // subheader shows just the back button here.

    // Title
    content.createDiv({ cls: 'hc-lecture-detail-title', text: resource.title });

    // Author
    if (resource.author) {
      content.createDiv({ cls: 'hc-resource-detail-author', text: resource.author });
    }

    // Actions row
    const actionsRow = content.createDiv('hc-lecture-detail-actions');

    const statusBtn = actionsRow.createEl('button', { cls: `hc-lecture-status-btn hc-lecture-status-btn--${resource.status || 'unread'}` });
    statusBtn.setText(resourceStatusLabel(resource.status || 'unread'));
    statusBtn.addEventListener('click', () => {
      resource.status = cycleResourceStatus(resource.status || 'unread');
      this.plugin.save();
      this.render();
    });

    const editBtn = actionsRow.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const editIcon = editBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(editIcon, 'pencil');
    editBtn.createSpan({ text: 'Edit' });
    editBtn.addEventListener('click', () => {
      new EditResourceModal(this.app, this.plugin, sem.id, sem.classes, resource, () => {
        this.plugin.save();
        this.render();
      }).open();
    });

    // Quick-open buttons for the vault link (#22 — same pair as Lecture detail;
    // this is the plugin's "book" entity, so Horus is the obvious fit here).
    if ((resource.vaultLink || '').trim()) {
      const openBtn = actionsRow.createEl('button', { cls: 'hc-resource-open-btn', attr: { 'aria-label': 'Open linked note' } });
      setIcon(openBtn, 'external-link');
      openBtn.addEventListener('click', () => openVaultNote(this.app, resource.vaultLink));

      const horusBtn = actionsRow.createEl('button', { cls: 'hc-resource-open-btn hc-resource-open-btn--horus', attr: { 'aria-label': 'Open in Horus' } });
      setIcon(horusBtn, HORUS_ICON_ID);
      horusBtn.addEventListener('click', () => openInHorus(this.app, resource.vaultLink));
    }

    const deleteBtn = actionsRow.createEl('button', { cls: 'hc-btn hc-btn--sm hc-btn--danger' });
    const deleteIcon = deleteBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(deleteIcon, 'trash-2');
    deleteBtn.createSpan({ text: 'Delete' });
    deleteBtn.addEventListener('click', () => {
      new DeleteResourceModal(this.app, this.plugin, sem.id, resource, () => {
        this.plugin.save();
        // #14: return to wherever this screen was opened from (falls back
        // to the class's Library tab when there's no origin to return to).
        if (this.origin) {
          this._navigateToOrigin();
        } else {
          this.currentTab = 'Library';
          this.navigate('class', cls.id);
        }
      }).open();
    });

    // Classes
    if (resource.classIds && resource.classIds.length > 0) {
      content.createDiv({ cls: 'hc-lecture-section-label', text: 'Classes' });
      const chipsRow = content.createDiv('hc-resource-detail-chips');
      for (const classId of resource.classIds) {
        const c = sem.classes.find(x => x.id === classId);
        if (c) {
          const chip = chipsRow.createSpan({ cls: 'hc-resource-class-chip' });
          renderClassIcon(chip, c);
          chip.createSpan({ text: c.code });
          chip.style.color = accentText(getColor(c.colorIndex));
          chip.style.background = getColor(c.colorIndex).bg;
        }
      }
    }

    // Type
    if (resource.type) {
      content.createDiv({ cls: 'hc-lecture-section-label', text: 'Type' });
      content.createDiv({ cls: 'hc-resource-detail-type', text: resource.type });
    }

    // Sources
    const hasVault = !!resource.vaultLink;
    const hasUrl = !!resource.url;

    if (hasVault || hasUrl) {
      content.createDiv({ cls: 'hc-lecture-section-label', text: 'Sources' });
      const sourcesEl = content.createDiv('hc-resource-sources');

      if (hasVault) {
        const vaultRow = sourcesEl.createDiv('hc-resource-source-row');
        const vaultIcon = vaultRow.createSpan({ cls: 'hc-resource-source-icon' });
        setIcon(vaultIcon, 'file');
        const vaultInfo = vaultRow.createDiv('hc-resource-source-info');
        vaultInfo.createDiv({ cls: 'hc-resource-source-label', text: 'Vault link' });
        // #8: show just the filename, not the full vault path — raw paths
        // were noisy and unhelpful once nested in subfolders (fastermadman)
        vaultInfo.createDiv({ cls: 'hc-resource-source-path', text: resource.vaultLink.split('/').pop() });
        const openIcon = vaultRow.createSpan({ cls: 'hc-resource-source-open' });
        setIcon(openIcon, 'external-link');
        vaultRow.addEventListener('click', () => openVaultNote(this.app, resource.vaultLink));
      }

      if (hasUrl) {
        const urlRow = sourcesEl.createDiv('hc-resource-source-row');
        const urlIcon = urlRow.createSpan({ cls: 'hc-resource-source-icon' });
        setIcon(urlIcon, 'globe');
        const urlInfo = urlRow.createDiv('hc-resource-source-info');
        urlInfo.createDiv({ cls: 'hc-resource-source-label', text: 'URL' });
        urlInfo.createDiv({ cls: 'hc-resource-source-path', text: resource.url });
        const openIcon = urlRow.createSpan({ cls: 'hc-resource-source-open' });
        setIcon(openIcon, 'external-link');
        urlRow.addEventListener('click', () => {
          window.open(resource.url, '_blank');
        });
      }
    }

    // Referenced by
    const allRefs = [];
    for (const c of (sem.classes || [])) {
      for (const a of (c.assignments || [])) {
        if (a.linkedBook === resource.id) {
          allRefs.push({ assignment: a, refCls: c, lectureLabel: 'Class-level' });
        }
      }
      const lecsSorted = getLecturesSorted(c);
      lecsSorted.forEach((lec, i) => {
        for (const a of (lec.assignments || [])) {
          if (a.linkedBook === resource.id) {
            allRefs.push({ assignment: a, refCls: c, lectureLabel: `L${i + 1} — ${lec.title}` });
          }
        }
      });
    }

    if (allRefs.length > 0) {
      content.createDiv({
        cls: 'hc-lecture-section-label',
        text: `Referenced by ${allRefs.length} assignment${allRefs.length === 1 ? '' : 's'}`,
      });
      const refList = content.createDiv('hc-resource-refs');
      for (const { assignment, refCls, lectureLabel } of allRefs) {
        const refRow = refList.createDiv('hc-resource-ref-row');

        const chip = refRow.createSpan({ cls: 'hc-resource-class-chip' });
        renderClassIcon(chip, refCls);
        chip.createSpan({ text: refCls.code });
        chip.style.color = accentText(getColor(refCls.colorIndex));
        chip.style.background = getColor(refCls.colorIndex).bg;

        const refInfo = refRow.createDiv('hc-resource-ref-info');
        refInfo.createDiv({ cls: 'hc-resource-ref-title', text: assignment.title });
        refInfo.createDiv({ cls: 'hc-resource-ref-lecture', text: lectureLabel });

        const chevron = refRow.createSpan({ cls: 'hc-resource-ref-chevron' });
        setIcon(chevron, 'chevron-right');

        // refCls can be a *different* class in the same semester, which trips
        // the class-changed reset in navigate(). Forward the id or the jump
        // would silently fall back to the current semester.
        refRow.addEventListener('click', () => this.navigate('assignment', refCls.id, null, assignment.id, null, null, this.viewedSemesterId));
      }
    }

    // Notes
    content.createDiv({ cls: 'hc-lecture-section-label', text: 'Notes' });
    this._renderResourceNote(content, resource, sem);
  }

  // #5a: show a note field as rendered Markdown; click it (or its empty-state
  // placeholder) to drop into a raw textarea, blur to save and re-render.
  // Reads/writes obj[key] in place — same contract as the plain textarea it
  // replaces, so callers still just this.plugin.save() nothing extra.
  _renderClickToEditNote(container, obj, key, placeholder) {
    const wrap = container.createDiv('hc-note-edit');
    // The mouse-up that blurs the textarea also fires a `click`, and it
    // usually lands on the fresh preview box sitting in the same spot —
    // without this guard the field bounces straight back into edit mode and
    // never appears rendered until the screen is re-navigated. Armed on
    // blur, consumed by that trailing click; the setTimeout clears it for
    // the case where the click landed elsewhere (button, Tab-away), which
    // runs after the trailing click in the same UI-event turn.
    let swallowNextClick = false;

    const showEditor = () => {
      wrap.empty();
      const ta = wrap.createEl('textarea', { cls: 'hc-lecture-notes' });
      ta.value = obj[key] || '';
      ta.placeholder = placeholder;
      ta.addEventListener('blur', () => {
        obj[key] = ta.value;
        this.plugin.save();
        swallowNextClick = true;
        setTimeout(() => { swallowNextClick = false; }, 0);
        showPreview();
      });
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    };

    const showPreview = () => {
      wrap.empty();
      const val = obj[key] || '';
      const preview = wrap.createDiv({
        cls: val.trim() ? 'hc-note-preview' : 'hc-note-preview hc-note-preview--empty',
        attr: { 'aria-label': 'Click to edit notes' },
      });
      if (val.trim()) {
        MarkdownRenderer.render(this.app, val, preview, '', this);
      } else {
        preview.setText(placeholder);
      }
      preview.addEventListener('click', (evt) => {
        if (swallowNextClick) { swallowNextClick = false; return; }
        // Let clicks on rendered links/checkboxes act normally instead of
        // yanking the reader into edit mode.
        if (evt.target.closest('a, input')) return;
        showEditor();
      });
    };

    showPreview();
  }

  // #5b: resource Notes when "file is truth" is on. The body lives in a vault
  // markdown file Hold Course auto-creates and owns (hc_* frontmatter); this
  // reads it on open and writes it back on blur — no vault-modify watcher, so
  // it stays loop-safe by construction. Legacy mode (notes as a data.json
  // string) falls straight through to _renderClickToEditNote unchanged.
  //
  // ponytail: this parallels _renderClickToEditNote's editor/preview/
  // swallow-click dance rather than sharing it — that helper is on the working
  // #5a path for lectures/assignments/exams. #5b session 2 moves those onto
  // file-backed notes too; unify the two then, not now.
  _renderResourceNote(container, resource, sem) {
    if (this.plugin.data.fileIsTruth !== true) {
      this._renderClickToEditNote(container, resource, 'notes', 'Add notes…');
      return;
    }
    const cls = (sem.classes || []).find(c => (resource.classIds || []).includes(c.id));
    this._renderFileNote(container, resource, {
      idKey: 'hc_resource_id',
      subfolder: 'Readings',
      classCode: cls ? cls.code : '',
      sourceLink: resource.vaultLink || '',
      filename: resource.title,
      placeholder: 'Add notes…',
    });
  }

  // #5b Del B: lecture notes on the same file model. lec.vaultLink stays the
  // sync-owned [NOTE] stub (it carries the preparation checkboxes), so it is
  // the source link here, exactly like a resource's material note. The
  // teacher's text no longer lives in lec.notes at all — viastudywiz#172 moved
  // it to the sync-owned lec.description, rendered read-only above this.
  _renderLectureNote(container, lec, cls) {
    if (this.plugin.data.fileIsTruth !== true) {
      const textarea = container.createEl('textarea', { cls: 'hc-lecture-notes' });
      textarea.value = lec.notes || '';
      textarea.placeholder = 'Add notes, key concepts, or lesson goals…';
      textarea.addEventListener('blur', () => {
        lec.notes = textarea.value;
        this.plugin.save();
      });
      return;
    }
    this._renderFileNote(container, lec, {
      idKey: 'hc_lecture_id',
      subfolder: 'Lectures',
      classCode: cls ? cls.code : '',
      sourceLink: lec.vaultLink || '',
      filename: lec.date ? `${lec.date} ${lec.title}` : lec.title,
      placeholder: 'Add notes, key concepts, or lesson goals…',
    });
  }

  // The shared file-backed note widget. `spec` says which frontmatter id key
  // owns the file, what to seed a new stub with, and what the empty state
  // reads — everything else is identical for resources and lectures.
  _renderFileNote(container, item, spec) {
    const wrap = container.createDiv('hc-note-edit');
    let swallowNextClick = false;
    const armSwallow = () => {
      swallowNextClick = true;
      setTimeout(() => { swallowNextClick = false; }, 0);
    };

    const showEditor = (file, body) => {
      wrap.empty();
      const ta = wrap.createEl('textarea', { cls: 'hc-lecture-notes' });
      ta.value = body;
      ta.placeholder = spec.placeholder;
      ta.addEventListener('blur', async () => {
        armSwallow();
        await this._writeNoteBody(file, ta.value);
        if (wrap.isConnected) render();
      });
      ta.focus();
      ta.setSelectionRange(ta.value.length, ta.value.length);
    };

    // #74: every await below can outlive this widget — a view re-render
    // empties contentEl and detaches `wrap`. Painting into a detached node
    // is invisible, so bail instead; the re-render built its own widget.
    const render = async () => {
      wrap.empty();
      const file = await this._resolveNoteFile(item.notesLink || '');
      if (!wrap.isConnected) return;

      // No file yet: click the placeholder to create the stub and drop into it.
      if (!file) {
        const preview = wrap.createDiv({
          cls: 'hc-note-preview hc-note-preview--empty',
          attr: { 'aria-label': 'Click to create a note file' },
        });
        preview.setText(spec.placeholder);
        preview.addEventListener('click', async () => {
          if (swallowNextClick) { swallowNextClick = false; return; }
          await this._createNoteStub(item, spec);
          if (wrap.isConnected) render();
        });
        return;
      }

      let raw = '';
      try { raw = await this.app.vault.read(file); } catch (e) { raw = ''; }
      if (!wrap.isConnected) return;
      const body = splitFrontmatter(raw).body.trim();
      const owned = this._ownsNoteFile(file, item, spec.idKey);

      const preview = wrap.createDiv({
        cls: body ? 'hc-note-preview' : 'hc-note-preview hc-note-preview--empty',
        attr: { 'aria-label': owned ? 'Click to edit notes' : 'Open in Obsidian to edit' },
      });
      if (body) {
        MarkdownRenderer.render(this.app, body, preview, item.notesLink, this);
      } else {
        preview.setText(spec.placeholder);
      }

      // Idempotency rule: Hold Course never writes a file it didn't create.
      // A linked note without our hc_resource_id is read-only here.
      if (!owned) {
        wrap.createDiv({
          cls: 'hc-note-foreign-hint',
          text: 'Linked file not created by Hold Course — open it in Obsidian to edit.',
        });
        return;
      }

      preview.addEventListener('click', (evt) => {
        if (swallowNextClick) { swallowNextClick = false; return; }
        if (evt.target.closest('a, input')) return;
        showEditor(file, body);
      });
    };

    render();
  }

  // Same stale-index guard as openVaultNote: a just-synced file can be real on
  // disk but missing from Obsidian's in-memory index. Returns the TFile or null.
  async _resolveNoteFile(path) {
    if (!path) return null;
    let file = this.app.vault.getAbstractFileByPath(path);
    if (!file && await this.app.vault.adapter.exists(path)) {
      try {
        await this.app.vault.adapter.reconcileFile(path, path, false);
        file = this.app.vault.getAbstractFileByPath(path);
      } catch (e) {
        // private API — treat as not-yet-indexed
      }
    }
    return file;
  }

  // #67: the frontmatter id is the primary check — it's what the stub was
  // stamped with, and it survives renames/moves. The notesLink-path match is
  // only the fallback for a file whose frontmatter isn't indexed yet (or has
  // no id at all). Path-first let two records share one file: moveClass's
  // resource copy carries the original's notesLink, and would otherwise be
  // allowed to overwrite the original's notes. Now the copy sees the shared
  // note read-only, like any other file Hold Course didn't create for it.
  _ownsNoteFile(file, item, idKey = 'hc_resource_id') {
    if (!file) return false;
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    if (fm && fm[idKey]) return fm[idKey] === item.id;
    return !!item.notesLink && item.notesLink === file.path;
  }

  // #5b Del A read path: when the resource screen opens, pull hc_* values from
  // the linked stub's frontmatter onto the resource. Sync + best-effort — if
  // the file isn't in Obsidian's index yet, the next open catches it. No vault
  // watcher, so there's nothing reactive to loop on.
  _syncResourceFromNoteFrontmatter(resource) {
    if (this.plugin.data.fileIsTruth !== true || !resource.notesLink) return;
    const file = this.app.vault.getAbstractFileByPath(resource.notesLink);
    if (!file) return;
    const fm = this.app.metadataCache.getFileCache(file)?.frontmatter;
    if (applyFrontmatterToResource(fm, resource)) this.plugin.save();
  }

  // Replace the note body, leaving any frontmatter block untouched.
  async _writeNoteBody(file, newBody) {
    await this.app.vault.process(file, (data) => {
      const fm = splitFrontmatter(data).frontmatter;
      const head = fm ? fm.trimEnd() + '\n\n' : '';
      return head + newBody.replace(/^\s*\n/, '').trimEnd() + '\n';
    });
  }

  async _createNoteStub(item, spec) {
    const root = (this.plugin.data.notesFolder || DEFAULT_NOTES_FOLDER).replace(/^\/+|\/+$/g, '');
    const folder = root ? `${root}/${spec.subfolder}` : spec.subfolder;
    if (!this.app.vault.getAbstractFileByPath(folder)) {
      try { await this.app.vault.createFolder(folder); } catch (e) { /* already there */ }
    }
    const base = sanitizeNoteFilename(spec.filename);
    let path = `${folder}/${base}.md`;
    for (let n = 2; await this.app.vault.adapter.exists(path); n++) {
      path = `${folder}/${base} (${n}).md`;
    }
    await this.app.vault.create(path, buildNoteStub(item, spec.classCode, spec.sourceLink, spec.idKey));
    item.notesLink = path;
    item.notes = ''; // migrated into the file — file is truth now
    await this.plugin.save();
    return path;
  }

  // ─── Assignments (global) ─────────────────────────────────────────────────

  _renderAssignmentsView(content) {
    const sem = this.plugin.getCurrentSemester();
    if (!sem) {
      const empty = content.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'No semester found.' });
      return;
    }

    const SORT_OPTIONS = [
      { key: 'due',    label: 'By due date' },
      { key: 'class',  label: 'By class'    },
      { key: 'status', label: 'By status'   },
    ];
    if (!sem.assignSort || sem.assignSort === 'type') sem.assignSort = 'due';
    if (sem.assignShowDone === undefined) sem.assignShowDone = false;

    const currentSort = SORT_OPTIONS.find(o => o.key === sem.assignSort) || SORT_OPTIONS[0];
    const showDone    = sem.assignShowDone;
    const classes     = sem.classes || [];

    // ── Controls row ──────────────────────────────────────────────────────────
    const controlRow = content.createDiv('hc-assign-controls hc-global-controls');

    // Left: class filter + type filter
    const leftFilters = controlRow.createDiv('hc-global-left-filters');

    // Class filter dropdown
    const filterWrap = leftFilters.createDiv('hc-global-filter-wrap');
    const filterBtn  = filterWrap.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const filterIcon = filterBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(filterIcon, 'filter');
    const filterLabel = this.globalAssignFilterClassId
      ? (classes.find(c => c.id === this.globalAssignFilterClassId)?.code || 'All classes')
      : 'All classes';
    filterBtn.createSpan({ cls: 'hc-global-filter-label', text: filterLabel });
    const filterChev = filterBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(filterChev, 'chevron-down');

    let filterDropEl = null;
    const closeFilterDrop = () => { if (filterDropEl) { filterDropEl.remove(); filterDropEl = null; } };
    filterBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (filterDropEl) { closeFilterDrop(); return; }
      filterDropEl = filterWrap.createDiv('hc-sem-drop');

      const allItem = filterDropEl.createDiv('hc-sem-drop-item');
      if (!this.globalAssignFilterClassId) allItem.addClass('hc-sem-drop-item--active');
      const allIcon = allItem.createSpan({ cls: 'hc-sem-drop-icon' });
      if (!this.globalAssignFilterClassId) setIcon(allIcon, 'check');
      allItem.createSpan({ text: 'All classes' });
      allItem.addEventListener('click', () => {
        this.globalAssignFilterClassId = null;
        closeFilterDrop();
        this.render();
      });

      filterDropEl.createDiv('hc-sem-drop-divider');

      for (const cls of classes) {
        const item = filterDropEl.createDiv('hc-sem-drop-item');
        if (cls.id === this.globalAssignFilterClassId) item.addClass('hc-sem-drop-item--active');
        const icon = item.createSpan({ cls: 'hc-sem-drop-icon' });
        if (cls.id === this.globalAssignFilterClassId) setIcon(icon, 'check');
        const label = item.createSpan({ text: cls.code });
        label.style.color = accentText(getColor(cls.colorIndex));
        item.addEventListener('click', () => {
          this.globalAssignFilterClassId = cls.id;
          closeFilterDrop();
          this.render();
        });
      }

      setTimeout(() => document.addEventListener('click', () => closeFilterDrop(), { once: true }), 0);
    });

    // Type filter dropdown
    const typeFilterWrap = leftFilters.createDiv('hc-global-filter-wrap');
    const typeFilterBtn  = typeFilterWrap.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const typeFilterIcon = typeFilterBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(typeFilterIcon, 'tag');
    typeFilterBtn.createSpan({ cls: 'hc-global-filter-label', text: this.globalAssignFilterType || 'All types' });
    const typeFilterChev = typeFilterBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(typeFilterChev, 'chevron-down');

    let typeDropEl = null;
    const closeTypeDrop = () => { if (typeDropEl) { typeDropEl.remove(); typeDropEl = null; } };
    typeFilterBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (typeDropEl) { closeTypeDrop(); return; }
      typeDropEl = typeFilterWrap.createDiv('hc-sem-drop');

      const allTypeItem = typeDropEl.createDiv('hc-sem-drop-item');
      if (!this.globalAssignFilterType) allTypeItem.addClass('hc-sem-drop-item--active');
      const allTypeIcon = allTypeItem.createSpan({ cls: 'hc-sem-drop-icon' });
      if (!this.globalAssignFilterType) setIcon(allTypeIcon, 'check');
      allTypeItem.createSpan({ text: 'All types' });
      allTypeItem.addEventListener('click', () => {
        this.globalAssignFilterType = null;
        closeTypeDrop();
        this.render();
      });

      typeDropEl.createDiv('hc-sem-drop-divider');

      for (const type of ASSIGNMENT_TYPES) {
        const item = typeDropEl.createDiv('hc-sem-drop-item');
        if (type === this.globalAssignFilterType) item.addClass('hc-sem-drop-item--active');
        const icon = item.createSpan({ cls: 'hc-sem-drop-icon' });
        if (type === this.globalAssignFilterType) setIcon(icon, 'check');
        renderTypeIcon(item, type);
        const lbl = item.createSpan({ text: type });
        lbl.style.color = typeText(getTypeStyle(type));
        item.addEventListener('click', () => {
          this.globalAssignFilterType = type;
          closeTypeDrop();
          this.render();
        });
      }

      setTimeout(() => document.addEventListener('click', () => closeTypeDrop(), { once: true }), 0);
    });

    // Right side controls
    const rightControls = controlRow.createDiv('hc-global-right-controls');

    // Show done toggle
    const doneToggle = rightControls.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const doneIcon = doneToggle.createSpan({ cls: 'hc-btn-icon' });
    setIcon(doneIcon, showDone ? 'eye-off' : 'eye');
    doneToggle.createSpan({ text: showDone ? 'Hide done' : 'Show done' });
    doneToggle.addEventListener('click', () => {
      sem.assignShowDone = !sem.assignShowDone;
      this.plugin.save();
      this.render();
    });

    // Sort cycle button (3 options: due / class / status)
    const sortBtn = rightControls.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const sortIcon = sortBtn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(sortIcon, 'arrow-up-narrow-wide');
    sortBtn.createSpan({ text: currentSort.label });
    sortBtn.addEventListener('click', () => {
      const idx = SORT_OPTIONS.findIndex(o => o.key === sem.assignSort);
      sem.assignSort = SORT_OPTIONS[(idx + 1) % SORT_OPTIONS.length].key;
      this.plugin.save();
      this.render();
    });

    // ── Gather + filter + sort ────────────────────────────────────────────────
    const allAssigns = getGlobalAssignments(sem, {
      classId: this.globalAssignFilterClassId,
      type: this.globalAssignFilterType,
      showDone,
      sort: sem.assignSort,
    });

    // ── List ──────────────────────────────────────────────────────────────────
    const list = content.createDiv('hc-assign-list');

    if (allAssigns.length === 0) {
      const empty = list.createDiv('hc-empty');
      empty.createDiv({
        cls: 'hc-empty-text',
        text: showDone ? 'No assignments found.' : 'No pending assignments.',
      });
      return;
    }

    for (const a of allAssigns) {
      const cls = classes.find(c => c.id === a.classId);
      if (!cls) continue;

      const info      = a.dueDate ? getDueInfo(a.dueDate) : null;
      const color     = getColor(cls.colorIndex);

      const row = list.createDiv('hc-assign-row');
      if (a.status === 'done' || a.classInactive) row.addClass('hc-assign-row--done');

      // Type pill
      renderTypePill(row, a.type);

      // Middle: title, class chip + lecture context, grade (once done)
      const mid = row.createDiv('hc-assign-mid');
      mid.createDiv({ cls: 'hc-assign-title', text: a.title });

      const contextRow = mid.createDiv('hc-assign-context-row');
      const classChip  = contextRow.createSpan({ cls: 'hc-assign-class-chip' });
      renderClassIcon(classChip, cls);
      classChip.createSpan({ text: cls.code });
      classChip.style.color = accentText(color);

      let lecLabel = 'Class-level';
      if (a.lectureId) {
        const lec = (cls.lectures || []).find(l => l.id === a.lectureId);
        if (lec) {
          const sorted = getLecturesSorted(cls);
          const num    = sorted.indexOf(lec) + 1;
          lecLabel     = `L${num} — ${lec.title}`;
        }
      }
      if (a.classInactive) lecLabel += ` · Class ${classStatusLabel(cls.status).toLowerCase()}`;
      contextRow.createSpan({ cls: 'hc-assign-lecture', text: ` · ${lecLabel}` });

      if (a.status === 'done' && (a.grade || '').trim()) {
        mid.createSpan({ cls: 'hc-grade-chip', text: a.grade.trim() });
      }

      // Right: status (matches the lecture/exam position), then due date
      const right = row.createDiv('hc-assign-due');

      const statusEl = right.createDiv({ cls: `hc-assign-status hc-assign-status--${a.status} hc-status-clickable` });
      statusEl.setText(statusLabel(a.status));
      renderStatusIcon(statusEl, a.status);
      statusEl.setAttribute('aria-label', 'Click to change status');
      statusEl.addEventListener('click', (e) => {
        e.stopPropagation();
        // Rows here are spread copies from getAllAssignments — mutate the real object
        const found = this.plugin.findAssignment(sem.id, a.classId, a.id);
        if (found) {
          found.assignment.status = cycleStatus(found.assignment.status);
          this.plugin.save();
          this.render();
        }
      });

      if (info) {
        right.createDiv({ cls: 'hc-assign-due-label', text: 'Due' });
        const dateEl = right.createDiv({ cls: 'hc-assign-due-date', text: formatDate(a.dueDate) });
        if (a.status !== 'done') {
          dateEl.style.color = info.color;
          if (info.urgency === 'overdue') {
            right.createDiv({ cls: 'hc-assign-due-note', text: 'Overdue' }).style.color = info.color;
          } else if (info.urgency !== 'upcoming') {
            right.createDiv({ cls: 'hc-assign-due-note', text: info.note }).style.color = info.color;
          } else {
            right.createDiv({ cls: 'hc-assign-due-note', text: info.note });
          }
        }
      }

      row.addEventListener('click', () => this.navigate('assignment', cls.id, null, a.id));
    }
  }


  // ─── Courses ──────────────────────────────────────────────────────────────

  // Lifecycle order, not alphabetical. Sorting Completed / Dropped / Ongoing by
  // first letter would be sorting noise.
  _statusRank(cls) {
    const s = cls.status || null;
    if (s === 'ongoing') return 1;
    if (s === 'completed') return 2;
    if (s === 'dropped') return 3;
    return 0; // unset
  }

  // Clicking a new column applies that column's natural direction; clicking the
  // active column toggles. So the first click on anything is always useful.
  _coursesSortBy(key) {
    if (this.coursesSortKey === key) {
      this.coursesSortDir = this.coursesSortDir === 'asc' ? 'desc' : 'asc';
    } else {
      this.coursesSortKey = key;
      this.coursesSortDir = key === 'semester' ? 'desc' : 'asc';
    }
    this.render();
  }

  // Shared filter dropdown for the Courses view. Local closure over its own
  // panel element — the toolbar's this._semDropEl slot holds exactly one panel
  // and cannot be shared by two filters.
  _renderCoursesFilter(parent, opts) {
    const wrap = parent.createDiv('hc-global-filter-wrap');
    const btn = wrap.createEl('button', { cls: 'hc-btn hc-btn--sm' });
    const icon = btn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(icon, opts.icon);
    btn.createSpan({ cls: 'hc-global-filter-label', text: opts.label });
    const chev = btn.createSpan({ cls: 'hc-btn-icon' });
    setIcon(chev, 'chevron-down');

    let dropEl = null;
    const close = () => { if (dropEl) { dropEl.remove(); dropEl = null; } };

    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (dropEl) { close(); return; }
      dropEl = wrap.createDiv('hc-sem-drop');

      opts.options.forEach((opt, i) => {
        const item = dropEl.createDiv('hc-sem-drop-item');
        const active = opt.value === opts.current;
        if (active) item.addClass('hc-sem-drop-item--active');
        const tick = item.createSpan({ cls: 'hc-sem-drop-icon' });
        if (active) setIcon(tick, 'check');
        item.createSpan({ text: opt.label });
        item.addEventListener('click', () => { close(); opts.onPick(opt.value); });
        if (i === 0 && opts.options.length > 1) dropEl.createDiv('hc-sem-drop-divider');
      });

      setTimeout(() => document.addEventListener('click', () => close(), { once: true }), 0);
    });
  }

  _renderCoursesView(content) {
    const sems = this.plugin.data.semesters || [];

    // ── Filter ────────────────────────────────────────────────────────────────
    const visible = sems.filter(s => {
      if (this.coursesFilterYear !== null && s.year !== this.coursesFilterYear) return false;
      if (this.coursesFilterTerm !== null && s.term !== this.coursesFilterTerm) return false;
      return true;
    });

    // Flatten to rows. An empty semester simply contributes none — no heading,
    // no placeholder line, nothing to accumulate as clutter.
    const rows = [];
    for (const sem of visible) {
      for (const cls of (sem.classes || [])) rows.push({ sem, cls });
    }

    // ── Header ────────────────────────────────────────────────────────────────
    const header = content.createDiv('hc-dash-header');
    const titleWrap = header.createDiv('hc-dash-title-wrap');
    titleWrap.createDiv({ cls: 'hc-courses-title', text: 'Courses' });
    // Counts describe what is on screen, so they never disagree with the table.
    titleWrap.createDiv({
      cls: 'hc-dash-subtitle',
      text: `${rows.length} ${rows.length === 1 ? 'class' : 'classes'} · ` +
            `${visible.length} ${visible.length === 1 ? 'semester' : 'semesters'}`,
    });

    // ── Empty state — nothing exists at all ───────────────────────────────────
    if (sems.length === 0) {
      const empty = content.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'Create a semester to get started.' });
      const btn = empty.createEl('button', { cls: 'hc-btn', text: 'Create semester' });
      btn.addEventListener('click', () => {
        new AddSemesterModal(this.app, this.plugin, () => {
          this.plugin.save();
          this.render();
        }).open();
      });
      return;
    }

    // ── Filters ───────────────────────────────────────────────────────────────
    const years = [...new Set(
      sems.map(s => s.year).filter(y => typeof y === 'number')
    )].sort((a, b) => b - a);
    const terms = TERMS.filter(t => sems.some(s => s.term === t));

    if (years.length || terms.length) {
      const controlRow = content.createDiv('hc-assign-controls');
      const left = controlRow.createDiv('hc-global-left-filters');

      if (years.length) {
        this._renderCoursesFilter(left, {
          icon: 'calendar-range',
          label: this.coursesFilterYear === null ? 'All years' : String(this.coursesFilterYear),
          current: this.coursesFilterYear,
          options: [{ value: null, label: 'All years' }]
            .concat(years.map(y => ({ value: y, label: String(y) }))),
          onPick: v => { this.coursesFilterYear = v; this.render(); },
        });
      }

      if (terms.length) {
        this._renderCoursesFilter(left, {
          icon: 'filter',
          label: this.coursesFilterTerm === null ? 'All terms' : this.coursesFilterTerm,
          current: this.coursesFilterTerm,
          options: [{ value: null, label: 'All terms' }]
            .concat(terms.map(t => ({ value: t, label: t }))),
          onPick: v => { this.coursesFilterTerm = v; this.render(); },
        });
      }
    }

    if (rows.length === 0) {
      const empty = content.createDiv('hc-empty');
      empty.createDiv({
        cls: 'hc-empty-text',
        text: (this.coursesFilterYear !== null || this.coursesFilterTerm !== null)
          ? 'No classes match these filters.'
          : 'No classes yet.',
      });
      return;
    }

    // ── Sort ──────────────────────────────────────────────────────────────────
    const dir = this.coursesSortDir === 'desc' ? -1 : 1;
    const txt = (v) => (v || '');

    // Secondary sort is ALWAYS semester, newest first, then code. Permanent
    // decision: two rows with equal primary keys must not depend on array order.
    const bySemester = (a, b) => compareSemestersByTimeline(a.sem, b.sem, -1);

    const tiebreak = (a, b) =>
      bySemester(a, b) || txt(a.cls.code).localeCompare(txt(b.cls.code));

    rows.sort((a, b) => {
      let primary = 0;
      if (this.coursesSortKey === 'semester') {
        primary = compareSemestersByTimeline(a.sem, b.sem, dir);
      } else if (this.coursesSortKey === 'code') {
        primary = dir * txt(a.cls.code).localeCompare(txt(b.cls.code));
      } else if (this.coursesSortKey === 'course') {
        primary = dir * txt(a.cls.name).localeCompare(txt(b.cls.name));
      } else if (this.coursesSortKey === 'status') {
        primary = dir * (this._statusRank(a.cls) - this._statusRank(b.cls));
      }
      return primary || tiebreak(a, b);
    });

    // ── Table ─────────────────────────────────────────────────────────────────
    const table = content.createDiv('hc-courses-table');

    const headRow = table.createDiv('hc-courses-head');
    const cols = [
      { key: 'semester', label: 'Semester' },
      { key: 'code',     label: 'Code' },
      { key: 'course',   label: 'Course' },
      { key: 'status',   label: 'Status' },
    ];
    for (const col of cols) {
      const th = headRow.createDiv('hc-courses-th');
      th.createSpan({ text: col.label });
      if (this.coursesSortKey === col.key) {
        th.addClass('hc-courses-th--active');
        const arrow = th.createSpan({ cls: 'hc-courses-sort-icon' });
        setIcon(arrow, this.coursesSortDir === 'asc' ? 'chevron-up' : 'chevron-down');
      }
      th.addEventListener('click', () => this._coursesSortBy(col.key));
    }

    // Seams mark where the semester changes, but only while the table is
    // actually ordered by semester — otherwise they would divide nothing.
    const seams = this.coursesSortKey === 'semester';
    let prevSemId = null;

    for (const { sem, cls } of rows) {
      const status = cls.status || null;
      const row = table.createDiv('hc-courses-row');
      if (seams && prevSemId !== null && sem.id !== prevSemId) {
        row.addClass('hc-courses-row--seam');
      }
      prevSemId = sem.id;
      if (status === 'completed' || status === 'dropped') {
        row.addClass('hc-courses-row--inactive');
      }

      const semCell = row.createDiv('hc-courses-sem');
      semCell.createSpan({ text: sem.name });
      if (typeof sem.year !== 'number') {
        semCell.createSpan({ cls: 'hc-courses-sem-tag', text: 'Undated' });
      }

      const codeEl = row.createDiv({ cls: 'hc-courses-code' });
      renderClassIcon(codeEl, cls);
      codeEl.createSpan({ text: cls.code });
      codeEl.style.color = accentText(getColor(cls.colorIndex));

      row.createDiv({ cls: 'hc-courses-name', text: cls.name });

      const statusEl = row.createDiv({
        cls: `hc-courses-status hc-courses-status--${status || 'unset'}`,
        text: classStatusLabel(status),
      });
      statusEl.setAttribute('aria-label', 'Set class status');
      statusEl.addEventListener('click', (e) => {
        e.stopPropagation();
        const menu = new Menu();
        // Not set comes first and stays reachable, so setting a status is
        // never a one-way door.
        const options = [{ value: null, label: 'Not set' }].concat(
          CLASS_STATUSES.map(s => ({ value: s, label: classStatusLabel(s) }))
        );
        for (const opt of options) {
          menu.addItem(item => item
            .setTitle(opt.label)
            .setChecked(opt.value === status)
            .onClick(() => {
              // delete rather than = null: a cleared class and a brand-new
              // one then look identical in data.json, which is the truth.
              if (opt.value === null) delete cls.status;
              else cls.status = opt.value;
              this.plugin.save();
              this.render();
            }));
        }
        menu.showAtMouseEvent(e);
      });

      // Row actions. Right-click rather than a persistent button: Courses is a
      // quiet table and a "..." on every row would be visual noise for an action
      // most people never need. Appears only when there is somewhere to move to.
      row.addEventListener('contextmenu', (e) => {
        if (!this.plugin.moveTargetsFor(sem.id).length) return;
        e.preventDefault();
        e.stopPropagation();
        const menu = new Menu();
        menu.addItem(item => item
          .setTitle('Move to semester…')
          .setIcon('arrow-right-left')
          .onClick(() => {
            new MoveClassModal(this.app, this.plugin, sem.id, cls, () => {
              this.plugin.save();
              this.render();
            }).open();
          }));
        menu.showAtMouseEvent(e);
      });

      row.addEventListener('click', () => {
        // Courses spans every semester. Carry this row's semester forward as
        // transient view state rather than switching the current semester —
        // looking at an old term's class is not the same as being in that term.
        this.navigate('class', cls.id, null, null, null, null, sem.id);
      });
    }
  }

  _renderCalendarView(content) {
    const sem = this.plugin.getCurrentSemester();
    if (!sem) {
      const empty = content.createDiv('hc-empty');
      empty.createDiv({ cls: 'hc-empty-text', text: 'No semester found.' });
      return;
    }

    const today = new Date();
    if (this.calYear === null)  this.calYear  = today.getFullYear();
    if (this.calMonth === null) this.calMonth = today.getMonth();
    if (!this.calWeekStart)    this.calWeekStart = getWeekStartISO(getTodayISO());
    this._ensureCalFilterDefaults(sem);

    // Fills .hc-content's own box exactly (flex column, height 100%) so
    // Month's grid below can flex to the remaining space instead of always
    // being tall enough to force .hc-content's overflow-y to scroll — it now
    // only scrolls when the pane is genuinely too short for a full month
    // (see _renderMonthGrid's grid-template-rows floor).
    const root = content.createDiv('hc-cal-root');

    // ── Sticky header (controls + legend) ───────────────────────────────────
    // Pinned to the top of .hc-content's own scroll area so nav/filters stay
    // put while the grid/agenda underneath scrolls.
    const stickyHeader = root.createDiv('hc-cal-sticky-header');

    // ── Controls row ──────────────────────────────────────────────────────────
    const controls = stickyHeader.createDiv('hc-cal-controls');

    const toggle = controls.createDiv('hc-cal-view-toggle');
    const monthBtn = toggle.createEl('button', { cls: 'hc-cal-toggle-btn', text: 'Month' });
    if (this.calView === 'month') monthBtn.addClass('hc-cal-toggle-btn--active');
    const weekBtn = toggle.createEl('button', { cls: 'hc-cal-toggle-btn', text: 'Week' });
    if (this.calView === 'week') weekBtn.addClass('hc-cal-toggle-btn--active');
    monthBtn.addEventListener('click', () => { this.calView = 'month'; this.render(); });
    weekBtn.addEventListener('click',  () => { this.calView = 'week';  this.render(); });

    const nav = controls.createDiv('hc-cal-nav');
    const todayBtn = nav.createEl('button', { cls: 'hc-cal-nav-btn hc-cal-nav-today', text: 'Today' });
    const prevBtn = nav.createEl('button', { cls: 'hc-cal-nav-btn' });
    setIcon(prevBtn, 'chevron-left');
    const titleEl = nav.createDiv('hc-cal-nav-title');
    const nextBtn = nav.createEl('button', { cls: 'hc-cal-nav-btn' });
    setIcon(nextBtn, 'chevron-right');

    const MONTH_NAMES = ['January','February','March','April','May','June',
                         'July','August','September','October','November','December'];

    if (this.calView === 'month') {
      titleEl.setText(`${MONTH_NAMES[this.calMonth]} ${this.calYear}`);
      prevBtn.addEventListener('click', () => {
        this.calMonth--;
        if (this.calMonth < 0) { this.calMonth = 11; this.calYear--; }
        this.render();
      });
      nextBtn.addEventListener('click', () => {
        this.calMonth++;
        if (this.calMonth > 11) { this.calMonth = 0; this.calYear++; }
        this.render();
      });
      todayBtn.addEventListener('click', () => {
        const t = new Date();
        this.calYear = t.getFullYear();
        this.calMonth = t.getMonth();
        this.render();
      });
      this._renderCalLegend(stickyHeader, sem);
      this._renderMonthGrid(root, sem);
    } else {
      const weekEndISO = addDaysISO(this.calWeekStart, 6);
      const ws = new Date(this.calWeekStart + 'T12:00:00');
      const we = new Date(weekEndISO      + 'T12:00:00');
      const fmt = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      titleEl.setText(`${fmt(ws)} – ${fmt(we)} · W${getISOWeekNumber(this.calWeekStart)}`);
      // Monday-anchored, pages by a full week — not a today-first rolling
      // window. Today is only highlighted in the grid, not used as the
      // paging anchor; the Today button jumps back to it.
      prevBtn.addEventListener('click', () => { this.calWeekStart = addDaysISO(this.calWeekStart, -7); this.render(); });
      nextBtn.addEventListener('click', () => { this.calWeekStart = addDaysISO(this.calWeekStart,  7); this.render(); });
      todayBtn.addEventListener('click', () => { this.calWeekStart = getWeekStartISO(getTodayISO()); this.render(); });
      this._renderCalLegend(stickyHeader, sem);
      this._renderWeekGrid(root, sem);
    }
  }

  // Fills in a default (all-on) entry for any class/type not yet present,
  // without touching entries the user already toggled — so a class added
  // later shows up by default instead of silently starting hidden.
  _ensureCalFilterDefaults(sem) {
    if (!this.calFilterClassIds) this.calFilterClassIds = {};
    for (const cls of (sem.classes || [])) {
      if (!(cls.id in this.calFilterClassIds)) this.calFilterClassIds[cls.id] = true;
    }
    if (!this.calFilterTypes) this.calFilterTypes = {};
    for (const type of CAL_LEGEND_TYPES) {
      if (!(type in this.calFilterTypes)) this.calFilterTypes[type] = true;
    }
  }

  // The legend doubles as the filter: every dot is a class/type on/off
  // toggle (clicking it flips `calFilterClassIds`/`calFilterTypes`), and each
  // group label toggles every dot in its group at once.
  _renderCalLegend(content, sem) {
    const classes = sem.classes || [];
    if (classes.length === 0) return;

    const legend = content.createDiv('hc-cal-legend');

    // Lectures group — colored by class
    const classGroup = legend.createDiv('hc-cal-legend-group');
    const classGroupLabel = classGroup.createSpan({ cls: 'hc-cal-legend-grouplabel', text: 'Lectures' });
    classGroupLabel.addEventListener('click', () => {
      const allOn = classes.every(c => this.calFilterClassIds[c.id]);
      for (const c of classes) this.calFilterClassIds[c.id] = !allOn;
      this.render();
    });
    for (const cls of classes) {
      const c = getColor(cls.colorIndex);
      const item = classGroup.createDiv('hc-cal-legend-item');
      if (!this.calFilterClassIds[cls.id]) item.addClass('hc-cal-legend-item--off');
      // #44: class icon replaces the colour dot when set (shape survives e-ink);
      // no icon → keep today's dot.
      if (!renderClassIcon(item, cls, { extraCls: 'hc-cal-legend-icon' })) {
        item.createDiv('hc-cal-legend-dot').style.background = c.fill;
      }
      item.createSpan({ cls: 'hc-cal-legend-label', text: cls.code });
      item.addEventListener('click', () => {
        this.calFilterClassIds[cls.id] = !this.calFilterClassIds[cls.id];
        this.render();
      });
    }

    legend.createDiv('hc-cal-legend-sep');

    // Assignment types group — Exam included; it's a separate item kind but
    // shares this group visually and filters the same way (by due-date type).
    const typeGroup = legend.createDiv('hc-cal-legend-group');
    const typeGroupLabel = typeGroup.createSpan({ cls: 'hc-cal-legend-grouplabel', text: 'Assignments' });
    typeGroupLabel.addEventListener('click', () => {
      const allOn = CAL_LEGEND_TYPES.every(t => this.calFilterTypes[t]);
      for (const t of CAL_LEGEND_TYPES) this.calFilterTypes[t] = !allOn;
      this.render();
    });
    for (const type of CAL_LEGEND_TYPES) {
      const item = typeGroup.createDiv('hc-cal-legend-item');
      if (!this.calFilterTypes[type]) item.addClass('hc-cal-legend-item--off');
      renderTypeIcon(item, type, 'hc-cal-legend-icon');
      item.createSpan({ cls: 'hc-cal-legend-label', text: type });
      item.addEventListener('click', () => {
        this.calFilterTypes[type] = !this.calFilterTypes[type];
        this.render();
      });
    }
  }

  // Filters against the interactive legend's on/off state (_renderCalLegend
  // above). See calLegendFilterPasses for the actual (unit-tested) predicate.
  _applyCalLegendFilter(items) {
    return items.filter(item => calLegendFilterPasses(item, this.calFilterClassIds, this.calFilterTypes));
  }

  _renderMonthGrid(content, sem) {
    const todayISO = getTodayISO();
    const firstISO = makeISO(this.calYear, this.calMonth + 1, 1);
    const firstD   = new Date(firstISO + 'T12:00:00');
    const startOffset = (firstD.getDay() + 6) % 7;
    const gridStartISO = addDaysISO(firstISO, -startOffset);
    const daysInMonth = new Date(this.calYear, this.calMonth + 1, 0).getDate();
    // Only as many week-rows as this month actually needs (4–6), not a
    // fixed 6 — a month that fits in 5 rows no longer pads out a bare,
    // all-other-month 6th row.
    const rows = Math.ceil((startOffset + daysInMonth) / 7);
    const cellCount = rows * 7;

    // Pre-filter every visible day once — needed both to render cells and to
    // decide (below) whether the weekend columns can be dropped.
    const dayInfos = [];
    let hasWeekendItems = false;
    for (let i = 0; i < cellCount; i++) {
      const dateISO = addDaysISO(gridStartISO, i);
      const d = new Date(dateISO + 'T12:00:00');
      const items = this._applyCalLegendFilter(getItemsForDate(sem, dateISO, null));
      if (isWeekendDate(d) && items.length > 0) hasWeekendItems = true;
      dayInfos.push({ dateISO, d, items });
    }

    // Sat/Sun columns are dropped for the whole grid only when NEITHER has
    // anything anywhere in the visible month — a single weekend lecture or
    // due date keeps both columns for the full month, since a grid column
    // is "Saturday" for every row, not just the row with content.
    const dayLabels = hasWeekendItems
      ? ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']
      : ['Mon','Tue','Wed','Thu','Fri'];

    const grid = content.createDiv('hc-cal-grid hc-cal-grid--month');
    grid.style.gridTemplateColumns = `auto repeat(${dayLabels.length}, 1fr)`;
    grid.style.gridTemplateRows = `auto repeat(${rows}, minmax(82px, 1fr))`;

    grid.createDiv('hc-cal-weeknum-header');
    for (const d of dayLabels) {
      grid.createDiv({ cls: 'hc-cal-day-header', text: d });
    }

    for (let row = 0; row < rows; row++) {
      grid.createDiv({ cls: 'hc-cal-weeknum', text: String(getISOWeekNumber(dayInfos[row * 7].dateISO)) });

      for (let col = 0; col < dayLabels.length; col++) {
        const { dateISO, d, items } = dayInfos[row * 7 + col];
        const inMonth = d.getMonth() === this.calMonth && d.getFullYear() === this.calYear;
        const isToday = dateISO === todayISO;

        const cell = grid.createDiv('hc-cal-cell');
        if (isToday)  cell.addClass('hc-cal-cell--today');
        if (!inMonth) cell.addClass('hc-cal-cell--other-month');
        if (items.length > 0) {
          cell.addClass('hc-cal-cell--has-items');
          cell.addEventListener('click', () => this._showCalPopover(items, cell, dateISO));
        }

        const dateNum = cell.createDiv('hc-cal-date-num');
        dateNum.setText(String(d.getDate()));
        if (isToday) dateNum.addClass('hc-cal-date-num--today');

        // Type-colored pills — display only, no individual click listeners
        const maxPills = 3;
        const shown = items.slice(0, maxPills);
        const extra = items.length - maxPills;
        const runs = markClassRuns(shown);

        shown.forEach((item, idx) => {
          const style = getCalItemStyle(item);
          const overdue = this._isCalItemOverdue(item);
          const done    = this._isCalItemDone(item);
          let pillCls = 'hc-cal-pill';
          if (item.kind === 'lecture') pillCls += ' hc-cal-pill--lecture';
          if (runs[idx]) pillCls += ` hc-cal-run hc-cal-run--${runs[idx]}`;
          const pill = cell.createDiv(pillCls);
          if (runs[idx]) pill.style.setProperty('--hc-run-color', getColor(item.cls.colorIndex).accent);
          if (done) {
            pill.style.background = 'var(--background-modifier-border)';
            pill.style.color = 'var(--text-muted)';
            pill.style.textDecoration = 'line-through';
          } else {
            pill.style.background = style.bg;
            pill.style.color = overdue ? (einkActive ? EINK_URGENT_COLOR : '#E24B4A') : style.color;
          }
          // #44: mixed-class context → class icon leads. Lectures show only the
          // class icon (presentation fallback); assignments/exams show class + type.
          const iconColor = done ? 'var(--text-muted)'
            : overdue ? (einkActive ? EINK_URGENT_COLOR : '#E24B4A')
            : style.color;
          if (item.kind === 'lecture') {
            renderClassIcon(pill, item.cls, { fallback: 'presentation', extraCls: 'hc-cal-pill-icon', color: iconColor });
          } else {
            renderClassIcon(pill, item.cls, { extraCls: 'hc-cal-pill-icon', color: iconColor });
            renderTypeIcon(pill, calItemTypeKey(item), 'hc-cal-pill-icon', iconColor);
          }
          pill.createSpan({ text: calItemDisplayTitle(item) });
        });

        if (extra > 0) {
          cell.createDiv({ cls: 'hc-cal-more', text: `+${extra} more` });
        }
      }
    }
  }

  // Week is a 7-column grid (Mon–Sun), same shape as before #21 — but an
  // empty weekend column is dropped outright rather than shown as a bare
  // "nothing here" column, since most classes never meet weekends and it's
  // dead space most weeks. A weekend day WITH something on it still shows.
  // Column count is therefore dynamic (5–7), set inline since the CSS grid
  // template can't know it ahead of render.
  _renderWeekGrid(content, sem) {
    const todayISO = getTodayISO();
    const SHORT_DAYS = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];

    const days = [];
    for (let i = 0; i < 7; i++) {
      const dateISO = addDaysISO(this.calWeekStart, i);
      const d = new Date(dateISO + 'T12:00:00');
      const items = this._applyCalLegendFilter(getItemsForDate(sem, dateISO, null));
      if (isWeekendDate(d) && items.length === 0) continue;
      days.push({ dateISO, d, dayIdx: i, items });
    }

    const grid = content.createDiv('hc-cal-grid hc-cal-grid--week');
    grid.style.gridTemplateColumns = `repeat(${days.length}, 1fr)`;

    // Header row
    for (const { dateISO, d, dayIdx } of days) {
      const isToday = dateISO === todayISO;
      const hdr = grid.createDiv('hc-cal-week-header');
      if (isToday) hdr.addClass('hc-cal-week-header--today');
      hdr.createDiv({ cls: 'hc-cal-week-header-day',  text: SHORT_DAYS[dayIdx] });
      hdr.createDiv({ cls: 'hc-cal-week-header-date', text: String(d.getDate()) });
    }

    // Content row — cell click → popover
    for (const { dateISO, items } of days) {
      const isToday = dateISO === todayISO;

      const cell = grid.createDiv('hc-cal-week-cell');
      if (isToday) cell.addClass('hc-cal-week-cell--today');
      if (items.length > 0) {
        cell.addClass('hc-cal-week-cell--has-items');
        cell.addEventListener('click', () => this._showCalPopover(items, cell, dateISO));
      }

      const weekRuns = markClassRuns(items);

      items.forEach((item, idx) => {
        const style = getCalItemStyle(item);
        const overdue = this._isCalItemOverdue(item);
        const done    = this._isCalItemDone(item);
        let weekPillCls = 'hc-cal-week-pill';
        if (item.kind === 'lecture') weekPillCls += ' hc-cal-week-pill--lecture';
        if (weekRuns[idx]) weekPillCls += ` hc-cal-run hc-cal-run--${weekRuns[idx]}`;
        const pill = cell.createDiv(weekPillCls);
        if (weekRuns[idx]) pill.style.setProperty('--hc-run-color', getColor(item.cls.colorIndex).accent);
        if (done) {
          pill.style.background = 'var(--background-modifier-border)';
          pill.style.color = 'var(--text-muted)';
          pill.style.textDecoration = 'line-through';
        } else {
          pill.style.background = style.bg;
          pill.style.color = overdue ? (einkActive ? EINK_URGENT_COLOR : '#E24B4A') : style.color;
        }
        pill.setText(calItemDisplayTitle(item));
      });
    }
  }

  _isCalItemOverdue(item) {
    if (item.kind === 'lecture') return false;
    if (item.kind === 'assignment') {
      return item.assignment.dueDate
        && getDaysUntil(item.assignment.dueDate) < 0
        && item.assignment.status !== 'done';
    }
    if (item.kind === 'exam') {
      return item.exam.dueDate
        && getDaysUntil(item.exam.dueDate) < 0
        && item.exam.status !== 'done';
    }
    return false;
  }

  _isCalItemDone(item) {
    if (item.kind === 'lecture')    return item.lec.status === 'done';
    if (item.kind === 'assignment') return item.assignment.status === 'done';
    if (item.kind === 'exam')       return item.exam.status === 'done';
    return false;
  }

  _navigateCalItem(item) {
    if (item.kind === 'lecture')    this.navigate('lecture',    item.cls.id, item.lec.id);
    if (item.kind === 'assignment') this.navigate('assignment', item.cls.id, item.lectureId, item.assignment.id);
    if (item.kind === 'exam')       this.navigate('exam',       item.cls.id, null, null, item.exam.id);
  }

  _showCalPopover(items, cellEl, dateISO) {
    this._closeCalPopover();
    if (!items.length) return;

    const pop = document.body.createDiv('hc-cal-popover');
    this._calPopoverEl = pop;

    const rect = cellEl.getBoundingClientRect();
    const popW = 240;
    const left = (rect.right + popW + 8 < window.innerWidth)
      ? rect.right + 4
      : rect.left - popW - 4;
    const top = Math.max(8, Math.min(rect.top, window.innerHeight - 320));
    pop.style.left = `${left}px`;
    pop.style.top  = `${top}px`;
    // `top` above is only clamped so the popover doesn't START off-screen —
    // it doesn't limit how tall the item list can grow, so a day with more
    // items than fit below `top` used to overflow past the viewport bottom
    // with no way to scroll to them. Cap the actual height to the space
    // that's really there; CSS's overflow-y then scrolls the rest.
    pop.style.maxHeight = `${window.innerHeight - top - 8}px`;

    pop.createDiv({ cls: 'hc-cal-popover-date', text: formatDateLong(dateISO) });

    const popRuns = markClassRuns(items);

    items.forEach((item, idx) => {
      const style = getCalItemStyle(item);
      const overdue = this._isCalItemOverdue(item);
      const row = pop.createDiv('hc-cal-popover-item');
      if (overdue) row.addClass('hc-cal-popover-item--overdue');
      if (popRuns[idx]) {
        row.addClass('hc-cal-run', `hc-cal-run--${popRuns[idx]}`);
        row.style.setProperty('--hc-run-color', getColor(item.cls.colorIndex).accent);
      }

      // #44: the row already carries a "Lecture/Exam/type" text label, so the
      // icon slot shows the class. Fallback when the class has no icon: the
      // lecture marker / the item's type icon.
      const popIconColor = overdue ? (einkActive ? EINK_URGENT_COLOR : '#E24B4A') : style.color;
      const popFallback = item.kind === 'lecture' ? 'presentation' : typeIcon(calItemTypeKey(item));
      renderClassIcon(row, item.cls, { fallback: popFallback, extraCls: 'hc-cal-popover-icon', color: popIconColor });

      const info = row.createDiv('hc-cal-popover-info');
      const kindText = item.kind === 'lecture' ? 'Lecture'
        : item.kind === 'exam' ? 'Exam'
        : (item.assignment.type || 'Assignment');
      info.createSpan({ cls: 'hc-cal-popover-kind',  text: kindText });
      info.createDiv({  cls: 'hc-cal-popover-title', text: item.title });

      // §1.3 merged time — a lecture that matched its class's meeting schedule.
      if (item.kind === 'lecture' && item.meetingStartTime) {
        info.createDiv({ cls: 'hc-cal-popover-time', text: formatTimeRange(item.meetingStartTime, item.meetingEndTime) });
      }

      // #41 — this lecture's own location/professor if set, else the
      // class's. Both already resolved onto the item by getItemsForDate().
      if (item.kind === 'lecture' && (item.location || item.professorName)) {
        const parts = [item.location, item.professorName].filter(Boolean);
        info.createDiv({ cls: 'hc-cal-popover-time', text: parts.join(' · ') });
      }

      // Class code in muted text
      info.createDiv({ cls: 'hc-cal-popover-class', text: item.cls.code });

      row.addEventListener('click', () => {
        this._closeCalPopover();
        this._navigateCalItem(item);
      });
    });

    this._calPopoverCloseHandler = (e) => {
      if (!pop.contains(e.target)) this._closeCalPopover();
    };
    setTimeout(() => document.addEventListener('click', this._calPopoverCloseHandler, true), 0);
  }

  _closeCalPopover() {
    if (this._calPopoverEl) { this._calPopoverEl.remove(); this._calPopoverEl = null; }
    if (this._calPopoverCloseHandler) {
      document.removeEventListener('click', this._calPopoverCloseHandler, true);
      this._calPopoverCloseHandler = null;
    }
  }

  // ─── Dropdown cleanup ─────────────────────────────────────────────────────

  _closeSemDrop() {
    if (this._semDropEl) { this._semDropEl.remove(); this._semDropEl = null; }
    if (this._semCloseHandler) {
      document.removeEventListener('click', this._semCloseHandler, true);
      this._semCloseHandler = null;
    }
  }
}

// ─── Modals ───────────────────────────────────────────────────────────────────

class AddSemesterModal extends Modal {
  constructor(app, plugin, onSave) {
    super(app);
    this.plugin = plugin;
    this.onSave = onSave;
    this.name = '';
    this.term = '';
    this.year = '';
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'New semester' });

    let nameInput = null;

    new Setting(contentEl)
      .setName('Semester name')
      .setDesc('e.g. Fall 2025, Spring 2026')
      .addText(text => {
        nameInput = text.inputEl;
        text.setPlaceholder('Fall 2025').onChange(v => this.name = v);
        text.inputEl.focus();
        text.inputEl.addEventListener('keydown', e => { if (e.key === 'Enter') this._save(); });
      });

    // Fills an empty name field only. Never overwrites something you typed.
    const autofill = () => {
      if (!nameInput || nameInput.value.trim()) return;
      if (!this.term || !this.year.trim()) return;
      nameInput.value = `${this.term} ${this.year.trim()}`;
      this.name = nameInput.value;
    };

    _renderSemesterDateFields(contentEl, this, autofill);

    this._renderFooter(contentEl, 'Create semester', () => this._save());
  }

  _save() {
    if (!this.name.trim()) { new Notice('Semester name is required.'); return; }
    const year = _parseYearField(this.year);
    if (year === false) { new Notice('Year must be a 4-digit year between 1900 and 2199.'); return; }
    this.plugin.addSemester(this.name, this.term || null, year);
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

// Shared by both semester modals: term dropdown + year field, wired to
// `target.term` / `target.year`, with an optional autofill callback.
function _renderSemesterDateFields(contentEl, target, onChange) {
  new Setting(contentEl)
    .setName('Term')
    .setDesc('Optional. Sorts this semester in the Courses view.')
    .addDropdown(drop => {
      drop.addOption('', '—');
      for (const t of TERMS) drop.addOption(t, t);
      drop.setValue(target.term || '');
      drop.onChange(v => { target.term = v; if (onChange) onChange(); });
    });

  new Setting(contentEl)
    .setName('Year')
    .addText(text => {
      text.setPlaceholder('2026');
      text.setValue(target.year || '');
      text.onChange(v => { target.year = v; if (onChange) onChange(); });
    });
}

// '' -> null (cleared, valid). A bad value -> false, so the caller can tell
// "left blank" apart from "typed nonsense" and only complain about the latter.
function _parseYearField(raw) {
  const v = (raw || '').trim();
  if (!v) return null;
  if (!/^\d{4}$/.test(v)) return false;
  const n = parseInt(v, 10);
  if (n < 1900 || n > 2199) return false;
  return n;
}

class EditSemesterModal extends Modal {
  constructor(app, plugin, sem, onSave) {
    super(app);
    this.plugin = plugin;
    this.sem = sem;
    this.onSave = onSave;
    this.name = sem.name;
    this.term = sem.term || '';
    this.year = typeof sem.year === 'number' ? String(sem.year) : '';
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Edit semester' });

    let nameInput = null;

    new Setting(contentEl)
      .setName('Semester name')
      .addText(text => {
        nameInput = text.inputEl;
        text.setValue(this.sem.name).onChange(v => this.name = v);
        text.inputEl.focus();
        text.inputEl.select();
        text.inputEl.addEventListener('keydown', e => { if (e.key === 'Enter') this._save(); });
      });

    const autofill = () => {
      if (!nameInput || nameInput.value.trim()) return;
      if (!this.term || !this.year.trim()) return;
      nameInput.value = `${this.term} ${this.year.trim()}`;
      this.name = nameInput.value;
    };

    _renderSemesterDateFields(contentEl, this, autofill);

    this._renderFooter(contentEl, 'Save', () => this._save());
  }

  _save() {
    if (!this.name.trim()) { new Notice('Semester name is required.'); return; }
    const year = _parseYearField(this.year);
    if (year === false) { new Notice('Year must be a 4-digit year between 1900 and 2199.'); return; }
    this.plugin.updateSemester(this.sem.id, {
      name: this.name,
      term: this.term || null,
      year,
    });
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

// First-use explainer for removing a semester from the switcher. Shown once, then
// never again — the action is reversible, so a standing confirmation would be
// friction without a purpose.
class RemoveSemesterModal extends Modal {
  constructor(app, plugin, sem, onConfirm) {
    super(app);
    this.plugin = plugin;
    this.sem = sem;
    this.onConfirm = onConfirm;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Remove from list' });

    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: `"${this.sem.name}" will stop appearing in the semester switcher. Nothing is deleted — its classes, lectures, assignments, exams, and library stay exactly as they are.`,
    });
    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: 'You can still reach and edit its classes in Courses, and bring it back any time with "Show removed semesters" in the same dropdown.',
    });

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    const okBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--primary', text: 'Remove from list' });
    okBtn.addEventListener('click', () => {
      this.onConfirm();
      this.close();
    });
  }

  onClose() { this.contentEl.empty(); }
}

// The way back. Lists removed semesters; clicking one restores it and selects it.
class RemovedSemestersModal extends Modal {
  constructor(app, plugin, onChange) {
    super(app);
    this.plugin = plugin;
    this.onChange = onChange;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Removed semesters' });

    const removed = this.plugin.removedSemesters()
      .sort((a, b) => compareSemestersByTimeline(a, b, 1));
    if (!removed.length) {
      contentEl.createEl('p', { cls: 'hc-modal-body', text: 'No semesters have been removed.' });
      return;
    }

    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: 'These are hidden from the switcher. Choose one to bring it back and switch to it.',
    });

    const list = contentEl.createDiv('hc-removed-list');
    for (const s of removed) {
      const row = list.createDiv('hc-removed-row');
      const info = row.createDiv('hc-removed-info');
      info.createDiv({ cls: 'hc-removed-name', text: s.name });
      const n = (s.classes || []).length;
      info.createDiv({ cls: 'hc-removed-meta', text: `${n} ${n === 1 ? 'class' : 'classes'}` });
      const restoreBtn = row.createEl('button', { cls: 'hc-btn', text: 'Restore' });
      restoreBtn.addEventListener('click', () => {
        this.plugin.restoreSemester(s.id);
        this.onChange();
        this.close();
      });
    }
  }

  onClose() { this.contentEl.empty(); }
}

class DeleteSemesterModal extends Modal {
  constructor(app, plugin, sem, onDelete) {
    super(app);
    this.plugin = plugin;
    this.sem = sem;
    this.onDelete = onDelete;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Delete semester' });

    // Body count — say exactly what is about to be lost
    const classes = this.sem.classes || [];
    let lectures = 0, assignments = 0, exams = 0;
    for (const cls of classes) {
      lectures += (cls.lectures || []).length;
      assignments += (cls.assignments || []).length;
      for (const lec of (cls.lectures || [])) assignments += (lec.assignments || []).length;
      exams += (cls.exams || []).length;
    }
    const resources = (this.sem.resources || []).length;

    const count = (n, singular, pluralWord) => `${n} ${n === 1 ? singular : (pluralWord || singular + 's')}`;
    const parts = [
      count(classes.length, 'class', 'classes'),
      count(lectures, 'lecture'),
      count(assignments, 'assignment'),
      count(exams, 'exam'),
      count(resources, 'library resource'),
    ];

    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: `Delete "${this.sem.name}" and everything in it: ${parts.join(', ')}. This cannot be undone.`,
    });

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    const deleteBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--danger', text: 'Delete semester' });
    deleteBtn.addEventListener('click', () => {
      this.plugin.deleteSemester(this.sem.id);
      this.onDelete();
      this.close();
    });
  }

  onClose() { this.contentEl.empty(); }
}

// #41 — shared by AddLectureModal and EditLectureModal. A lecture's time
// override doesn't need the date-range checks validateClassSchedule below
// does (a lecture already has its own single `date`), just the two rules
// that are meaningless to skip: both-or-neither, and end after start.
function validateLectureTime(meetingStartTime, meetingEndTime) {
  if (!meetingStartTime && !meetingEndTime) return null;
  if (!meetingStartTime || !meetingEndTime) {
    return 'Both start and end time are required together.';
  }
  if (meetingEndTime <= meetingStartTime) {
    return 'End time must be after start time.';
  }
  return null;
}

// Shared by AddClassModal and EditClassModal. Date range is required once a
// time is set — this ties the §1.3 synthesis feature's correctness to
// itself, not to a semester-level date range that doesn't exist, and
// prevents a finished short module from meeting forever. Returns an error
// string, or null if valid.
function validateClassSchedule(formData) {
  const { startDate, endDate, meetingStartTime, meetingEndTime } = formData;
  const anyTimeSet = !!(meetingStartTime || meetingEndTime);
  if (anyTimeSet) {
    if (!meetingStartTime || !meetingEndTime) {
      return 'Both start and end time are required together.';
    }
    if (meetingEndTime <= meetingStartTime) {
      return 'End time must be after start time.';
    }
    if (!startDate || !endDate) {
      return 'Start and end date are required once meeting times are set.';
    }
  }
  if (startDate && endDate && endDate < startDate) {
    return 'End date must be after start date.';
  }
  return null;
}

const CLASS_MODAL_TABS = ['Details', 'People', 'Schedule'];

class AddClassModal extends Modal {
  constructor(app, plugin, semesterId, onSave) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.onSave = onSave;
    this.currentTab = 'Details';
    this.formData = {
      name: '', code: '', courseUrl: '', meetingLink: '',
      professorName: '', professorEmail: '', officeHours: '',
      taName: '', taEmail: '', taOfficeHours: '',
      meetingDays: [],
      location: '', startDate: '', endDate: '', meetingStartTime: '', meetingEndTime: '',
      icon: '',
    };
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    contentEl.addClass('hc-class-modal');
    this.modalEl.addClass('hc-class-modal-frame');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Add class' });

    const tabRow = contentEl.createDiv('hc-tab-row');
    const fieldsEl = contentEl.createDiv('hc-class-modal-fields');

    const renderTabs = () => {
      tabRow.empty();
      for (const tab of CLASS_MODAL_TABS) {
        const btn = tabRow.createEl('button', { cls: 'hc-tab', text: tab });
        if (tab === this.currentTab) btn.addClass('hc-tab--active');
        btn.addEventListener('click', () => {
          this.currentTab = tab;
          renderTabs();
          renderFields();
        });
      }
    };

    const renderFields = () => {
      fieldsEl.empty();
      if (this.currentTab === 'Details')       this._renderDetailsFields(fieldsEl);
      else if (this.currentTab === 'People')   this._renderPeopleFields(fieldsEl);
      else                                     this._renderScheduleFields(fieldsEl);
    };

    renderTabs();
    renderFields();

    this._renderFooter(contentEl, 'Add class', () => this._save());
  }

  // Every field carries setValue(formData.x) alongside its placeholder —
  // fields are torn down and rebuilt on every tab switch, so without this
  // anything typed on a tab you've left would look erased, even though
  // formData still has it.
  _renderDetailsFields(contentEl) {
    new Setting(contentEl).setName('Class name').addText(text => {
      text.setPlaceholder('Introduction to the Old Testament').setValue(this.formData.name).onChange(v => this.formData.name = v);
      text.inputEl.focus();
    });

    new Setting(contentEl).setName('Class code').addText(text => {
      text.setPlaceholder('RLST 145').setValue(this.formData.code).onChange(v => this.formData.code = v);
    });

    new Setting(contentEl).setName('Course page URL').addText(text => {
      text.setPlaceholder('https://www.coursera.org/learn/...').setValue(this.formData.courseUrl).onChange(v => this.formData.courseUrl = v);
      text.inputEl.type = 'url';
    });

    this._renderClassIconField(contentEl);
  }

  _renderPeopleFields(contentEl) {
    new Setting(contentEl).setName('Professor name').addText(text => {
      text.setPlaceholder('Dr. Sarah Cohen').setValue(this.formData.professorName).onChange(v => this.formData.professorName = v);
    });

    new Setting(contentEl).setName('Professor email').addText(text => {
      text.setPlaceholder('cohen@university.edu').setValue(this.formData.professorEmail).onChange(v => this.formData.professorEmail = v);
      text.inputEl.type = 'email';
    });

    new Setting(contentEl).setName('Office hours').addText(text => {
      text.setPlaceholder('Wed 2–4 PM (Room 214)').setValue(this.formData.officeHours).onChange(v => this.formData.officeHours = v);
    });

    new Setting(contentEl).setName('TA name').addText(text => {
      text.setPlaceholder('Daniel Reyes').setValue(this.formData.taName).onChange(v => this.formData.taName = v);
    });

    new Setting(contentEl).setName('TA email').addText(text => {
      text.setPlaceholder('reyes@university.edu').setValue(this.formData.taEmail).onChange(v => this.formData.taEmail = v);
      text.inputEl.type = 'email';
    });

    new Setting(contentEl).setName('TA office hours').addText(text => {
      text.setPlaceholder('Mon 10–11 AM (Room 108)').setValue(this.formData.taOfficeHours).onChange(v => this.formData.taOfficeHours = v);
    });
  }

  _renderScheduleFields(contentEl) {
    this._renderDaysPicker(contentEl);

    new Setting(contentEl).setName('Location').addText(text => {
      text.setPlaceholder('Room 214 or Zoom').setValue(this.formData.location).onChange(v => this.formData.location = v);
    });

    new Setting(contentEl).setName('Start date').addText(text => {
      text.inputEl.type = 'date';
      text.setValue(this.formData.startDate).onChange(v => this.formData.startDate = v);
    });

    new Setting(contentEl).setName('End date').addText(text => {
      text.inputEl.type = 'date';
      text.setValue(this.formData.endDate).onChange(v => this.formData.endDate = v);
    });

    renderTimePicker(contentEl, 'Start time', this.formData.meetingStartTime, v => this.formData.meetingStartTime = v);
    renderTimePicker(contentEl, 'End time', this.formData.meetingEndTime, v => this.formData.meetingEndTime = v);

    new Setting(contentEl).setName('Meeting link').addText(text => {
      text.setPlaceholder('https://zoom.us/j/...').setValue(this.formData.meetingLink).onChange(v => this.formData.meetingLink = v);
      text.inputEl.type = 'url';
    });
  }

  _renderDaysPicker(contentEl) {
    const setting = new Setting(contentEl).setName('Meeting days');
    const picker = setting.controlEl.createDiv('hc-days-picker');
    for (const day of DAYS) {
      const chip = picker.createEl('button', { cls: 'hc-day-toggle', text: day, type: 'button' });
      if (this.formData.meetingDays.includes(day)) chip.addClass('hc-day-toggle--active');
      chip.addEventListener('click', () => {
        const idx = this.formData.meetingDays.indexOf(day);
        if (idx === -1) { this.formData.meetingDays.push(day); chip.addClass('hc-day-toggle--active'); }
        else { this.formData.meetingDays.splice(idx, 1); chip.removeClass('hc-day-toggle--active'); }
      });
    }
  }

  _save() {
    if (!this.formData.name.trim()) { new Notice('Class name is required.'); return; }
    const scheduleError = validateClassSchedule(this.formData);
    if (scheduleError) { new Notice(scheduleError); return; }
    this.plugin.addClass(this.semesterId, this.formData);
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

class EditClassModal extends Modal {
  constructor(app, plugin, semesterId, cls, onSave) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.cls = cls;
    this.onSave = onSave;
    this.currentTab = 'Details';
    this.formData = {
      name: cls.name || '',
      code: cls.code || '',
      courseUrl: cls.courseUrl || '',
      meetingLink: cls.meetingLink || '',
      professorName: cls.professorName || '',
      professorEmail: cls.professorEmail || '',
      officeHours: cls.officeHours || '',
      taName: cls.taName || '',
      taEmail: cls.taEmail || '',
      taOfficeHours: cls.taOfficeHours || '',
      meetingDays: [...(cls.meetingDays || [])],
      location: cls.location || '',
      startDate: cls.startDate || '',
      endDate: cls.endDate || '',
      meetingStartTime: cls.meetingStartTime || '',
      meetingEndTime: cls.meetingEndTime || '',
      icon: cls.icon || '',
    };
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    contentEl.addClass('hc-class-modal');
    this.modalEl.addClass('hc-class-modal-frame');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Edit class' });

    const tabRow = contentEl.createDiv('hc-tab-row');
    const fieldsEl = contentEl.createDiv('hc-class-modal-fields');

    const renderTabs = () => {
      tabRow.empty();
      for (const tab of CLASS_MODAL_TABS) {
        const btn = tabRow.createEl('button', { cls: 'hc-tab', text: tab });
        if (tab === this.currentTab) btn.addClass('hc-tab--active');
        btn.addEventListener('click', () => {
          this.currentTab = tab;
          renderTabs();
          renderFields();
        });
      }
    };

    const renderFields = () => {
      fieldsEl.empty();
      if (this.currentTab === 'Details')       this._renderDetailsFields(fieldsEl);
      else if (this.currentTab === 'People')   this._renderPeopleFields(fieldsEl);
      else                                     this._renderScheduleFields(fieldsEl);
    };

    renderTabs();
    renderFields();

    this._renderFooter(contentEl, 'Save changes', () => this._save());
  }

  _renderDetailsFields(contentEl) {
    new Setting(contentEl).setName('Class name').addText(text => {
      text.setValue(this.formData.name).onChange(v => this.formData.name = v);
      text.inputEl.focus();
    });

    new Setting(contentEl).setName('Class code').addText(text => {
      text.setValue(this.formData.code).onChange(v => this.formData.code = v);
    });

    new Setting(contentEl).setName('Course page URL').addText(text => {
      text.setValue(this.formData.courseUrl).onChange(v => this.formData.courseUrl = v);
      text.inputEl.type = 'url';
    });

    this._renderClassIconField(contentEl);
  }

  _renderPeopleFields(contentEl) {
    new Setting(contentEl).setName('Professor name').addText(text => {
      text.setValue(this.formData.professorName).onChange(v => this.formData.professorName = v);
    });

    new Setting(contentEl).setName('Professor email').addText(text => {
      text.setValue(this.formData.professorEmail).onChange(v => this.formData.professorEmail = v);
      text.inputEl.type = 'email';
    });

    new Setting(contentEl).setName('Office hours').addText(text => {
      text.setValue(this.formData.officeHours).onChange(v => this.formData.officeHours = v);
    });

    new Setting(contentEl).setName('TA name').addText(text => {
      text.setValue(this.formData.taName).onChange(v => this.formData.taName = v);
    });

    new Setting(contentEl).setName('TA email').addText(text => {
      text.setValue(this.formData.taEmail).onChange(v => this.formData.taEmail = v);
      text.inputEl.type = 'email';
    });

    new Setting(contentEl).setName('TA office hours').addText(text => {
      text.setValue(this.formData.taOfficeHours).onChange(v => this.formData.taOfficeHours = v);
    });
  }

  _renderScheduleFields(contentEl) {
    this._renderDaysPicker(contentEl);

    new Setting(contentEl).setName('Location').addText(text => {
      text.setValue(this.formData.location).onChange(v => this.formData.location = v);
    });

    new Setting(contentEl).setName('Start date').addText(text => {
      text.inputEl.type = 'date';
      text.setValue(this.formData.startDate).onChange(v => this.formData.startDate = v);
    });

    new Setting(contentEl).setName('End date').addText(text => {
      text.inputEl.type = 'date';
      text.setValue(this.formData.endDate).onChange(v => this.formData.endDate = v);
    });

    renderTimePicker(contentEl, 'Start time', this.formData.meetingStartTime, v => this.formData.meetingStartTime = v);
    renderTimePicker(contentEl, 'End time', this.formData.meetingEndTime, v => this.formData.meetingEndTime = v);

    new Setting(contentEl).setName('Meeting link').addText(text => {
      text.setValue(this.formData.meetingLink).onChange(v => this.formData.meetingLink = v);
      text.inputEl.type = 'url';
    });
  }

  _renderDaysPicker(contentEl) {
    const setting = new Setting(contentEl).setName('Meeting days');
    const picker = setting.controlEl.createDiv('hc-days-picker');
    for (const day of DAYS) {
      const chip = picker.createEl('button', { cls: 'hc-day-toggle', text: day, type: 'button' });
      if (this.formData.meetingDays.includes(day)) chip.addClass('hc-day-toggle--active');
      chip.addEventListener('click', () => {
        const idx = this.formData.meetingDays.indexOf(day);
        if (idx === -1) { this.formData.meetingDays.push(day); chip.addClass('hc-day-toggle--active'); }
        else { this.formData.meetingDays.splice(idx, 1); chip.removeClass('hc-day-toggle--active'); }
      });
    }
  }

  _save() {
    if (!this.formData.name.trim()) { new Notice('Class name is required.'); return; }
    const scheduleError = validateClassSchedule(this.formData);
    if (scheduleError) { new Notice(scheduleError); return; }
    this.plugin.updateClass(this.semesterId, this.cls.id, {
      name: this.formData.name.trim(),
      code: this.formData.code.trim(),
      courseUrl: this.formData.courseUrl.trim(),
      meetingLink: this.formData.meetingLink.trim(),
      professorName: this.formData.professorName.trim(),
      professorEmail: this.formData.professorEmail.trim(),
      officeHours: this.formData.officeHours.trim(),
      taName: this.formData.taName.trim(),
      taEmail: this.formData.taEmail.trim(),
      taOfficeHours: this.formData.taOfficeHours.trim(),
      meetingDays: this.formData.meetingDays,
      location: this.formData.location.trim(),
      startDate: this.formData.startDate,
      endDate: this.formData.endDate,
      meetingStartTime: this.formData.meetingStartTime,
      meetingEndTime: this.formData.meetingEndTime,
      icon: (this.formData.icon || '').trim(),
    });
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

// Moves a class into another semester. Names what travels before it happens —
// the class carries its own lectures/assignments/exams, but resources need
// explaining because they live on the semester, not the class.
class MoveClassModal extends Modal {
  constructor(app, plugin, sourceSemesterId, cls, onMove) {
    super(app);
    this.plugin = plugin;
    this.sourceSemesterId = sourceSemesterId;
    this.cls = cls;
    this.onMove = onMove;
    this.targetId = null;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Move class' });

    const targets = this.plugin.moveTargetsFor(this.sourceSemesterId);
    if (!targets.length) {
      contentEl.createEl('p', {
        cls: 'hc-modal-body',
        text: 'There is no other semester to move this class into. Create one first.',
      });
      return;
    }

    // What actually travels — counted, not promised in the abstract.
    const lectures = (this.cls.lectures || []).length;
    const assignments = this.plugin._allClassAssignments(this.cls).length;
    const exams = (this.cls.exams || []).length;
    const n = (v, s, p) => `${v} ${v === 1 ? s : (p || s + 's')}`;
    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: `"${this.cls.code} — ${this.cls.name}" moves with ${n(lectures, 'lecture')}, ${n(assignments, 'assignment')}, and ${n(exams, 'exam')}. Nothing is deleted.`,
    });

    const targetOptions = {};
    for (const s of targets) targetOptions[s.id] = s.name;
    this.targetId = targets[0].id;
    new Setting(contentEl).setName('Move to').addDropdown(dd => {
      dd.addOptions(targetOptions);
      dd.setValue(this.targetId);
      dd.onChange(v => { this.targetId = v; });
    });

    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: 'Library resources used only by this class move with it. Any shared with a class staying behind are copied, so neither side loses a book.',
    });

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    const moveBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--primary', text: 'Move class' });
    moveBtn.addEventListener('click', () => {
      const target = this.plugin.data.semesters.find(s => s.id === this.targetId);
      if (this.plugin.moveClass(this.sourceSemesterId, this.targetId, this.cls.id)) {
        this.onMove();
        new Notice(`"${this.cls.code}" moved to ${target ? target.name : 'the selected semester'}.`);
      }
      this.close();
    });
  }

  onClose() { this.contentEl.empty(); }
}

class DeleteClassModal extends Modal {
  constructor(app, plugin, semesterId, cls, onDelete) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.cls = cls;
    this.onDelete = onDelete;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Delete class' });
    const { toDelete, toUntag } = this.plugin._classResourcePlan(this.semesterId, this.cls.id);
    const n = (k, word) => `${k} ${word}${k === 1 ? '' : 's'}`;
    let library = '';
    if (toDelete.length) library += ` ${n(toDelete.length, 'Library resource')} used only by this class will be deleted.`;
    if (toUntag.length) library += ` ${n(toUntag.length, 'Library resource')} shared with other classes will be kept.`;
    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: `Delete "${this.cls.code} — ${this.cls.name}"? All lectures, assignments, and exams for this class will be removed.${library} This cannot be undone.`,
    });

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    const deleteBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--danger', text: 'Delete class' });
    deleteBtn.addEventListener('click', () => {
      this.plugin.deleteClass(this.semesterId, this.cls.id);
      this.onDelete();
      this.close();
    });
  }

  onClose() { this.contentEl.empty(); }
}

// ─── Shared modal footer helper ───────────────────────────────────────────────
// Attached to modal prototypes that share this pattern

function _makeDraggable(modal) {
  const el = modal.modalEl;
  el.style.position = 'fixed';
  let isDragging = false, dragOffX = 0, dragOffY = 0;

  const onMouseMove = e => {
    if (!isDragging) return;
    el.style.left      = (e.clientX - dragOffX) + 'px';
    el.style.top       = (e.clientY - dragOffY) + 'px';
    el.style.transform = 'none';
    el.style.margin    = '0';
  };
  const onMouseUp = () => {
    isDragging = false;
    document.removeEventListener('mousemove', onMouseMove);
    document.removeEventListener('mouseup',   onMouseUp);
  };

  const dragBar = modal.contentEl.createDiv('hc-drag-bar');
  dragBar.createSpan({ cls: 'hc-drag-bar-dots' });
  dragBar.createSpan({ cls: 'hc-drag-bar-label', text: 'drag to move' });

  dragBar.addEventListener('mousedown', e => {
    if (e.button !== 0) return;
    if (!el.style.left) {
      const rect = el.getBoundingClientRect();
      el.style.left      = rect.left + 'px';
      el.style.top       = rect.top  + 'px';
      el.style.transform = 'none';
      el.style.margin    = '0';
    }
    isDragging = true;
    dragOffX = e.clientX - el.getBoundingClientRect().left;
    dragOffY = e.clientY - el.getBoundingClientRect().top;
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup',   onMouseUp);
    e.preventDefault();
  });
}

function _renderFooter(contentEl, saveLabel, onSave) {
  const footer = contentEl.createDiv('hc-modal-footer');
  const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
  cancelBtn.addEventListener('click', () => this.close());
  const saveBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--primary', text: saveLabel });
  saveBtn.addEventListener('click', onSave);
}

// #44 — shared by Add/EditClassModal. Reads/writes this.formData.icon; opens
// the Lucide/symbol picker and previews the current choice.
function _renderClassIconField(contentEl) {
  const setting = new Setting(contentEl)
    .setName('Icon')
    .setDesc('A Lucide icon or a typed symbol — shown next to this class everywhere. Optional.');
  const preview = setting.controlEl.createSpan({ cls: 'hc-class-icon-field-preview' });
  const btn = setting.controlEl.createEl('button', { cls: 'hc-btn hc-btn--sm' });
  const refresh = () => {
    preview.empty();
    const v = this.formData.icon;
    if (classIconRenderKind(v) === 'lucide') setIcon(preview, v);
    else if (v) preview.setText(v);
    btn.setText(v ? 'Change' : 'Choose icon');
  };
  btn.addEventListener('click', () => {
    new ClassIconSuggestModal(
      this.app,
      (val) => { this.formData.icon = val; refresh(); },
      () => { this.formData.icon = ''; refresh(); },
    ).open();
  });
  refresh();
}

class AddLectureModal extends Modal {
  constructor(app, plugin, semesterId, classId, onSave) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.classId = classId;
    this.onSave = onSave;
    this.formData = {
      title: '', date: '',
      meetingStartTime: '', meetingEndTime: '', location: '', professorName: '',
    };
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Add lecture' });

    new Setting(contentEl).setName('Title').addText(text => {
      text.setPlaceholder('Introduction & Canon Formation').onChange(v => this.formData.title = v);
      text.inputEl.focus();
      text.inputEl.addEventListener('keydown', e => { if (e.key === 'Enter') this._save(); });
    });

    const cls = this.plugin.findClass(this.semesterId, this.classId);
    const existingSorted = cls ? getLecturesSorted(cls) : [];
    const totalExisting = existingSorted.length;

    const warning = contentEl.createDiv('hc-lecture-reorder-warning');
    warning.style.display = 'none';

    new Setting(contentEl).setName('Date').addText(text => {
      text.inputEl.type = 'date';
      const checkPosition = (v) => {
        this.formData.date = v;
        if (!cls || !v || totalExisting === 0) { warning.style.display = 'none'; return; }
        // Simulate where this new lecture would land
        const simulated = [...existingSorted, { date: v, _new: true }].sort((a, b) => {
          if (!a.date && !b.date) return 0;
          if (!a.date) return 1;
          if (!b.date) return -1;
          return a.date.localeCompare(b.date);
        });
        const insertedPos = simulated.findIndex(l => l._new) + 1;
        if (insertedPos !== totalExisting + 1) {
          warning.setText(`⚠ This date inserts the lecture at position ${insertedPos} of ${totalExisting + 1}. Existing lecture numbers will update on save.`);
          warning.style.display = 'block';
        } else {
          warning.style.display = 'none';
        }
      };
      text.inputEl.addEventListener('input', e => checkPosition(e.target.value));
      text.inputEl.addEventListener('change', e => checkPosition(e.target.value));
    });

    // #41 — all four fields below are overrides: left untouched, the
    // lecture inherits the class's own value (see getLectureMeeting/
    // getLectureLocation/getLectureProfessor). The time pickers display
    // the class's time as their starting point precisely so leaving them
    // alone reads as "inherit", not "no time" — see renderTimePicker's own
    // doc comment (only fires onChange on genuine interaction).
    const timeError = contentEl.createDiv('hc-lecture-reorder-warning');
    timeError.style.display = 'none';
    renderTimePicker(contentEl, 'Start time (optional)', cls?.meetingStartTime || '', v => this.formData.meetingStartTime = v);
    renderTimePicker(contentEl, 'End time (optional)', cls?.meetingEndTime || '', v => this.formData.meetingEndTime = v);
    if (cls?.meetingStartTime && cls?.meetingEndTime) {
      contentEl.createDiv({
        cls: 'hc-modal-hint',
        text: `Leave as-is to use the class's usual time (${formatTimeRange(cls.meetingStartTime, cls.meetingEndTime)}).`,
      });
    }

    new Setting(contentEl).setName('Location (optional)').addText(text => {
      text.setPlaceholder(cls?.location || 'Room 214 or Zoom').onChange(v => this.formData.location = v);
    });

    new Setting(contentEl).setName('Instructor (optional)').addText(text => {
      text.setPlaceholder(cls?.professorName || 'Dr. Sarah Cohen').onChange(v => this.formData.professorName = v);
    });

    this._renderFooter(contentEl, 'Add lecture', () => this._save(timeError));
  }

  _save(timeError) {
    if (!this.formData.title.trim()) { new Notice('Lecture title is required.'); return; }
    const err = validateLectureTime(this.formData.meetingStartTime, this.formData.meetingEndTime);
    if (err) { timeError.setText(`⚠ ${err}`); timeError.style.display = 'block'; return; }
    this.plugin.addLecture(this.semesterId, this.classId, this.formData);
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

class EditLectureModal extends Modal {
  constructor(app, plugin, semesterId, classId, lec, onSave) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.classId = classId;
    this.lec = lec;
    this.onSave = onSave;
    this.formData = {
      title: lec.title || '', date: lec.date || '',
      meetingStartTime: lec.meetingStartTime || '', meetingEndTime: lec.meetingEndTime || '',
      location: lec.location || '', professorName: lec.professorName || '',
    };
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Edit lecture' });

    new Setting(contentEl).setName('Title').addText(text => {
      text.setValue(this.formData.title).onChange(v => this.formData.title = v);
      text.inputEl.focus();
      text.inputEl.addEventListener('keydown', e => { if (e.key === 'Enter') this._save(); });
    });

    const cls = this.plugin.findClass(this.semesterId, this.classId);
    const sorted = cls ? getLecturesSorted(cls) : [];
    const currentPos = sorted.findIndex(l => l.id === this.lec.id) + 1;

    // Warning shown when new date would shift the lecture's position
    const warning = contentEl.createDiv('hc-lecture-reorder-warning');
    warning.style.display = 'none';

    new Setting(contentEl).setName('Date').addText(text => {
      text.inputEl.type = 'date';
      text.inputEl.value = this.formData.date;
      const checkReorder = (v) => {
        this.formData.date = v;
        if (!cls || !v) { warning.style.display = 'none'; return; }
        const simulated = [...(cls.lectures || [])].map(l =>
          l.id === this.lec.id ? { ...l, date: v } : l
        ).sort((a, b) => {
          if (!a.date && !b.date) return 0;
          if (!a.date) return 1;
          if (!b.date) return -1;
          return a.date.localeCompare(b.date);
        });
        const newPos = simulated.findIndex(l => l.id === this.lec.id) + 1;
        if (newPos !== currentPos) {
          warning.setText(`⚠ This date moves the lecture from position ${currentPos} to ${newPos}. All lecture numbers will update on save.`);
          warning.style.display = 'block';
        } else {
          warning.style.display = 'none';
        }
      };
      text.inputEl.addEventListener('input', e => checkReorder(e.target.value));
      text.inputEl.addEventListener('change', e => checkReorder(e.target.value));
    });

    // #41 — same override-with-inherited-default pattern as AddLectureModal;
    // see its own comment. Here the picker's starting point is the
    // lecture's OWN value if it already has one, else the class's.
    const timeError = contentEl.createDiv('hc-lecture-reorder-warning');
    timeError.style.display = 'none';
    renderTimePicker(contentEl, 'Start time (optional)', this.formData.meetingStartTime || cls?.meetingStartTime || '', v => this.formData.meetingStartTime = v);
    renderTimePicker(contentEl, 'End time (optional)', this.formData.meetingEndTime || cls?.meetingEndTime || '', v => this.formData.meetingEndTime = v);
    if (cls?.meetingStartTime && cls?.meetingEndTime) {
      contentEl.createDiv({
        cls: 'hc-modal-hint',
        text: `Leave as-is to use the class's usual time (${formatTimeRange(cls.meetingStartTime, cls.meetingEndTime)}).`,
      });
    }

    new Setting(contentEl).setName('Location (optional)').addText(text => {
      text.setPlaceholder(cls?.location || 'Room 214 or Zoom').setValue(this.formData.location).onChange(v => this.formData.location = v);
    });

    new Setting(contentEl).setName('Instructor (optional)').addText(text => {
      text.setPlaceholder(cls?.professorName || 'Dr. Sarah Cohen').setValue(this.formData.professorName).onChange(v => this.formData.professorName = v);
    });

    this._renderFooter(contentEl, 'Save changes', () => this._save(timeError));
  }

  _save(timeError) {
    if (!this.formData.title.trim()) { new Notice('Lecture title is required.'); return; }
    const err = validateLectureTime(this.formData.meetingStartTime, this.formData.meetingEndTime);
    if (err) { timeError.setText(`⚠ ${err}`); timeError.style.display = 'block'; return; }
    this.plugin.updateLecture(this.semesterId, this.classId, this.lec.id, {
      title: this.formData.title.trim(),
      date: this.formData.date,
      meetingStartTime: this.formData.meetingStartTime,
      meetingEndTime: this.formData.meetingEndTime,
      location: this.formData.location.trim(),
      professorName: this.formData.professorName.trim(),
    });
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

// Last-resort fallback in openVaultNote() when reconcileFile() didn't work
// (or isn't available) and the note still isn't indexed. app:reload restarts
// the whole app — safe for saved notes, but any unsaved edit elsewhere in
// the vault is lost, so this asks first instead of firing automatically.
class ConfirmReloadModal extends Modal {
  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Reload Obsidian?' });
    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: 'This note exists but Obsidian hasn\'t indexed it yet. Reloading will fix that, but any unsaved changes elsewhere in the vault will be lost. Reload now?',
    });

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    const reloadBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--danger', text: 'Reload' });
    reloadBtn.addEventListener('click', () => {
      this.close();
      this.app.commands.executeCommandById('app:reload');
    });
  }

  onClose() { this.contentEl.empty(); }
}

// ─── #130 restore modals ──────────────────────────────────────────────────────

class BackupPickSuggestModal extends FuzzySuggestModal {
  constructor(app, files, onChoose) {
    super(app);
    this.files = files;
    this.onChoose = onChoose;
    this.setPlaceholder('Pick a Hold Course backup to restore\u2026');
  }
  getItems() { return this.files; }
  getItemText(file) { return file.path; }
  onChooseItem(file) { this.onChoose(file); }
}

// The preview: what the backup holds next to what's there now, and what Replace does.
class RestoreBackupModal extends Modal {
  constructor(app, plugin, file, backup) {
    super(app);
    this.plugin = plugin;
    this.file = file;
    this.backup = backup;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Restore backup' });
    const d = this.backup.exported ? new Date(this.backup.exported) : null;
    const when = d && !isNaN(d) ? d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '';
    contentEl.createEl('p', { cls: 'hc-modal-body', text: this.file.path + (when ? ': made on ' + when + '.' : '') });

    const now = backupCounts(this.plugin.data);
    const then = backupCounts(this.backup.data);
    const table = contentEl.createDiv('hc-restore-counts');
    table.createDiv({ cls: 'hc-restore-head', text: '' });
    table.createDiv({ cls: 'hc-restore-head', text: 'Now' });
    table.createDiv({ cls: 'hc-restore-head', text: 'In the backup' });
    for (const [key, label] of BACKUP_COUNT_ROWS) {
      const cls = now[key] !== then[key] ? 'hc-restore-cell hc-restore-diff' : 'hc-restore-cell';
      table.createDiv({ cls: 'hc-restore-label', text: label });
      table.createDiv({ cls, text: String(now[key]) });
      table.createDiv({ cls, text: String(then[key]) });
    }

    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: 'Restoring replaces all your courses and notes data with this backup. Display settings on this device (grayscale, view size, time format) stay as they are. Your current data is saved first as a new backup at the top of the vault, so you can go back to it.',
    });

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    const okBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--danger', text: 'Replace with backup' });
    okBtn.addEventListener('click', async () => {
      okBtn.disabled = true;
      cancelBtn.disabled = true;
      await this.plugin.restoreBackup(this.backup);
      this.close();
    });
  }

  onClose() { this.contentEl.empty(); }
}

class DeleteLectureModal extends Modal {
  constructor(app, plugin, semesterId, classId, lec, onDelete) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.classId = classId;
    this.lec = lec;
    this.onDelete = onDelete;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Delete lecture' });
    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: `Delete "${this.lec.title}"? All assignments attached to this lecture will also be removed. This cannot be undone.`,
    });

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    const deleteBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--danger', text: 'Delete lecture' });
    deleteBtn.addEventListener('click', () => {
      this.plugin.deleteLecture(this.semesterId, this.classId, this.lec.id);
      this.onDelete();
      this.close();
    });
  }

  onClose() { this.contentEl.empty(); }
}

class BulkAddLecturesModal extends Modal {
  constructor(app, plugin, semesterId, classId, onSave) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.classId = classId;
    this.onSave = onSave;
    this.text = '';
    this.startDate = '';
    const cls = plugin.findClass(semesterId, classId);
    this.meetingDays = [...((cls && cls.meetingDays) || [])];
    this.parsed = { rows: [], counts: { lectures: 0, dated: 0, undated: 0, skipped: 0 }, patternActive: false };
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    contentEl.addClass('hc-bulk-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Bulk add lectures' });

    contentEl.createDiv({
      cls: 'hc-bulk-hint',
      text: 'One lecture per line. A date at the end of a line (2026-08-24, Aug 24, or 8/24) is optional.',
    });

    this.textarea = contentEl.createEl('textarea', { cls: 'hc-bulk-textarea' });
    this.textarea.setAttribute('placeholder', 'Introduction & Canon Formation\nThe Pentateuch\nWisdom, Poetry, and Psalms');
    this.textarea.setAttribute('rows', '8');
    this.textarea.addEventListener('input', () => { this.text = this.textarea.value; this._refresh(); });

    new Setting(contentEl)
      .setName('Assign dates automatically')
      .setDesc('Pick the first day of class. Dates follow the meeting days below. A blank line between lectures skips one meeting (for breaks).')
      .addText(text => {
        text.inputEl.type = 'date';
        const onDate = (v) => { this.startDate = v; this._refresh(); };
        text.inputEl.addEventListener('input',  e => onDate(e.target.value));
        text.inputEl.addEventListener('change', e => onDate(e.target.value));
      });

    const daysSetting = new Setting(contentEl).setName('Meeting days');
    const picker = daysSetting.controlEl.createDiv('hc-days-picker');
    for (const day of DAYS) {
      const chip = picker.createEl('button', { cls: 'hc-day-toggle', text: day, type: 'button' });
      if (this.meetingDays.includes(day)) chip.addClass('hc-day-toggle--active');
      chip.addEventListener('click', () => {
        const idx = this.meetingDays.indexOf(day);
        if (idx === -1) { this.meetingDays.push(day); chip.addClass('hc-day-toggle--active'); }
        else { this.meetingDays.splice(idx, 1); chip.removeClass('hc-day-toggle--active'); }
        this._refresh();
      });
    }

    this.summaryEl = contentEl.createDiv('hc-bulk-summary');
    contentEl.createDiv({
      cls: 'hc-bulk-warning',
      text: 'Check every row before adding — a pasted line break can split one lecture into two, and this can\'t be undone in bulk. Short titles below are highlighted for a second look.',
    });
    this.previewEl = contentEl.createDiv('hc-bulk-preview');
    this.existingNote = contentEl.createDiv('hc-bulk-existing-note');

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    this.saveBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--primary', text: 'Add lectures' });
    this.saveBtn.addEventListener('click', () => this._save());

    this._refresh();
    this.textarea.focus();
  }

  _refresh() {
    this.parsed = parseBulkLectures(this.text, { startDate: this.startDate, meetingDays: this.meetingDays });
    const { rows, counts, patternActive } = this.parsed;

    this.summaryEl.empty();
    this.previewEl.empty();
    this.existingNote.empty();

    if (counts.lectures === 0) {
      this.summaryEl.setText(this.text.trim() ? 'No lectures found.' : 'Paste lectures above to preview.');
      this.saveBtn.setText('Add lectures');
      this.saveBtn.disabled = true;
      return;
    }

    const parts = [`${counts.lectures} lecture${counts.lectures === 1 ? '' : 's'}`];
    const detail = [];
    if (counts.dated) detail.push(`${counts.dated} dated`);
    if (counts.undated) detail.push(`${counts.undated} undated`);
    if (counts.skipped) detail.push(`${counts.skipped} skipped meeting${counts.skipped === 1 ? '' : 's'}`);
    if (detail.length) parts.push(detail.join(', '));
    this.summaryEl.setText(parts.join(' — '));

    for (const row of rows) {
      const el = this.previewEl.createDiv('hc-bulk-row');
      if (row.kind === 'skip') {
        el.addClass('hc-bulk-row--skip');
        el.createSpan({ cls: 'hc-bulk-row-title', text: '— skipped —' });
        el.createSpan({ cls: 'hc-bulk-row-date', text: formatDateWithDay(row.date) });
        continue;
      }
      if (row.shortTitle) el.addClass('hc-bulk-row--short');
      const titleEl = el.createSpan({ cls: 'hc-bulk-row-title', text: row.title });
      if (row.shortTitle) titleEl.setAttribute('title', 'Short title — check this isn\'t a split line from a longer title.');
      const dateEl = el.createSpan({ cls: 'hc-bulk-row-date', text: row.date ? formatDateWithDay(row.date) : 'No date' });
      if (!row.date) dateEl.addClass('hc-bulk-row-date--none');
    }

    const cls = this.plugin.findClass(this.semesterId, this.classId);
    const existing = (cls && cls.lectures || []).length;
    if (existing > 0) {
      this.existingNote.setText(`This class already has ${existing} lecture${existing === 1 ? '' : 's'}. New lectures sort by date among them; undated lectures keep this order at the end.`);
    }

    this.saveBtn.setText(`Add ${counts.lectures} lecture${counts.lectures === 1 ? '' : 's'}`);
    this.saveBtn.disabled = false;
  }

  _save() {
    const { rows, counts } = this.parsed;
    if (counts.lectures === 0) { new Notice('Nothing to add.'); return; }
    for (const row of rows) {
      if (row.kind !== 'lecture') continue;
      this.plugin.addLecture(this.semesterId, this.classId, { title: row.title, date: row.date });
    }
    new Notice(`Added ${counts.lectures} lecture${counts.lectures === 1 ? '' : 's'}.`);
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

class BulkAddAssignmentsModal extends Modal {
  constructor(app, plugin, semesterId, classId, lectureId, onSave) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.classId = classId;
    this.lectureId = lectureId;
    this.onSave = onSave;
    this.text = '';
    this.type = 'Reading';
    this.dueDate = '';
    this.parsed = { rows: [], counts: { assignments: 0 } };
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    contentEl.addClass('hc-bulk-modal');

    const cls = this.plugin.findClass(this.semesterId, this.classId);
    const lec = cls && (cls.lectures || []).find(l => l.id === this.lectureId);
    this.dueDate = (lec && lec.date) || '';

    const lecNumber = this._lectureNumber(cls);
    contentEl.createEl('h2', {
      cls: 'hc-modal-title',
      text: lecNumber ? `Bulk add assignments — Lecture ${lecNumber}` : 'Bulk add assignments',
    });

    contentEl.createDiv({
      cls: 'hc-bulk-hint',
      text: this.dueDate
        ? `One assignment per line. All are due ${formatDateWithDay(this.dueDate)} — this lecture's date.`
        : 'One assignment per line. This lecture has no date, so due dates are left blank.',
    });

    this.textarea = contentEl.createEl('textarea', { cls: 'hc-bulk-textarea' });
    this.textarea.setAttribute('placeholder', 'Introduction to Joshua (JSB pp. 462-464)\nJoshua 1-13, 20, 23-24\nIntroduction to Judges (JSB pp. 508-510)');
    this.textarea.setAttribute('rows', '8');
    this.textarea.addEventListener('input', () => { this.text = this.textarea.value; this._refresh(); });

    new Setting(contentEl).setName('Type').addDropdown(drop => {
      for (const t of ASSIGNMENT_TYPES) drop.addOption(t, t);
      drop.setValue(this.type);
      drop.onChange(v => { this.type = v; this._refresh(); });
    });

    this.summaryEl = contentEl.createDiv('hc-bulk-summary');
    contentEl.createDiv({
      cls: 'hc-bulk-warning',
      text: 'Check every row before adding — a pasted line break splits one assignment into two, and this can\'t be undone in bulk.',
    });
    this.previewEl = contentEl.createDiv('hc-bulk-preview');

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    this.saveBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--primary', text: 'Add assignments' });
    this.saveBtn.addEventListener('click', () => this._save());

    this._refresh();
    this.textarea.focus();
  }

  _lectureNumber(cls) {
    if (!cls) return null;
    const idx = getLecturesSorted(cls).findIndex(l => l.id === this.lectureId);
    return idx === -1 ? null : idx + 1;
  }

  _refresh() {
    this.parsed = parseBulkAssignments(this.text);
    const { rows, counts } = this.parsed;

    this.summaryEl.empty();
    this.previewEl.empty();

    if (counts.assignments === 0) {
      this.summaryEl.setText(this.text.trim() ? 'No assignments found.' : 'Paste assignments above to preview.');
      this.saveBtn.setText('Add assignments');
      this.saveBtn.disabled = true;
      return;
    }

    const plural = counts.assignments === 1 ? '' : 's';
    this.summaryEl.setText(this.dueDate
      ? `${counts.assignments} ${this.type} assignment${plural} — due ${formatDateWithDay(this.dueDate)}`
      : `${counts.assignments} ${this.type} assignment${plural} — no due date`);

    for (const row of rows) {
      const el = this.previewEl.createDiv('hc-bulk-row');
      el.createSpan({ cls: 'hc-bulk-row-title', text: row.title });
      const dateEl = el.createSpan({ cls: 'hc-bulk-row-date', text: this.dueDate ? formatDate(this.dueDate) : 'No date' });
      if (!this.dueDate) dateEl.addClass('hc-bulk-row-date--none');
    }

    this.saveBtn.setText(`Add ${counts.assignments} assignment${plural}`);
    this.saveBtn.disabled = false;
  }

  _save() {
    const { rows, counts } = this.parsed;
    if (counts.assignments === 0) { new Notice('Nothing to add.'); return; }
    for (const row of rows) {
      this.plugin.addAssignment(this.semesterId, this.classId, this.lectureId, {
        title: row.title,
        type: this.type,
        dueDate: this.dueDate,
      });
    }
    new Notice(`Added ${counts.assignments} assignment${counts.assignments === 1 ? '' : 's'}.`);
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

class AddAssignmentModal extends Modal {
  // #9: defaultType lets a call site steer the opening type — the Assignments
  // tab now passes 'Writing', since Reading no longer shows up in that list
  // once saved and would otherwise seem to vanish. Readings tab, lecture-detail
  // and the command palette are left on the original 'Reading' default.
  //
  // lockedType and excludeTypes fix the follow-on bug: a call site tied to one
  // specific tab shouldn't offer a Type choice that doesn't belong there. The
  // Readings tab passes lockedType 'Reading' — no dropdown at all, title reads
  // "Add reading". The Assignments tab passes excludeTypes ['Reading'] — the
  // dropdown stays, just without the option that would misfile the item.
  // Lecture-detail and the command palette pass neither, so they keep the
  // original full-choice picker (they aren't tied to a single tab).
  // (LiveAQuietLife, 2026-09-01)
  constructor(app, plugin, semesterId, cls, onSave, defaultLectureId = null, defaultType = 'Reading', lockedType = null, excludeTypes = []) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.cls = cls;
    this.onSave = onSave;
    this.lockedType = lockedType;
    this.excludeTypes = excludeTypes;
    let initialType = lockedType || defaultType;
    if (!lockedType && excludeTypes.includes(initialType)) {
      initialType = ASSIGNMENT_TYPES.find(t => !excludeTypes.includes(t)) || initialType;
    }
    this.formData = { title: '', type: initialType, dueDate: '', lectureId: defaultLectureId || null };
    // Pre-fill due date if opening from a lecture context
    if (defaultLectureId) {
      const lec = (cls.lectures || []).find(l => l.id === defaultLectureId);
      if (lec?.date) this.formData.dueDate = lec.date;
    }
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    // #9: title tracks lockedType so a Readings-tab add doesn't say
    // "Add assignment". (LiveAQuietLife, 2026-09-01)
    const modalLabel = this.lockedType ? `Add ${this.lockedType.toLowerCase()}` : 'Add assignment';
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: modalLabel });

    new Setting(contentEl).setName('Title').addText(text => {
      text.setPlaceholder('Introduction to the OT, Ch. 1-3').onChange(v => this.formData.title = v);
      text.inputEl.focus();
    });

    if (this.lockedType) {
      // #9: this entry point only ever creates one type — no choice to make,
      // so no dropdown to make it with. (LiveAQuietLife, 2026-09-01)
      this.formData.type = this.lockedType;
    } else {
      new Setting(contentEl).setName('Type').addDropdown(drop => {
        for (const t of ASSIGNMENT_TYPES) {
          if (this.excludeTypes.includes(t)) continue;
          drop.addOption(t, t);
        }
        drop.setValue(this.formData.type);
        drop.onChange(v => { this.formData.type = v; this._updateConditional(contentEl); });
      });
    }

    // Lecture selector before due date so it can autofill
    let dueDateInputEl = null;
    new Setting(contentEl).setName('Lecture').addDropdown(drop => {
      drop.addOption('', 'Class-level (no lecture)');
      const sorted = getLecturesSorted(this.cls);
      sorted.forEach((lec, i) => drop.addOption(lec.id, `Lecture ${i + 1} — ${lec.title}`));
      drop.setValue(this.formData.lectureId || '');
      drop.onChange(v => {
        this.formData.lectureId = v || null;
        if (v && dueDateInputEl) {
          const lec = this.cls.lectures.find(l => l.id === v);
          if (lec?.date) {
            dueDateInputEl.value = lec.date;
            this.formData.dueDate = lec.date;
          }
        }
      });
    });

    new Setting(contentEl).setName('Due date').addText(text => {
      text.inputEl.type = 'date';
      text.inputEl.value = this.formData.dueDate;
      dueDateInputEl = text.inputEl;
      text.onChange(v => this.formData.dueDate = v);
    });

    // Conditional fields container
    contentEl.createDiv('hc-assign-conditional');
    this._updateConditional(contentEl);

    this._renderFooter(contentEl, modalLabel, () => this._save());
  }

  _updateConditional(contentEl) {
    const container = contentEl.querySelector('.hc-assign-conditional');
    if (!container) return;
    container.empty();
    if (this.formData.type === 'Reading') {
      const sem = this.plugin.data.semesters.find(s => s.id === this.semesterId);
      const classResources = sem ? (sem.resources || []).filter(r => (r.classIds || []).includes(this.cls.id)) : [];

      const setting = new Setting(container).setName('Linked book');
      setting.controlEl.addClass('hc-linked-book-control');
      setting.infoEl.addClass('hc-linked-book-info');
      const wrap = setting.controlEl.createDiv('hc-resource-picker-wrap');

      const label = wrap.createSpan({ cls: 'hc-resource-picker-label' });
      const clearBtn = wrap.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Clear', type: 'button' });

      const updatePicker = () => {
        const res = classResources.find(r => r.id === this.formData.linkedBook);
        label.setText(res ? res.title : 'None selected');
        label.style.color = res ? 'var(--text-normal)' : 'var(--text-faint)';
        clearBtn.style.display = this.formData.linkedBook ? '' : 'none';
      };
      updatePicker();

      const selectBtn = wrap.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Select', type: 'button' });
      selectBtn.addEventListener('click', () => {
        new ResourcePickSuggestModal(this.app, classResources, (resource) => {
          this.formData.linkedBook = resource.id;
          updatePicker();
        }, (titleHint) => {
          new QuickAddResourceModal(this.app, this.plugin, this.semesterId, this.cls.id, titleHint, (resource) => {
            classResources.push(resource);
            this.formData.linkedBook = resource.id;
            updatePicker();
          }).open();
        }).open();
      });

      clearBtn.addEventListener('click', () => {
        this.formData.linkedBook = '';
        updatePicker();
      });

    }
  }

  _save() {
    if (!this.formData.title.trim()) { new Notice('Assignment title is required.'); return; }
    const assign = this.plugin.addAssignment(this.semesterId, this.cls.id, this.formData.lectureId, this.formData);
    if (assign && this.formData.linkedBook) assign.linkedBook = this.formData.linkedBook;
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

class EditAssignmentModal extends Modal {
  constructor(app, plugin, semesterId, cls, assignment, onSave) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.cls = cls;
    this.assignment = assignment;
    this.onSave = onSave;
    this.formData = {
      title: assignment.title || '',
      type: assignment.type || 'Other',
      dueDate: assignment.dueDate || '',
      linkedBook: assignment.linkedBook || '',
      linkedNote: assignment.linkedNote || '',
    };
  }

  // #9: title tracks the item's Type — a Reading opens as "Edit reading",
  // not "Edit assignment" — and updates live if the Type dropdown changes,
  // same split as everywhere else since #9. (LiveAQuietLife, 2026-09-01)
  _modalLabel() {
    return this.formData.type === 'Reading' ? 'Edit reading' : 'Edit assignment';
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    const titleEl = contentEl.createEl('h2', { cls: 'hc-modal-title', text: this._modalLabel() });

    new Setting(contentEl).setName('Title').addText(text => {
      text.setValue(this.formData.title).onChange(v => this.formData.title = v);
      text.inputEl.focus();
    });

    new Setting(contentEl).setName('Type').addDropdown(drop => {
      for (const t of ASSIGNMENT_TYPES) drop.addOption(t, t);
      drop.setValue(this.formData.type);
      drop.onChange(v => {
        this.formData.type = v;
        titleEl.setText(this._modalLabel());
        this._updateConditional(contentEl);
      });
    });

    new Setting(contentEl).setName('Due date').addText(text => {
      text.inputEl.type = 'date';
      text.inputEl.value = this.formData.dueDate;
      text.onChange(v => this.formData.dueDate = v);
    });

    contentEl.createDiv('hc-assign-conditional');
    this._updateConditional(contentEl);

    this._renderFooter(contentEl, 'Save changes', () => this._save());
  }

  _updateConditional(contentEl) {
    const container = contentEl.querySelector('.hc-assign-conditional');
    if (!container) return;
    container.empty();
    if (this.formData.type === 'Reading') {
      const sem = this.plugin.data.semesters.find(s => s.id === this.semesterId);
      const classResources = sem ? (sem.resources || []).filter(r => (r.classIds || []).includes(this.cls.id)) : [];

      const setting = new Setting(container).setName('Linked book');
      setting.controlEl.addClass('hc-linked-book-control');
      setting.infoEl.addClass('hc-linked-book-info');
      const wrap = setting.controlEl.createDiv('hc-resource-picker-wrap');

      const label = wrap.createSpan({ cls: 'hc-resource-picker-label' });
      const clearBtn = wrap.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Clear', type: 'button' });

      const updatePicker = () => {
        const res = classResources.find(r => r.id === this.formData.linkedBook);
        label.setText(res ? res.title : 'None selected');
        label.style.color = res ? 'var(--text-normal)' : 'var(--text-faint)';
        clearBtn.style.display = this.formData.linkedBook ? '' : 'none';
      };
      updatePicker();

      const selectBtn = wrap.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Select', type: 'button' });
      selectBtn.addEventListener('click', () => {
        new ResourcePickSuggestModal(this.app, classResources, (resource) => {
          this.formData.linkedBook = resource.id;
          updatePicker();
        }, (titleHint) => {
          new QuickAddResourceModal(this.app, this.plugin, this.semesterId, this.cls.id, titleHint, (resource) => {
            classResources.push(resource);
            this.formData.linkedBook = resource.id;
            updatePicker();
          }).open();
        }).open();
      });

      clearBtn.addEventListener('click', () => {
        this.formData.linkedBook = '';
        updatePicker();
      });

    }
  }

  _save() {
    if (!this.formData.title.trim()) { new Notice('Assignment title is required.'); return; }
    this.plugin.updateAssignment(this.semesterId, this.cls.id, this.assignment.id, {
      title: this.formData.title.trim(),
      type: this.formData.type,
      dueDate: this.formData.dueDate,
      linkedBook: this.formData.type === 'Reading' ? this.formData.linkedBook : '',
      linkedNote: this.formData.linkedNote,
    });
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

class DeleteAssignmentModal extends Modal {
  constructor(app, plugin, semesterId, classId, assignment, onDelete) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.classId = classId;
    this.assignment = assignment;
    this.onDelete = onDelete;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Delete assignment' });
    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: `Delete "${this.assignment.title}"? This cannot be undone.`,
    });

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    const deleteBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--danger', text: 'Delete assignment' });
    deleteBtn.addEventListener('click', () => {
      this.plugin.deleteAssignment(this.semesterId, this.classId, this.assignment.id);
      this.onDelete();
      this.close();
    });
  }

  onClose() { this.contentEl.empty(); }
}

class MoveAssignmentModal extends Modal {
  constructor(app, plugin, semesterId, cls, assignment, currentLectureId, onSave) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.cls = cls;
    this.assignment = assignment;
    this.onSave = onSave;
    this.formData = { lectureId: currentLectureId, dueDate: assignment.dueDate || '' };
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Move to lecture' });

    let dueDateInputEl = null;

    new Setting(contentEl).setName('Lecture').addDropdown(drop => {
      drop.addOption('', 'Class-level (no lecture)');
      const sorted = getLecturesSorted(this.cls);
      sorted.forEach((lec, i) => drop.addOption(lec.id, `Lecture ${i + 1} — ${lec.title}`));
      drop.setValue(this.formData.lectureId || '');
      drop.onChange(v => {
        this.formData.lectureId = v || null;
        if (dueDateInputEl) {
          if (v) {
            const lec = this.cls.lectures.find(l => l.id === v);
            if (lec?.date) {
              dueDateInputEl.value = lec.date;
              this.formData.dueDate = lec.date;
            }
          }
        }
      });
    });

    new Setting(contentEl).setName('Due date').addText(text => {
      text.inputEl.type = 'date';
      text.inputEl.value = this.formData.dueDate;
      dueDateInputEl = text.inputEl;
      text.onChange(v => this.formData.dueDate = v);
    });

    this._renderFooter(contentEl, 'Move', () => this._save());
  }

  _save() {
    this.assignment.dueDate = this.formData.dueDate;
    this.plugin.moveAssignment(this.semesterId, this.cls.id, this.assignment.id, this.formData.lectureId);
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

// ─── Exam modals ──────────────────────────────────────────────────────────────

class AddExamModal extends Modal {
  constructor(app, plugin, semesterId, cls, onSave) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.cls = cls;
    this.onSave = onSave;
    this.formData = { title: '', dueDate: '' };
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Add exam' });

    new Setting(contentEl).setName('Title').addText(text => {
      text.setPlaceholder('e.g. Midterm Exam').onChange(v => this.formData.title = v);
      text.inputEl.focus();
    });

    new Setting(contentEl).setName('Due date').addText(text => {
      text.inputEl.type = 'date';
      text.inputEl.value = this.formData.dueDate;
      text.onChange(v => this.formData.dueDate = v);
    });

    this._renderFooter(contentEl, 'Add exam', () => this._save());
  }

  _save() {
    if (!this.formData.title.trim()) { new Notice('Exam title is required.'); return; }
    this.plugin.addExam(this.semesterId, this.cls.id, this.formData);
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

class EditExamModal extends Modal {
  constructor(app, plugin, semesterId, classId, exam, onSave) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.classId = classId;
    this.exam = exam;
    this.onSave = onSave;
    this.formData = {
      title: exam.title || '',
      dueDate: exam.dueDate || '',
    };
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Edit exam' });

    new Setting(contentEl).setName('Title').addText(text => {
      text.setValue(this.formData.title).onChange(v => this.formData.title = v);
      text.inputEl.focus();
    });

    new Setting(contentEl).setName('Due date').addText(text => {
      text.inputEl.type = 'date';
      text.inputEl.value = this.formData.dueDate;
      text.onChange(v => this.formData.dueDate = v);
    });

    this._renderFooter(contentEl, 'Save changes', () => this._save());
  }

  _save() {
    if (!this.formData.title.trim()) { new Notice('Exam title is required.'); return; }
    this.plugin.updateExam(this.semesterId, this.classId, this.exam.id, {
      title: this.formData.title.trim(),
      dueDate: this.formData.dueDate,
    });
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

class DeleteExamModal extends Modal {
  constructor(app, plugin, semesterId, classId, exam, onDelete) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.classId = classId;
    this.exam = exam;
    this.onDelete = onDelete;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Delete exam' });
    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: `Delete "${this.exam.title}"? This cannot be undone.`,
    });

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    const deleteBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--danger', text: 'Delete exam' });
    deleteBtn.addEventListener('click', () => {
      this.plugin.deleteExam(this.semesterId, this.classId, this.exam.id);
      this.onDelete();
      this.close();
    });
  }

  onClose() { this.contentEl.empty(); }
}

// ─── Class icon picker (#44) ─────────────────────────────────────────────────

class ClassIconSuggestModal extends FuzzySuggestModal {
  constructor(app, onChoose, onRemove) {
    super(app);
    this.onChoose = onChoose;
    this.onRemove = onRemove;
    this.setPlaceholder('Search Lucide icons, or type a symbol and use the button below…');
  }

  onOpen() {
    super.onOpen();
    const footer = this.modalEl.createDiv('hc-suggest-footer');
    const symBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Use typed symbol' });
    symBtn.addEventListener('click', () => {
      const v = (this.inputEl?.value || '').trim();
      if (!v) { new Notice('Type a symbol in the search box first.'); return; }
      this.close();
      this.onChoose(v);
    });
    const rmBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--sm', text: 'Remove icon' });
    rmBtn.addEventListener('click', () => { this.close(); this.onRemove(); });
  }

  getItems() { return getIconIds(); }
  getItemText(id) { return id; }

  renderSuggestion(match, el) {
    el.addClass('hc-icon-suggestion');
    const preview = el.createSpan({ cls: 'hc-icon-suggestion-preview' });
    setIcon(preview, match.item);
    el.createSpan({ text: match.item });
  }

  onChooseItem(id) { this.onChoose(id); }
}

// ─── Vault file suggester ─────────────────────────────────────────────────────

class VaultLinkSuggestModal extends FuzzySuggestModal {
  constructor(app, onChoose) {
    super(app);
    this.onChoose = onChoose;
    this.setPlaceholder('Type to search vault files…');
  }

  getItems() {
    return this.app.vault.getFiles();
  }

  getItemText(file) {
    return file.path;
  }

  onChooseItem(file, evt) {
    this.onChoose(file.path);
  }
}

// ─── Resource picker suggester ───────────────────────────────────────────────

class ResourcePickSuggestModal extends FuzzySuggestModal {
  constructor(app, resources, onChoose, onQuickAdd) {
    super(app);
    this.resources = resources;
    this.onChoose = onChoose;
    this.onQuickAdd = onQuickAdd;
    this.setPlaceholder('Type to search library resources…');
  }

  onOpen() {
    super.onOpen();
    const footer = this.modalEl.createDiv('hc-suggest-footer');
    const addBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--sm', text: '+ Quick add to Library' });
    addBtn.addEventListener('click', () => {
      const titleHint = this.inputEl?.value?.trim() || '';
      this.close();
      this.onQuickAdd(titleHint);
    });
  }

  getItems() { return this.resources; }

  getItemText(resource) {
    return resource.author ? `${resource.title} — ${resource.author}` : resource.title;
  }

  onChooseItem(resource) { this.onChoose(resource); }
}

// ─── Quick-add resource modal ─────────────────────────────────────────────────

class QuickAddResourceModal extends Modal {
  constructor(app, plugin, semesterId, classId, titleHint, onAdd) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.classId = classId;
    this.title = titleHint;
    this.onAdd = onAdd;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Quick add to Library' });
    contentEl.createDiv({
      cls: 'hc-modal-body',
      text: 'Creates a minimal resource tagged to this class. Add details in Library later.',
    });

    new Setting(contentEl).setName('Title').addText(text => {
      text.setValue(this.title).onChange(v => this.title = v);
      text.inputEl.focus();
      text.inputEl.addEventListener('keydown', e => { if (e.key === 'Enter') this._save(); });
    });

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    const addBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--primary', text: 'Add to Library' });
    addBtn.addEventListener('click', () => this._save());
  }

  _save() {
    if (!this.title.trim()) { new Notice('Title is required.'); return; }
    const resource = this.plugin.addResource(this.semesterId, {
      title: this.title.trim(),
      author: '',
      type: '',
      classIds: [this.classId],
      status: 'unread',
      vaultLink: '',
      url: '',
    });
    this.onAdd(resource);
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

// ─── Resource modals ──────────────────────────────────────────────────────────

class AddResourceModal extends Modal {
  constructor(app, plugin, semesterId, classes, onSave) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.classes = classes;
    this.onSave = onSave;
    this.formData = { title: '', author: '', type: '', classIds: [], status: 'unread', vaultLink: '', url: '' };
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    this.modalEl.addClass('hc-resource-modal-frame');
    contentEl.addClass('hc-modal');
    contentEl.addClass('hc-resource-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Add resource' });

    new Setting(contentEl).setName('Title').addText(text => {
      text.setPlaceholder('The Jewish Study Bible').onChange(v => this.formData.title = v);
      text.inputEl.focus();
    });

    new Setting(contentEl).setName('Author').addText(text => {
      text.setPlaceholder('Author name').onChange(v => this.formData.author = v);
    });

    new Setting(contentEl).setName('Type').addDropdown(drop => {
      drop.addOption('', '— Select type —');
      drop.addOption('Book', 'Book');
      drop.addOption('PDF', 'PDF');
      drop.addOption('Handout', 'Handout');
      drop.addOption('Article', 'Article');
      drop.addOption('Online resource', 'Online resource');
      drop.addOption('Other', 'Other');
      drop.setValue(this.formData.type);
      drop.onChange(v => this.formData.type = v);
    });

    new Setting(contentEl).setName('Status').addDropdown(drop => {
      drop.addOption('unread', 'Unread');
      drop.addOption('in-progress', 'In Progress');
      drop.addOption('done', 'Done');
      drop.setValue(this.formData.status);
      drop.onChange(v => this.formData.status = v);
    });

    if (this.classes.length > 0) {
      const setting = new Setting(contentEl).setName('Classes');
      const picker = setting.controlEl.createDiv('hc-days-picker');
      for (const cls of this.classes) {
        const chip = picker.createEl('button', { cls: 'hc-day-toggle', text: cls.code, type: 'button' });
        chip.addEventListener('click', () => {
          const idx = this.formData.classIds.indexOf(cls.id);
          if (idx === -1) { this.formData.classIds.push(cls.id); chip.addClass('hc-day-toggle--active'); }
          else { this.formData.classIds.splice(idx, 1); chip.removeClass('hc-day-toggle--active'); }
        });
      }
    }

    const addVaultLinkSetting = new Setting(contentEl).setName('Vault link');
    const renderAddVaultLinkField = () => {
      addVaultLinkSetting.controlEl.empty();
      const path = this.formData.vaultLink || '';

      if (path) {
        // #8: read-only once set, matching the other vault-link fields
        // (Resource detail, Lecture Notes, Assignment Linked Note) —
        // typing over a filename-only display would silently save a
        // folder-less path. Browse/Remove are the only way to change it.
        // (LiveAQuietLife/Claude, 2026-08-30)
        addVaultLinkSetting.controlEl.createDiv({ cls: 'hc-assign-link-display', text: path.split('/').pop() });
      } else {
        const input = addVaultLinkSetting.controlEl.createEl('input', { type: 'text' });
        input.placeholder = 'path/to/file.md';
        input.value = path;
        input.addEventListener('input', () => { this.formData.vaultLink = input.value; });
      }

      const browseBtn = addVaultLinkSetting.controlEl.createEl('button', { text: 'Browse' });
      browseBtn.addEventListener('click', () => {
        new VaultLinkSuggestModal(this.app, (selectedPath) => {
          this.formData.vaultLink = selectedPath;
          renderAddVaultLinkField();
        }).open();
      });

      if (path) {
        const removeBtn = addVaultLinkSetting.controlEl.createEl('button', { text: 'Remove' });
        removeBtn.addEventListener('click', () => {
          this.formData.vaultLink = '';
          renderAddVaultLinkField();
        });
      }
    };
    renderAddVaultLinkField();

    new Setting(contentEl).setName('URL').addText(text => {
      text.setPlaceholder('https://…').onChange(v => this.formData.url = v);
      text.inputEl.type = 'url';
    });

    this._renderFooter(contentEl, 'Add resource', () => this._save());
  }

  _save() {
    if (!this.formData.title.trim()) { new Notice('Title is required.'); return; }
    this.plugin.addResource(this.semesterId, this.formData);
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

class EditResourceModal extends Modal {
  constructor(app, plugin, semesterId, classes, resource, onSave) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.classes = classes;
    this.resource = resource;
    this.onSave = onSave;
    this.formData = {
      title: resource.title || '',
      author: resource.author || '',
      type: resource.type || '',
      classIds: [...(resource.classIds || [])],
      status: resource.status || 'unread',
      vaultLink: resource.vaultLink || '',
      url: resource.url || '',
    };
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    this._makeDraggable(this);
    this.modalEl.addClass('hc-resource-modal-frame');
    contentEl.addClass('hc-modal');
    contentEl.addClass('hc-resource-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Edit resource' });

    new Setting(contentEl).setName('Title').addText(text => {
      text.setValue(this.formData.title).onChange(v => this.formData.title = v);
      text.inputEl.focus();
    });

    new Setting(contentEl).setName('Author').addText(text => {
      text.setValue(this.formData.author).onChange(v => this.formData.author = v);
    });

    new Setting(contentEl).setName('Type').addDropdown(drop => {
      drop.addOption('', '— Select type —');
      drop.addOption('Book', 'Book');
      drop.addOption('PDF', 'PDF');
      drop.addOption('Handout', 'Handout');
      drop.addOption('Article', 'Article');
      drop.addOption('Online resource', 'Online resource');
      drop.addOption('Other', 'Other');
      drop.setValue(this.formData.type);
      drop.onChange(v => this.formData.type = v);
    });

    new Setting(contentEl).setName('Status').addDropdown(drop => {
      drop.addOption('unread', 'Unread');
      drop.addOption('in-progress', 'In Progress');
      drop.addOption('done', 'Done');
      drop.setValue(this.formData.status);
      drop.onChange(v => this.formData.status = v);
    });

    if (this.classes.length > 0) {
      const setting = new Setting(contentEl).setName('Classes');
      const picker = setting.controlEl.createDiv('hc-days-picker');
      for (const cls of this.classes) {
        const chip = picker.createEl('button', { cls: 'hc-day-toggle', text: cls.code, type: 'button' });
        if (this.formData.classIds.includes(cls.id)) chip.addClass('hc-day-toggle--active');
        chip.addEventListener('click', () => {
          const idx = this.formData.classIds.indexOf(cls.id);
          if (idx === -1) { this.formData.classIds.push(cls.id); chip.addClass('hc-day-toggle--active'); }
          else { this.formData.classIds.splice(idx, 1); chip.removeClass('hc-day-toggle--active'); }
        });
      }
    }

    const editVaultLinkSetting = new Setting(contentEl).setName('Vault link');
    const renderEditVaultLinkField = () => {
      editVaultLinkSetting.controlEl.empty();
      const path = this.formData.vaultLink || '';

      if (path) {
        // #8: read-only once set, matching the other vault-link fields
        // (Resource detail, Lecture Notes, Assignment Linked Note) —
        // typing over a filename-only display would silently save a
        // folder-less path. Browse/Remove are the only way to change it.
        // (LiveAQuietLife/Claude, 2026-08-30)
        editVaultLinkSetting.controlEl.createDiv({ cls: 'hc-assign-link-display', text: path.split('/').pop() });
      } else {
        const input = editVaultLinkSetting.controlEl.createEl('input', { type: 'text' });
        input.placeholder = 'path/to/file.md';
        input.value = path;
        input.addEventListener('input', () => { this.formData.vaultLink = input.value; });
      }

      const browseBtn = editVaultLinkSetting.controlEl.createEl('button', { text: 'Browse' });
      browseBtn.addEventListener('click', () => {
        new VaultLinkSuggestModal(this.app, (selectedPath) => {
          this.formData.vaultLink = selectedPath;
          renderEditVaultLinkField();
        }).open();
      });

      if (path) {
        const removeBtn = editVaultLinkSetting.controlEl.createEl('button', { text: 'Remove' });
        removeBtn.addEventListener('click', () => {
          this.formData.vaultLink = '';
          renderEditVaultLinkField();
        });
      }
    };
    renderEditVaultLinkField();

    new Setting(contentEl).setName('URL').addText(text => {
      text.setValue(this.formData.url).setPlaceholder('https://…').onChange(v => this.formData.url = v);
      text.inputEl.type = 'url';
    });

    this._renderFooter(contentEl, 'Save changes', () => this._save());
  }

  _save() {
    if (!this.formData.title.trim()) { new Notice('Title is required.'); return; }
    this.plugin.updateResource(this.semesterId, this.resource.id, {
      title: this.formData.title.trim(),
      author: this.formData.author.trim(),
      type: this.formData.type.trim(),
      classIds: this.formData.classIds,
      status: this.formData.status,
      vaultLink: this.formData.vaultLink.trim(),
      url: this.formData.url.trim(),
    });
    // #5b Del A: mirror title/author/type into the linked stub's frontmatter.
    if (this.plugin.data.fileIsTruth === true) {
      writeResourceFrontmatter(this.app, this.resource);
    }
    this.onSave();
    this.close();
  }

  onClose() { this.contentEl.empty(); }
}

class DeleteResourceModal extends Modal {
  constructor(app, plugin, semesterId, resource, onDelete) {
    super(app);
    this.plugin = plugin;
    this.semesterId = semesterId;
    this.resource = resource;
    this.onDelete = onDelete;
  }

  onOpen() {
    const { contentEl } = this;
    contentEl.empty();
    contentEl.addClass('hc-modal');
    contentEl.createEl('h2', { cls: 'hc-modal-title', text: 'Delete resource' });
    contentEl.createEl('p', {
      cls: 'hc-modal-body',
      text: (() => {
        const k = this.plugin._resourceBookRefs(this.semesterId, this.resource.id).length;
        const refs = k ? ` It's the linked book for ${k} reading${k === 1 ? '' : 's'}. Those readings stay, without a linked book.` : '';
        return `Delete "${this.resource.title}"?${refs} This cannot be undone.`;
      })(),
    });

    const footer = contentEl.createDiv('hc-modal-footer');
    const cancelBtn = footer.createEl('button', { cls: 'hc-btn', text: 'Cancel' });
    cancelBtn.addEventListener('click', () => this.close());
    const deleteBtn = footer.createEl('button', { cls: 'hc-btn hc-btn--danger', text: 'Delete resource' });
    deleteBtn.addEventListener('click', () => {
      this.plugin.deleteResource(this.semesterId, this.resource.id);
      this.onDelete();
      this.close();
    });
  }

  onClose() { this.contentEl.empty(); }
}

// ─── Today Sidebar View ───────────────────────────────────────────────────────

class HoldCourseTodayView extends ItemView {
  constructor(leaf, plugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType()    { return TODAY_VIEW_TYPE; }
  getDisplayText() { return 'Hold Course — Today'; }
  getIcon()        { return 'calendar-clock'; }

  async onOpen()  {
    this.render();
    // Re-render when the date rolls over so Today/Tomorrow stay truthful overnight
    this.registerInterval(window.setInterval(() => {
      if (this._renderedISO && this._renderedISO !== getTodayISO()) this.render();
    }, 60 * 1000));
  }
  async onClose() { this.contentEl.empty(); }

  render() {
    this._renderedISO = getTodayISO();
    const { contentEl } = this;
    contentEl.empty();

    const root = contentEl.createDiv('hc-today-root');

    const sem = this.plugin.getCurrentSemester();
    if (!sem) {
      root.createDiv({ cls: 'hc-today-empty', text: 'No semester found.' });
      return;
    }

    const todayISO    = getTodayISO();
    const tomorrowISO = addDaysISO(todayISO, 1);

    this._renderSection(root, sem, todayISO, 'Today');
    this._renderSection(root, sem, tomorrowISO, 'Tomorrow');
  }

  // A lecture only carries a start time once a matching class meeting slot
  // has merged one onto it for today; everything else (assignments, exams,
  // untimed lectures) has no time-of-day concept.
  _itemStartTime(item) {
    if (item.kind === 'lecture' && item.meetingStartTime) return item.meetingStartTime;
    return null;
  }

  _renderSection(root, sem, dateISO, label) {
    const items = getItemsForDate(sem, dateISO, null);

    const section = root.createDiv('hc-today-section');
    section.createDiv({ cls: 'hc-today-section-label', text: label });

    if (items.length === 0) {
      section.createDiv({ cls: 'hc-today-empty-msg', text: `Nothing ${label === 'Today' ? 'today' : 'tomorrow'}.` });
      return;
    }

    const untimed = items.filter(i => !this._itemStartTime(i));
    const timed   = items
      .filter(i => this._itemStartTime(i))
      .sort((a, b) => this._itemStartTime(a).localeCompare(this._itemStartTime(b)));

    // Band labels only earn their place when there's an actual split to
    // announce — a single unadorned list otherwise, no header hanging over
    // a one-item section.
    const showBandLabels = untimed.length > 0 && timed.length > 0;

    if (showBandLabels) {
      section.createDiv({
        cls: 'hc-today-band-label',
        text: label === 'Today' ? 'Due today' : 'Due tomorrow',
      });
    }
    for (const item of untimed) this._renderTodayItem(section, item);
    for (const item of timed)   this._renderTodayItem(section, item);
  }

  _renderTodayItem(section, item) {
    const style   = getCalItemStyle(item);
    const isDone  = this._isItemDone(item);
    const row     = section.createDiv('hc-today-item');

    const pill = row.createDiv('hc-today-pill');
    if (isDone) {
      pill.style.background = 'var(--background-modifier-border)';
      pill.style.color      = 'var(--text-muted)';
    } else {
      pill.style.background = style.bg;
      pill.style.color      = style.color;
    }
    if (item.kind === 'lecture') pill.addClass('hc-today-pill--lecture');

    // #44: the meta line below already names the type ("CODE · Lecture"), so the
    // icon slot shows the class; fallback keeps a marker when no icon is set.
    const todayFallback = item.kind === 'lecture' ? 'presentation' : typeIcon(calItemTypeKey(item));
    renderClassIcon(pill, item.cls, {
      fallback: todayFallback, extraCls: 'hc-today-icon',
      color: isDone ? 'var(--text-muted)' : style.color,
    });
    const body = pill.createDiv('hc-today-pill-body');

    const titleEl = body.createDiv({ cls: 'hc-today-item-title', text: item.title });
    if (isDone) titleEl.style.textDecoration = 'line-through';

    const meta = body.createDiv({ cls: 'hc-today-item-meta' });
    let metaText;
    if (item.kind === 'lecture') {
      metaText = item.cls.code + ' · Lecture';
      if (item.meetingStartTime) metaText += ' · ' + formatTimeRange(item.meetingStartTime, item.meetingEndTime);
    } else if (item.kind === 'exam') {
      metaText = item.cls.code + ' · Exam';
    } else {
      metaText = item.cls.code + ' · ' + item.assignment.type;
    }
    meta.setText(metaText);

    row.addEventListener('click', () => this._navigateToItem(item));
  }

  _isItemDone(item) {
    if (item.kind === 'lecture')    return item.lec.status === 'done';
    if (item.kind === 'assignment') return item.assignment.status === 'done';
    if (item.kind === 'exam')       return item.exam.status === 'done';
    return false;
  }

  async _navigateToItem(item) {
    const { workspace } = this.app;

    // Ensure main HC tab is open
    let mainLeaf = workspace.getLeavesOfType(VIEW_TYPE)[0];
    if (!mainLeaf) {
      mainLeaf = workspace.getLeaf('tab');
      await mainLeaf.setViewState({ type: VIEW_TYPE, active: true });
    }
    workspace.revealLeaf(mainLeaf);

    // Navigate to the item
    const view = mainLeaf.view;
    if (!(view instanceof HoldCourseView)) return;

    if (item.kind === 'lecture')    view.navigate('lecture',    item.cls.id, item.lec.id);
    if (item.kind === 'assignment') view.navigate('assignment', item.cls.id, item.lectureId, item.assignment.id);
    if (item.kind === 'exam')       view.navigate('exam',       item.cls.id, null, null, item.exam.id);

    // navigate()'s own origin rule just snapshotted whatever the main view
    // happened to be showing before this call — meaningless here, since
    // that's a different leaf the user wasn't looking at. Override with an
    // explicit "Today" origin instead (#14). Nothing to patch alongside it
    // any more: the history entry navigate() recorded is the screen we LEFT,
    // and the current one is read live off getState() (#35), so this
    // assignment is already the whole fix.
    view.origin = { screen: 'today' };
    view.render();
  }
}

// ─── Shared modal behaviours — attach after all class definitions ─────────────

const DRAGGABLE_MODALS = [
  AddSemesterModal, EditSemesterModal, AddClassModal, EditClassModal,
  AddLectureModal, EditLectureModal, BulkAddLecturesModal,
  AddAssignmentModal, BulkAddAssignmentsModal, EditAssignmentModal, MoveAssignmentModal,
  AddExamModal, EditExamModal,
  QuickAddResourceModal, AddResourceModal, EditResourceModal,
];
for (const Cls of DRAGGABLE_MODALS) {
  Cls.prototype._makeDraggable = _makeDraggable;
}

AddSemesterModal.prototype._renderFooter    = _renderFooter;
EditSemesterModal.prototype._renderFooter   = _renderFooter;
AddClassModal.prototype._renderFooter       = _renderFooter;
EditClassModal.prototype._renderFooter      = _renderFooter;
AddClassModal.prototype._renderClassIconField  = _renderClassIconField;
EditClassModal.prototype._renderClassIconField = _renderClassIconField;
AddLectureModal.prototype._renderFooter     = _renderFooter;
EditLectureModal.prototype._renderFooter    = _renderFooter;
AddAssignmentModal.prototype._renderFooter  = _renderFooter;
EditAssignmentModal.prototype._renderFooter = _renderFooter;
MoveAssignmentModal.prototype._renderFooter = _renderFooter;
AddExamModal.prototype._renderFooter        = _renderFooter;
EditExamModal.prototype._renderFooter       = _renderFooter;
AddResourceModal.prototype._renderFooter    = _renderFooter;
EditResourceModal.prototype._renderFooter   = _renderFooter;

// ─── Export ───────────────────────────────────────────────────────────────────

// Note links are stored as plain vault paths (vaultLink, linkedNote,
// notesLink), so nothing followed a note when it moved. Rewrites every stored
// path equal to oldPath, or inside it when a folder moved, across all
// semesters. Returns how many changed. Ported from upstream 1.9.2 (#85),
// widened to notesLink and exams. A synced second device sees the move as
// delete + create, so it gets the corrected paths through data.json instead.
function remapNotePaths(data, oldPath, newPath) {
  if (!oldPath || !newPath || oldPath === newPath) return 0;
  const prefix = oldPath + '/';
  let count = 0;
  const fix = (obj) => {
    for (const key of ['vaultLink', 'linkedNote', 'notesLink']) {
      const p = obj[key];
      if (!p) continue;
      const next = p === oldPath ? newPath : p.startsWith(prefix) ? newPath + p.slice(oldPath.length) : null;
      if (next) { obj[key] = next; count++; }
    }
  };
  for (const sem of (data.semesters || [])) {
    for (const cls of (sem.classes || [])) {
      for (const a of (cls.assignments || [])) fix(a);
      for (const e of (cls.exams || [])) fix(e);
      for (const lec of (cls.lectures || [])) {
        fix(lec);
        for (const a of (lec.assignments || [])) fix(a);
      }
    }
    for (const r of (sem.resources || [])) fix(r);
  }
  return count;
}

module.exports = HoldCoursePlugin;

// Obsidian only uses the default export; these are attached so pure logic
// can be unit-tested without starting the app. See test/.
Object.assign(module.exports, {
  CURRENT_DATA_VERSION,
  EXTERNAL_API_VERSION,
  guardExternalUpdate,
  openVaultNote,
  ConfirmReloadModal,
  getGlobalAssignments,
  getAllDeadlineItems,
  remapNotePaths,
  parseBackup,
  backupCounts,
  dataFromBackup,
  BACKUP_FORMAT,
  getAssignmentOpenPath,
  getLecturesDisplayed,
  getLectureAssignmentSections,
  HoldCourseView,
  normalizeSettings,
  splitFrontmatter,
  sanitizeNoteFilename,
  buildNoteStub,
  mergeResourceFrontmatter,
  applyFrontmatterToResource,
  getLectureMeeting,
  getLectureLocation,
  getLectureProfessor,
  validateLectureTime,
  calLegendFilterPasses,
  markClassRuns,
  typeIcon,
  statusIcon,
  cycleStatus,
  classIconRenderKind,
  ASSIGNMENT_TYPES,
  isWeekendDate,
  getISOWeekNumber,
  parseBulkLectures,
});

/* nosourcemap */
