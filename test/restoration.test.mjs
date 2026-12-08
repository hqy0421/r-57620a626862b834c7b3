import { test } from "node:test";
import assert from "node:assert/strict";
import { plateSets } from "../data/plates.mjs";
import { axisToNative, nativeToAxis } from "../chronology/dates.mjs";
import {
  inferPlateEpoch, restoreLanternDial, restoredLanternRule,
} from "../chronology/restoration.mjs";
import { clearRestoredRules, ruleFor } from "../rules/catalog.mjs";

test("each valid plate infers its epoch from the full leap schedule", () => {
  clearRestoredRules();
  const [first, second] = plateSets.concord.map(plate => inferPlateEpoch(plate));
  assert.equal(first.valid, true);
  assert.equal(first.epoch, 27);
  assert.equal(first.offset, 9);
  assert.equal(second.epoch, 27);
  // 守灯是三年一轮的首个闰期，偏移必须把三日守灯计入。
  assert.equal(second.offset, 176);

  const [ok, bad] = plateSets.invalid.map(plate => inferPlateEpoch(plate));
  assert.equal(ok.valid, true);
  assert.equal(ok.epoch, 27);
  assert.equal(bad.valid, false);
  assert.equal(bad.code, "leap");
});

test("conflicting witnesses list each position and never activate a dial", () => {
  clearRestoredRules();
  const result = restoreLanternDial(plateSets.conflict);
  assert.equal(result.status, "conflict");
  assert.deepEqual(result.epochs, [77, 27]);
  assert.equal(result.rule, null);
  assert.equal(ruleFor("lantern-restored"), undefined);
  assert.deepEqual(result.findings.map(item => item.valid), [true, true]);
});

test("concordant witnesses activate the restored dial and round-trip on the axis", () => {
  clearRestoredRules();
  const result = restoreLanternDial(plateSets.concord);
  assert.equal(result.status, "restored");
  assert.deepEqual(result.epochs, [27]);
  assert.equal(result.roundTrip, true);
  const rule = ruleFor("lantern-restored");
  assert.equal(rule.epoch, 27);
  assert.equal(rule.leap.cycle, 3);
  for (const finding of result.findings) {
    const axis = nativeToAxis({ ...finding.date, calendar: rule.id });
    assert.equal(axis, finding.witnessAxis);
    assert.equal(canonicalOf(axisToNative(axis, rule.id)), canonicalOf({ ...finding.date, calendar: rule.id }));
  }
  // 原馆内巡灯历仍然在册、仍可选。
  assert.equal(ruleFor("lantern").epoch, 27);
  clearRestoredRules();
});

test("invalid plates are skipped, and an all-invalid set stays disabled", () => {
  clearRestoredRules();
  const partial = restoreLanternDial(plateSets.invalid);
  assert.equal(partial.status, "restored");
  assert.equal(partial.findings.filter(item => item.valid).length, 1);
  assert.equal(partial.rule.epoch, 27);

  const empty = restoreLanternDial([
    { id: "X", title: "孤片", raw: "lantern/route/2/watch/1", witness: "9" },
  ]);
  assert.equal(empty.status, "empty");
  assert.equal(empty.rule, null);
  clearRestoredRules();
});

test("a restored dial with a shifted epoch reads both eras across the boundary", () => {
  clearRestoredRules();
  const shifted = restoredLanternRule("lantern", 77, "lantern-trial", "试复原副盘");
  // 纪元交界轴日 77：轴日 76 是巡灯前 1 年的最后一日，77 是巡灯纪首日。
  const before = axisToNative(76, shifted.id);
  assert.equal(before.era, "ember");
  assert.equal(before.year, 1);
  const after = axisToNative(77, shifted.id);
  assert.deepEqual([after.era, after.year, after.period, after.day], ["route", 1, "east", 1]);
  assert.equal(nativeToAxis(after), 77);
  clearRestoredRules();
});

function canonicalOf(date) {
  return `${date.calendar}/${date.era}/${date.year}/${date.period}/${date.day}`;
}
