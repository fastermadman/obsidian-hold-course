// The device checklist from PR #155 (back button = Obsidian history), as a script.
import { browser, expect, $, $$ } from '@wdio/globals';
import fs from 'node:fs';
import path from 'node:path';

const data = JSON.parse(fs.readFileSync(path.resolve(import.meta.dirname, '../../test/fixtures/contract-data.json')));
const cls = data.semesters[0].classes[0];
const base = cls.assignments[0];
cls.assignments = [1, 2, 3, 4, 5].map(n => ({ ...base, id: `asg-${n}`, title: `Task ${n}`, dueDate: `2026-10-0${n}`, done: false }));

// Runs `fn(view, arg)` against the open Hold Course view.
const view = (fn, arg) => browser.executeObsidian(
  ({ app }, src, a) => new Function(`return (${src})`)()(app.workspace.getLeavesOfType('hold-course-view')[0].view, a),
  fn.toString(), arg);
const at = () => view(v => [v.screen, v.currentAssignmentId]);
const back = () => $('.hc-nav-back-btn');
const nextBtn = async () => (await $$('.hc-detail-nav-btn'))[1];

describe('back button is Obsidian history', () => {
  before(async () => {
    await browser.executeObsidian(async ({ app }, d) => {
      const p = app.plugins.plugins['its-hold-course'];
      await p.saveData(d);
      await app.plugins.disablePlugin('its-hold-course');
      await app.plugins.enablePlugin('its-hold-course');
    }, data);
    await browser.executeObsidianCommand('its-hold-course:hc-show-global-assignments');
    await browser.waitUntil(async () => (await $$('.hc-nav-btn').length) > 0);
  });

  it('1: back after three "next" clicks returns to the list', async () => {
    await view(v => v.navigate('assignment', 'cls-1', null, 'asg-1'));
    for (let i = 0; i < 3; i++) await (await nextBtn()).click();
    expect(await at()).toEqual(['assignment', 'asg-4']);
    await expect(back()).toHaveText('All Assignments');
    await back().click();
    await browser.waitUntil(async () => (await at())[0] === 'assignments');
  });

  it('2: Navigate forward returns to assignment 4', async () => {
    await browser.executeObsidianCommand('app:go-forward');
    await browser.waitUntil(async () => (await at())[1] === 'asg-4');
  });

  it('4: class, lecture, assignment, back lands on the lecture', async () => {
    await view(v => v.navigate('class', 'cls-1'));
    await view(v => v.navigate('lecture', 'cls-1', 'lec-1'));
    await view(v => v.navigate('assignment', 'cls-1', 'lec-1', 'asg-read-1'));
    await back().click();
    await browser.waitUntil(async () => (await at())[0] === 'lecture');
  });

  it('6: after deleting the open assignment, back is not a blank screen', async () => {
    await view(v => v.navigate('assignments'));
    await view(v => v.navigate('assignment', 'cls-1', null, 'asg-2'));
    await view(async v => {
      const c = v.plugin.data.semesters[0].classes[0];
      c.assignments = c.assignments.filter(a => a.id !== 'asg-2');
      await v.plugin.save();
      v.render();
    });
    expect((await at())[0]).not.toEqual('assignment');
    await browser.executeObsidianCommand('app:go-back');
    expect(await $$('.hc-nav-btn').length).toBeGreaterThan(0);
    expect((await $('.workspace-leaf-content[data-type="hold-course-view"] .view-content').getText()).length).toBeGreaterThan(0);
  });

  it('5: back button still works after restarting Obsidian', async () => {
    await view(v => v.navigate('assignments'));
    await view(v => v.navigate('assignment', 'cls-1', null, 'asg-3'));
    await browser.executeObsidian(({ app }) => app.workspace.requestSaveLayout.run?.());
    await browser.reloadObsidian();
    await back().waitForExist();
    await back().click();
    await browser.waitUntil(async () => (await at())[0] === 'assignments');
  });
});
