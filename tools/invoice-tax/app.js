import { $, setup } from "../local.js";
import { calculate, money, uppercase } from "./calc.js";

setup("1130.00\n226.00\n56.50", (input, mode, feedback) => {
  let summary;
  try {
    summary = calculate(input, $("#rate").value, mode === "gross");
  } catch (error) {
    feedback.textContent = error.message;
    for (const field of ["count", "gross", "net", "tax", "upper"])
      $("#" + field).textContent = "—";
    return "";
  }
  const { count, gross, net, tax } = summary;
  $("#count").textContent = `报销小计 · ${count} 笔`;
  $("#gross").textContent = "¥" + money(gross);
  $("#net").textContent = "¥" + money(net);
  $("#tax").textContent = "¥" + money(tax);
  $("#upper").textContent = uppercase(gross);
  return count
    ? `报销小计（${count} 笔，税率 ${$("#rate").value}%）
不含税金额：¥${money(net)}
增值税额：¥${money(tax)}
价税合计：¥${money(gross)}
人民币大写：${uppercase(gross)}`
    : "";
});
