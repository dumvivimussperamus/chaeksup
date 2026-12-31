// 금고: gzip 압축 후 암호화, 예전(압축 안 한) 기록도 읽기. 서버는 메모리로 흉내 낸다.
const test = require("node:test"),
  assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path");
const forestVault = new Function('const FIREBASE_PROJECT = "test-project";\n' + fs.readFileSync(path.join(__dirname, "../web/vault.js"), "utf8") + "\nreturn forestVault;")();
const CODE = "A".repeat(43);
function fakeServer() {
  let doc = null,
    n = 0;
  global.fetch = async (url, o = {}) => {
    if (o.method === "PATCH") {
      const body = JSON.parse(o.body);
      doc = { fields: body.fields, updateTime: "t" + ++n };
      return { ok: true, status: 200, json: async () => doc };
    }
    return doc ? { ok: true, status: 200, json: async () => doc } : { ok: false, status: 404 };
  };
  return () => doc;
}
test("금고: 압축해 저장하고 다시 읽으면 같은 기록", async () => {
  const peek = fakeServer(),
    v = await forestVault(CODE),
    data = { books: Array.from({ length: 800 }, (_, i) => ({ id: i, title: "시리즈 책 " + i, loc: [{ branch: 0, status: 1, room: "꿈나무자료실", code: "아동 813.8-" + i }] })) },
    w = await v.write({ rev: 0 }, data),
    r = await v.read();
  assert.equal(r.rev, w.rev);
  assert.deepEqual(r.data, data);
  // 압축 덕분에 원래 JSON보다 훨씬 작다.
  assert.ok(peek().fields.sealed.stringValue.length < JSON.stringify(data).length / 3);
});
test("금고: 압축 안 한 예전 기록도 읽는다", async () => {
  fakeServer();
  const keep = global.CompressionStream;
  global.CompressionStream = undefined;
  try {
    const v = await forestVault(CODE);
    await v.write({ rev: 0 }, { books: [{ id: 0, title: "예전 책" }] });
  } finally {
    global.CompressionStream = keep;
  }
  const r = await (await forestVault(CODE)).read();
  assert.equal(r.data.books[0].title, "예전 책");
});

test("금고: 동기화 서버가 없으면 no-server", async () => {
  const bare = new Function('const FIREBASE_PROJECT = "";\n' + fs.readFileSync(path.join(__dirname, "../web/vault.js"), "utf8") + "\nreturn forestVault;")();
  await assert.rejects(() => bare(CODE), /no-server/);
});
