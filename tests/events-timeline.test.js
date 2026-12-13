/**
 * TS-26: the moves and openings on a time axis (js/panel.js#eventsTimeline): one mark per event at its month, the kind
 * by shape in one neutral colour, the axis the span of every event in the data, a tick at each January, the count of
 * each kind; the years of the hint and of the provenance come from the events, never a fixed span.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {load} from './helpers.js';
import {buildOverview, buildAreaProfile, eventSpan, stationsOf} from '../js/profile-model.js';
import {renderOverview, renderArea, eventsTimeline, yearsText, provenance, EVENT_SHAPES} from '../js/panel.js';
import {summarizeAreaInsight, filterAreaRows} from '../js/area-insight.js';
import {summarize, unitFor} from '../js/model.js';
import {registerDictionary, translate, SHELL_EN} from '../js/shell/i18n.js';
import EN from '../js/lang-en.js';

const text = html => html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

test('every event of the data on one axis: its first and last month, a mark each, the kinds by shape with their counts', () => {
  const {data} = load();
  assert.equal(data.events.length, 97);
  const span = eventSpan(data.events);
  assert.deepEqual(span, {from: '2023-12', to: '2026-10'});
  assert.equal(yearsText(data.events), '2566–2569', 'the record starts in December 2566, not 2567');
  const html = eventsTimeline(data.events, span);
  assert.equal((html.match(/class="ev-mark"/g) || []).length, 97, 'one mark per event, never a rate or a bin');
  assert.deepEqual([...html.matchAll(/<span style="left:[\d.]+%">(\d{4})<\/span>/g)].map(m => m[1]), ['2567', '2568', '2569'], 'a tick at each January');
  const key = text(html.slice(html.indexOf('ev-key')));
  for (const [kind, n] of [['ย้ายที่ตั้ง', 51], ['เปิดอาคารสำนักงานใหม่', 37], ['เปิดสำนักงานใหม่', 2], ['เปิดจุดบริการ', 7]]) assert.ok(key.includes(`${kind} ${n}`), `${kind} ${n} — ${key}`);
  assert.equal(EVENT_SHAPES.length, 4);
  assert.ok(!/ev-mark[^>]*fill=|style="fill/.test(html), 'one neutral colour from the stylesheet');
  assert.equal(eventsTimeline([], span), '');
  assert.equal(eventsTimeline(data.events, null), '');
  const july = data.events.filter(e => e.date.startsWith('2025-07'));
  assert.equal(eventsTimeline(july, eventSpan(july)), '', 'a record of one month has no axis to read: the list alone');
});

test('a district reads against the whole record: the same axis, its own marks, its own years in the hint', () => {
  const {data, index} = load();
  const p = buildAreaProfile(data.rows, '1041', index, data.groups, {metric: 'count', events: data.events});
  assert.deepEqual(p.eventSpan, {from: '2023-12', to: '2026-10'});
  const ctx = {meta: data.meta, unit: unitFor({metric: 'count', groups: data.groups}), index, groups: data.groups, eventYears: yearsText(data.events)};
  const html = renderArea(p, () => '#000', ctx);
  assert.equal((html.match(/class="ev-mark"/g) || []).length, p.events.length);
  assert.ok(text(html).includes(`${p.events.length} รายการ · ${yearsText(p.events)}`));
  assert.ok(text(html).includes('ประกาศของหน่วยงาน 2566–2569'), 'the provenance names the years of the whole record');
});

test('the overview carries the timeline above the list, every event keeps its announcement, and no rate is said', () => {
  const {data, index} = load();
  const rows = data.rows, metric = 'count';
  const insight = summarizeAreaInsight(rows, index, {metric});
  const ctx = {meta: data.meta, unit: unitFor({metric, groups: data.groups}), index, groups: data.groups, eventYears: yearsText(data.events)};
  const html = renderOverview({insight, summary: summarize(filterAreaRows(rows, new Set(insight.areaIds))), overview: buildOverview(rows, index, {groups: data.groups, metric, events: data.events}),
    focusMode: 'auto', provinces: [], unknownProvince: 0, province: '', group: '', groups: data.groups, stations: stationsOf(rows, metric), ctx});
  const sec = html.slice(html.indexOf('ev-timeline') - 400, html.indexOf('class="hint panel-foot provenance"'));
  assert.ok(html.indexOf('ev-timeline') < html.indexOf('class="event-list"'), 'the timeline stands above the list');
  assert.ok(text(sec).includes('97 รายการ · 2566–2569'));
  assert.equal((html.match(/class="event-row"/g) || []).length, 97, 'every event is listed (6 shown, the rest behind “อีก N รายการ”)');
  const rowsHtml = html.split('class="event-row"').slice(1);
  assert.ok(rowsHtml.every(r => /href="https:\/\//.test(r.slice(0, r.indexOf('</li>')))), 'every event links its announcement');
  assert.ok(!/อัตรา|ต่อเดือน|ต่อปี|เพิ่มขึ้น|ลดลง/.test(text(sec)), 'no rate, no direction');
  assert.ok(!text(provenance({meta: data.meta}, 'ประเทศไทย')).includes('ประกาศของหน่วยงาน'), 'the source only with the events');
});

test('English: the years of the hint and the provenance read in the Christian era, a Transit date too', () => {
  registerDictionary(SHELL_EN); registerDictionary(EN);
  assert.equal(translate('97 รายการ · 2566–2569'), '97 entries · 2023–2026');
  assert.equal(translate('1 รายการ · 2568'), '1 entry · 2025');
  assert.equal(translate('ประกาศของหน่วยงาน 2566–2569'), 'Office announcements 2023–2026');
  assert.equal(translate('CityMETER Transit 31 ต.ค. 2569'), 'CityMETER Transit 31 Oct 2026', 'the year is not left in the Buddhist era');
  assert.equal(translate('เปิดจุดบริการ'), 'New service point');
});
