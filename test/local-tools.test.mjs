import test from "node:test";
import assert from "node:assert/strict";
import { calculate, uppercase, money } from "../tools/invoice-tax/calc.js";
import { redact } from "../tools/resume-redact/redact.js";

test("gross and net inputs reconcile to the cent", () => {
  const expected = { count: 2, gross: 135600n, net: 120000n, tax: 15600n };
  assert.deepEqual(calculate("1,130.00\n\n226", "13", true), expected);
  assert.deepEqual(calculate("1000\n200", "13", false), expected);
  assert.equal(money(expected.gross), "1,356.00");
  assert.equal(calculate("10.35", "0", true).tax, 0n);
  assert.equal(calculate("1", "1.5", false).tax, 2n);
  assert.equal(calculate("0.05\n0.05", "10", false).tax, 2n);
});
test("reject invalid data instead of dropping rows", () => {
  for (const value of ["-10", "1.234", "3,20", "NaN", "1e2"]) {
    assert.throws(() => calculate("1\n" + value, "6", true), /第 2 行/);
  }
  assert.throws(() => calculate("1", "101", true), /税率/);
});
test("uppercase handles zero groups and fractional yuan", () => {
  assert.equal(uppercase(0n), "零元整");
  assert.equal(uppercase(1n), "零元壹分");
  assert.equal(uppercase(1000010n), "壹万元壹角整");
  assert.equal(uppercase(10001000105n), "壹亿零壹万零壹元零伍分");
  assert.equal(uppercase(10000000100n), "壹亿零壹元整");
});
test("both modes remove all five fields and preserve other lines", () => {
  const input =
    "岗位：研发\n+86 138-0000-0000\na+b@example.com\n11010119900101001x\n住址：示例区甲路1号\n6222 0000 0000 0000 123";
  assert.deepEqual(redact(input, false), {
    count: 5,
    result:
      "岗位：研发\n【手机号】\n【邮箱】\n【身份证号】\n【住址】\n【银行卡号】",
  });
  assert.equal(redact(input, true).result.trim(), "岗位：研发");
});
test("multiple contacts, full width digits, unlabelled address and legacy ID", () => {
  assert.equal(
    redact(
      "１３８００００００００ 13900000000\n北京市海淀区学院路1号\n110101900101001",
    ).result,
    "【手机号】 【手机号】\n【住址】\n【身份证号】",
  );
  assert.equal(redact("6222000000000000").result, "【银行卡号】");
  assert.equal(redact("2020-2025 工作经历").count, 0);
});
