const digits = "零壹贰叁肆伍陆柒捌玖";

export function uppercase(cents) {
  const yuan = String(cents / 100n);
  let text = "",
    zero = false,
    group = false;
  for (let i = 0; i < yuan.length; i++) {
    const power = yuan.length - i - 1;
    const digit = Number(yuan[i]);
    if (digit) {
      if (zero && text) text += "零";
      text += digits[digit] + ["", "拾", "佰", "仟"][power % 4];
      group = true;
    }
    zero = !digit;
    if (power % 4 === 0) {
      if (group) text += ["", "万", "亿", "万亿"][power / 4];
      group = false;
    }
  }
  const jiao = Number((cents / 10n) % 10n);
  const fen = Number(cents % 10n);
  return (
    (text || "零") +
    "元" +
    (jiao ? digits[jiao] + "角" : fen && text ? "零" : "") +
    (fen ? digits[fen] + "分" : "整")
  );
}

function hundredths(value) {
  const [whole, fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(2, "0"));
}

export function calculate(input, rate, inclusive) {
  if (!/^\d{1,3}(?:\.\d{1,2})?$/.test(rate) || Number(rate) > 100)
    throw Error("请输入 0 至 100 的税率，最多两位小数。");
  const points = hundredths(rate);
  let net = 0n,
    gross = 0n,
    count = 0;
  for (const [index, line] of input.split("\n").entries()) {
    const value = line.trim();
    if (!value) continue;
    if (!/^(?:\d{1,10}|\d{1,3}(?:,\d{3}){1,2}|\d(?:,\d{3}){3})(?:\.\d{1,2})?$/.test(value))
      throw Error(
        `第 ${index + 1} 行金额有误，请输入非负金额，整数最多 10 位，小数最多 2 位。`,
      );
    const amount = hundredths(value.replaceAll(",", ""));
    // Round each invoice to cents before adding it to the subtotal.
    const divisor = inclusive ? 10000n + points : 10000n;
    const factor = inclusive ? 10000n : 10000n + points;
    const converted = (amount * factor + divisor / 2n) / divisor;
    net += inclusive ? converted : amount;
    gross += inclusive ? amount : converted;
    count++;
  }
  if (gross >= 10n ** 18n) throw Error("合计金额过大，请分批计算。");
  return { count, net, gross, tax: gross - net };
}

export function money(cents) {
  return (
    (cents / 100n).toLocaleString("zh-CN") +
    "." +
    String(cents % 100n).padStart(2, "0")
  );
}
