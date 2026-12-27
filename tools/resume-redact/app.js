import { $, setup } from "../local.js";
import { redact } from "./redact.js";

setup(
  `应聘岗位：产品经理
手机：138 0000 0000
邮箱：demo@example.com
身份证号：11010119900101001X
住址：示例市文创路 88 号
银行卡号：6222 0000 0000 0000
工作经历：负责招聘系统的产品设计。`,
  (input, mode, feedback) => {
    const { result, count } = redact(input, mode === "erase");
    $("#preview").value = result;
    if (input) feedback.textContent = `已处理 ${count} 处，请复核预览。`;
    return result;
  },
);
