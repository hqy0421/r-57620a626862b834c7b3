// 复原巡灯副盘所用的刻板。每块给出原刻历日与独立见证轴日。
// 闰期与期长完全沿用馆内巡灯历，未知的只有纪元位置（epoch）。
export const plateSets = Object.freeze({
  // 两块有效刻板的见证指向同一纪元位置，副盘可启用。
  concord: Object.freeze([
    Object.freeze({ id: "RP-01", title: "东灯刻板甲", raw: "lantern/route/1/east/10", witness: "36" }),
    Object.freeze({ id: "RP-02", title: "守灯刻板乙", raw: "lantern/route/1/watch/2", witness: "203" }),
  ]),
  // 两块有效刻板各自合法，但推定的纪元位置不同，副盘不得启用。
  conflict: Object.freeze([
    Object.freeze({ id: "RP-11", title: "东灯刻板丙", raw: "lantern/route/1/east/10", witness: "86" }),
    Object.freeze({ id: "RP-12", title: "守灯刻板丁", raw: "lantern/route/1/watch/2", witness: "203" }),
  ]),
  // 含一块无效刻板（平年不留守灯闰期），只有有效刻板参与推定。
  invalid: Object.freeze([
    Object.freeze({ id: "RP-21", title: "东灯刻板戊", raw: "lantern/route/1/east/10", witness: "36" }),
    Object.freeze({ id: "RP-22", title: "误刻守灯片", raw: "lantern/route/2/watch/1", witness: "250" }),
  ]),
});
