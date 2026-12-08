import {
  DateProblem, nativeToAxis, registerCycle, requireAxis, requireRule, yearIndexFor, yearStart,
} from "../chronology/dates.mjs";
import { parseInscription } from "../inscriptions/audit.mjs";
import { periodsFor, registerRestoredRule } from "../rules/catalog.mjs";

// 巡灯副盘沿用馆内巡灯历的完整闰期规则（三年一轮、闰期跨年与纪元连续），
// 只替换纪元位置。刻板见证与年首日之间的偏移因此与 epoch 无关，可直接反推。
export function restoredLanternRule(baseId, epoch, id, name) {
  const base = requireRule(baseId);
  const rule = registerRestoredRule({
    ...base,
    id,
    name,
    epoch: requireAxis(epoch),
    eras: base.eras.map(era => ({ ...era })),
    months: base.months.map(month => ({ ...month })),
    leap: { ...base.leap, period: { ...base.leap.period } },
  });
  registerCycle(rule);
  return rule;
}

// 单块刻板相对其纪年首日的日偏移（含该年实际插入的闰期）。
function dayOffset(rule, date) {
  const index = yearIndexFor(rule, date.era, date.year);
  const periods = periodsFor(rule, index);
  const position = periods.findIndex(period => period.key === date.period);
  if (position < 0) {
    const knownLeap = date.period === rule.leap.period?.key;
    throw new DateProblem(knownLeap ? "leap" : "period",
      knownLeap ? "该年没有这个闰期。" : "该历法没有这个期名。");
  }
  const period = periods[position];
  if (!Number.isSafeInteger(date.day) || date.day < 1 || date.day > period.days) {
    throw new DateProblem("day", `${period.name}在该年只有 ${period.days} 日。`);
  }
  const prior = periods.slice(0, position).reduce((sum, entry) => sum + entry.days, 0);
  return prior + date.day - 1;
}

function parseWitness(witness) {
  const text = String(witness ?? "").trim();
  if (text === "") throw new DateProblem("witness", "刻板缺少见证轴日，不能参与复原。");
  return requireAxis(/^[+-]?[0-9]+$/.test(text) ? Number(text) : NaN);
}

// 按完整闰期规则反推一块刻板支持的纪元位置。
// 刻日不合法或见证无效时返回 invalid，不参与落点比对。
export function inferPlateEpoch(plate, baseId = "lantern") {
  const rule = requireRule(baseId);
  const head = { id: plate.id ?? "", title: plate.title ?? "手录刻板", raw: plate.raw, witness: plate.witness };
  let date;
  try {
    date = parseInscription(plate.raw);
  } catch (problem) {
    if (!(problem instanceof DateProblem)) throw problem;
    return { ...head, valid: false, code: problem.code, detail: problem.message };
  }
  if (date.calendar !== baseId) {
    return { ...head, valid: false, code: "calendar", detail: `只有${rule.name}刻板可用于复原副盘。` };
  }
  let offset;
  try {
    offset = dayOffset(rule, date);
  } catch (problem) {
    if (!(problem instanceof DateProblem)) throw problem;
    return { ...head, valid: false, code: problem.code, detail: problem.message };
  }
  let witnessAxis;
  try {
    witnessAxis = parseWitness(plate.witness);
  } catch (problem) {
    if (!(problem instanceof DateProblem)) throw problem;
    return { ...head, valid: false, code: problem.code, detail: problem.message };
  }
  const index = yearIndexFor(rule, date.era, date.year);
  // 见证轴日 = 候选纪元年首日 + 期内偏移；年首日依赖候选 epoch，故反解 epoch。
  const epoch = witnessAxis - yearStart({ ...rule, epoch: 0 }, index) - offset;
  return {
    ...head, valid: true, date, witnessAxis, offset, epoch,
    detail: `刻日距年纪首日 ${offset} 日，见证轴日 ${witnessAxis} 反推纪元位置为轴日 ${epoch}。`,
  };
}

// 复原一只巡灯副盘：逐块反推，再比对所有有效刻板的落点。
// 落点一致才注册并启用副盘；分歧或缺有效刻板时不启用。
export function restoreLanternDial(plates, { id = "lantern-restored", name = "巡灯副盘" } = {}) {
  const findings = plates.map(plate => inferPlateEpoch(plate));
  const valid = findings.find(item => item.valid) ? findings.filter(item => item.valid) : [];
  const epochs = [...new Set(valid.map(item => item.epoch))];
  if (valid.length === 0) {
    return { status: "empty", id, name, findings, epochs: [], rule: null, detail: "没有有效刻板，无法复原副盘。" };
  }
  if (epochs.length > 1) {
    return {
      status: "conflict", id, name, findings, epochs, rule: null,
      detail: `有效刻板推定的纪元位置不一致（${epochs.join("、")}），副盘不启用。`,
    };
  }
  const rule = restoredLanternRule("lantern", epochs[0], id, name);
  // 往返自检：启用规则必须让每块有效刻板的刻日正查回到其见证轴日。
  const roundTrip = valid.every(item => nativeToAxis({ ...item.date, calendar: rule.id }) === item.witnessAxis);
  return {
    status: "restored", id, name, findings, epochs, rule, roundTrip,
    detail: `各有效刻板均指向纪元位置轴日 ${epochs[0]}，副盘已启用。`,
  };
}
