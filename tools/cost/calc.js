// 金额以分、百分数以万分之一个百分点为单位。
const scale = 1000000n;
function fixed(value, digits = 2) {
  const match = /^(-?)(\d{1,20}|\d{1,3}(?:,\d{3}){1,5})(?:\.(\d+))?$/.exec(
    value.trim().replace(/%$/, digits === 4 ? "" : "%"),
  );
  if (!match || (match[3]?.length || 0) > digits)
    throw Error("请输入有效数字，最多 " + digits + " 位小数");
  return BigInt(
    match[1] +
      match[2].replaceAll(",", "") +
      (match[3] || "").padEnd(digits, "0"),
  );
}
function rate(value) {
  const r = fixed(value, 4);
  if (r < 0n || r > scale) throw Error("比例范围为 0–100%");
  return r;
}
function round(n, d) {
  if (d < 0n) return round(-n, -d);
  return n < 0n ? -round(-n, d) : (n + d / 2n) / d;
}
function vat(input, fallback, grossMode) {
  let net = 0n,
    tax = 0n;
  const rows = [];
  input.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    try {
      const fields = line.trim().split(/\s+/);
      if (fields.length > 2) throw Error("仅支持金额和税率两列");
      const amount = fixed(fields[0]),
        r = rate(fields[1] ?? fallback);
      const base = grossMode ? round(amount * scale, scale + r) : amount;
      const duty = grossMode ? amount - base : round(base * r, scale);
      rows.push([base, duty, base + duty]);
      net += base;
      tax += duty;
    } catch (e) {
      throw Error("第 " + (i + 1) + " 行：" + e.message);
    }
  });
  if (!rows.length) throw Error("请输入金额");
  return {
    rows,
    net,
    tax,
    gross: net + tax,
    effective: net ? round(tax * 10000n, net) : null,
  };
}
function estimate(price, discount, safe, policy, duty) {
  const base = fixed(price);
  if (base < 0n) throw Error("基准价不能为负");
  const reduced = round(base * (scale - rate(discount)), scale);
  const safety = round(reduced * rate(safe), scale);
  const fee = round(reduced * rate(policy), scale);
  const subtotal = reduced + safety + fee;
  const tax = round(subtotal * rate(duty), scale);
  return [base - reduced, reduced, safety, fee, tax, subtotal + tax];
}
const day = 86400000;
function parseDate(s) {
  const time = Date.parse(s + "T00:00:00Z");
  if (
    !Number.isFinite(time) ||
    s < "0001" ||
    new Date(time).toISOString().slice(0, 10) !== s
  )
    throw Error("请选择有效日期");
  return time;
}
function schedule(start, end, delay, amount, monthly) {
  const a = parseDate(start),
    b = parseDate(end);
  if (a > b) throw Error("结束日期不能早于开始日期");
  if (!/^\d{1,7}$/.test(delay)) throw Error("顺延天数须为非负整数（最多七位）");
  const finish = new Date(b + Number(delay) * day);
  if (finish.getUTCFullYear() > 9999) throw Error("顺延日期超出范围");
  const days = BigInt((b - a) / day + 1);
  const periods = monthly
    ? BigInt(
        (+end.slice(0, 4) - +start.slice(0, 4)) * 12 +
          +end.slice(5, 7) -
          +start.slice(5, 7) +
          1,
      )
    : days;
  const total = fixed(amount);
  return {
    days,
    finish: finish.toISOString().slice(0, 10),
    periods,
    each: total / periods,
    extra: total % periods,
  };
}
if (typeof module !== "undefined")
  module.exports = { vat, estimate, schedule, fixed };
