// 最小 DOM 桩：仅实现 main.mjs 用到的 API，用于驱动真实模块事件。
const elements = new Map();

function makeElement(id, tag = "div") {
  let value = "";
  const el = {
    id, tag, children: [], textContent: "", hidden: false, disabled: false,
    get value() { return value; },
    set value(next) { value = String(next); },    dataset: {}, style: { setProperty() {} }, href: "",
    _listeners: new Map(),
    _attrs: new Map(),
    addEventListener(type, fn) { this._listeners.set(type, fn); },
    dispatch(event = { type: "submit", preventDefault() {} }) { this._listeners.get(event.type)?.(event); },
    append(...kids) { this.children.push(...kids); },
    replaceChildren(...kids) { this.children = [...kids]; },
    scrollIntoView() {}, click() { this.dispatch({ type: "click" }); },
    setAttribute(k, v) { this._attrs.set(k, v); },
    getAttribute(k) { return this._attrs.get(k); },
    contains() { return false; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 200, height: 200 }; },
  };
  return el;
}

const ids = [
  "era", "year", "period", "day", "axis", "ring", "legend", "lookup-error",
  "specimen", "raw", "witness", "audit-output", "open-inscription", "calendars",
  "axis-number", "teacher-room", "date-output", "previous", "next", "rule-note",
  "comparison", "card", "native-form", "axis-form", "audit-form", "save",
  "plate-set", "plate-findings", "restoration-output", "adopt-dial", "restoration-form",
  "read-heading",
];
for (const id of ids) elements.set(id, makeElement(id));
for (const id of ["year", "day"]) elements.get(id).value = "1";

global.document = {
  getElementById: id => elements.get(id),
  createElement: tag => makeElement(`anon-${tag}`, tag),
  activeElement: null,
};
global.Option = function Option(label, value) {
  const el = makeElement("option", "option");
  el.textContent = label; el.value = value;
  return el;
};
global.location = { search: "" };
global.URLSearchParams = URLSearchParams;
global.Blob = class { constructor(parts) { this.parts = parts; } };
global.URL.createObjectURL = () => "blob:fake";
global.URL.revokeObjectURL = () => {};

await import("../app/main.mjs");

const strip = elements.get("calendars");
const plateSelect = elements.get("plate-set");
const findings = elements.get("plate-findings");
const output = elements.get("restoration-output");
const adopt = elements.get("adopt-dial");
const form = elements.get("restoration-form");
const axisNumber = elements.get("axis-number");

function assert(cond, msg) { if (!cond) { console.error("FAIL:", msg); process.exitCode = 1; } else console.log("PASS:", msg); }

// 初始只有内置三历，原巡灯历在册。
assert(strip.children.length === 3, `初始历法按钮为 3 个（实际 ${strip.children.length}）`);
assert(strip.children.some(b => b.textContent === "巡灯历"), "馆内原巡灯历仍可选");

// 一致组：两块都反推到纪元 27，副盘启用。
plateSelect.value = "concord";
plateSelect.dispatch({ type: "change" });
assert(findings.children.length === 2, "一致组列出两块刻板");
assert(output.dataset.status === "restored", `一致组状态 restored（实际 ${output.dataset.status}）`);
assert(adopt.disabled === false, "一致组允许采用副盘");
assert(strip.children.length === 4 && strip.children.at(-1).textContent.includes("复原"), "副盘作为第 4 个按钮加入且标注复原");
adopt.click();
assert(strip.children.at(-1).getAttribute("aria-pressed") === "true", "采用后读盘切到复原副盘");
const ruleNote = elements.get("rule-note").textContent;
assert(ruleNote.includes("纪元交界在轴日 27"), "副盘纪元交界显示为反推值 27");
assert(ruleNote.includes("lantern-restored"), "副盘使用独立历法代码");

// 分歧组：落点各列、不启用，并从读盘退回原巡灯历。
plateSelect.value = "conflict";
plateSelect.dispatch({ type: "change" });
assert(output.dataset.status === "blocked", `分歧组状态 blocked（实际 ${output.dataset.status}）`);
assert(adopt.disabled === true, "分歧组采用按钮禁用，副盘不启用");
assert(strip.children.length === 3, "分歧后副盘按钮移除，只剩三历");
assert(output.textContent.includes("77") && output.textContent.includes("27"), "分歧信息列出两个落点 77 与 27");
assert(findings.children.every(li => li.children[1].textContent.includes("支持纪元位置")), "两块有效刻板各自列出落点");

// 含无效刻板组：无效片被跳过，单用有效片仍可启用。
plateSelect.value = "invalid";
plateSelect.dispatch({ type: "change" });
assert(findings.children.some(li => li.children[1].textContent.includes("无效")), "无效刻板标注为不参与推定");
assert(output.dataset.status === "restored" && adopt.disabled === false, "过滤无效片后副盘仍启用");
assert(strip.children.length === 4, "启用后副盘重新加入");

// 副盘上做读盘往返：切到副盘，用刻日反查应回到见证轴日 36。
plateSelect.value = "concord";
plateSelect.dispatch({ type: "change" });
adopt.click();
const nativeForm = elements.get("native-form");
elements.get("era").value = "route";
elements.get("year").value = "1";
elements.get("period").value = "east";
elements.get("day").value = "10";
nativeForm.dispatch({ type: "submit", preventDefault() {} });
assert(String(axisNumber.textContent) === "36", `副盘上 east/10 正查回到见证轴日 36（实际 ${axisNumber.textContent}）`);

// 原巡灯历按钮仍在且可切回（点击后按钮条会重建，需重新查询）。
assert(Boolean(strip.children.find(b => b.textContent === "巡灯历")), "原巡灯历按钮始终保留");
strip.children.find(b => b.textContent === "巡灯历").click();
assert(strip.children.find(b => b.textContent === "巡灯历").getAttribute("aria-pressed") === "true",
  "可切回馆内原巡灯历");

console.log(process.exitCode ? "\nDOM 接线验证存在失败" : "\nDOM 接线验证全部通过");
