// Match complete numbers before considering shorter sequences within them.
const rules = [
  ["邮箱", /[a-z0-9._%+-]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi],
  ["银行卡号", /(?<!\d)\d{4}(?:[ -]\d{4}){3}(?:[ -]\d{1,3})?(?!\d)/g],
  [
    "身份证号",
    /(?<!\d)\d{6}[ -]?(?:(?:19|20)\d{6}[ -]?\d{3}[\dXx]|\d{6}[ -]?\d{3})(?!\d|[ -]\d{1,4}(?!\d))/g,
  ],
  ["银行卡号", /(?<!\d)\d{16,19}(?!\d)/g],
  ["手机号", /(?<!\d)(?:\+?86[ -]?)?1[3-9]\d[ -]?\d{4}[ -]?\d{4}(?!\d)/g],
  [
    "住址",
    /(?:通讯地址|联系地址|家庭地址|居住地址|现居地|居住地|现住址|住址|地址|家住|现居)[ \t]*[：:]?[ \t]*[^\r\n;；|｜]+/g,
  ],
  [
    "住址",
    /[\u4e00-\u9fff]{2,8}(?:省|市|自治区)[^\r\n;；|｜]{1,40}?(?:路|街|巷|小区|村|大道)[^\r\n;；|｜]*/g,
  ],
];

export function redact(input, erase) {
  let count = 0;
  // Normalize full-width digits for matching.
  let result = input.replace(/[０-９]/g, (d) =>
    String(d.charCodeAt(0) - 65296),
  );
  for (const [label, pattern] of rules) {
    result = result.replace(pattern, () => {
      count++;
      return erase ? "" : `【${label}】`;
    });
  }
  return { result, count };
}
