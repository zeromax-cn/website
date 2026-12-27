const test = require("node:test");
const assert = require("node:assert/strict");
const { vat, estimate, schedule, fixed } = require("./calc.js");

test("金额超过 Number 安全整数范围", () => {
  assert.equal(fixed("9007199254740992.01"), 900719925474099201n);
  assert.equal(vat("9007199254740992.01", "1", false).tax, 9007199254740992n);
});
test("混合税率与千分位", () => {
  const v = vat("10,900\t9%\r\n10300 3\n10100 1%\n10600", "6", true);
  assert.deepEqual(
    [v.net, v.tax, v.gross, v.effective],
    [4000000n, 190000n, 4190000n, 475n],
  );
});
test("逐行半分舍入及冲销", () => {
  const v = vat("0.50\n-0.50", "1", false);
  assert.deepEqual(v.rows, [
    [50n, 1n, 51n],
    [-50n, -1n, -51n],
  ]);
  assert.equal(v.effective, null);
  assert.equal(vat("0.01", "100", true).net, 1n);
});
test("无效数据指出行号", () => {
  for (const input of ["1,23", "1.001", "2 101", "2 -1", "2 3 4", "abc"])
    assert.throws(() => vat("1\n" + input, "9", true), /第 2 行/);
});
test("下浮后取费并计税", () => {
  assert.deepEqual(estimate("100000", "5", "2", "1", "9"), [
    500000n,
    9500000n,
    190000n,
    95000n,
    880650n,
    10665650n,
  ]);
  assert.equal(estimate("10000", "0.0001", "0", "0", "0")[1], 999999n);
  assert.throws(() => estimate("1", "101", "0", "0", "0"));
});
test("闰日顺延与分摊尾差", () => {
  assert.deepEqual(schedule("2024-02-27", "2024-02-29", "1", "100", false), {
    days: 3n,
    finish: "2024-03-01",
    periods: 3n,
    each: 3333n,
    extra: 1n,
  });
  assert.equal(
    schedule("2024-12-31", "2025-02-01", "0", "1", true).periods,
    3n,
  );
  assert.equal(schedule("2025-01-01", "2025-01-01", "0", "1", false).days, 1n);
});
test("无效日期和逆序", () => {
  for (const start of ["2025-02-29", "2025-03-02", ""])
    assert.throws(() => schedule(start, "2025-03-01", "0", "1", false));
});
