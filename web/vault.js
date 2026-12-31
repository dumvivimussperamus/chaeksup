// Use independent derivations for the opaque document ID and the local encryption key.
async function forestVault(code) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(code)) throw Error("invalid-key");
  const enc = new TextEncoder();
  const derive = (purpose) =>
    crypto.subtle.digest("SHA-256", enc.encode(purpose + code));
  const id = Array.from(new Uint8Array(await derive("forest-path:")), (v) =>
    v.toString(16).padStart(2, "0"),
  ).join("");
  const secret = await crypto.subtle.importKey(
    "raw",
    await derive("forest-seal:"),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  // 동기화 서버: 빌드할 때 cloud/config.json의 firebaseProject가 들어간다.
  const project = typeof FIREBASE_PROJECT === "string" ? FIREBASE_PROJECT : "";
  if (!project) throw Error("no-server");
  const url = "https://firestore.googleapis.com/v1/projects/" + project + "/databases/(default)/documents/vaults/" + id;
  const options = (iv, rev) => ({
    name: "AES-GCM",
    iv,
    additionalData: enc.encode(`forest-v1:${id}:${rev}`),
  });
  async function request(suffix, body) {
    const controller = new AbortController(),
      timer = setTimeout(() => controller.abort(), 16000);
    try {
      let resp = await fetch(url + suffix, {
        method: body ? "PATCH" : "GET",
        cache: "no-store",
        redirect: "error",
        referrerPolicy: "no-referrer",
        signal: controller.signal,
        ...(body
          ? {
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(body),
            }
          : {}),
      });
      if (resp.status === 404 && !body) return null;
      if (!resp.ok)
        throw Error(
          [409, 412].includes(resp.status) ? "stale" : "http-" + resp.status,
        );
      return await resp.json();
    } finally {
      clearTimeout(timer);
    }
  }
  // 기록을 gzip으로 줄인 뒤 암호화한다(서버 한도 안에 더 많이 담기). 예전 압축 안 한 기록도 그대로 읽는다.
  const gz = async (bytes, Stream) =>
    new Uint8Array(
      await new Response(
        new Blob([bytes]).stream().pipeThrough(new Stream("gzip")),
      ).arrayBuffer(),
    );
  async function seal(data, rev) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    let raw = enc.encode(JSON.stringify(data));
    if (typeof CompressionStream === "function")
      raw = await gz(raw, CompressionStream);
    const encrypted = await crypto.subtle.encrypt(
      options(iv, rev),
      secret,
      raw,
    );
    const result = new Uint8Array(iv.length + encrypted.byteLength);
    result.set(iv);
    result.set(new Uint8Array(encrypted), 12);
    let s = "";
    for (let i = 0; i < result.length; i += 16384)
      s += String.fromCharCode(...result.subarray(i, i + 16384));
    const sealed = btoa(s);
    if (sealed.length > 950000) throw Error("too-large");
    return sealed;
  }
  async function read() {
    const doc = await request("");
    if (!doc) return { rev: 0, data: null };
    let rev = Number(doc.fields.rev.integerValue);
    if (!Number.isSafeInteger(rev) || rev < 1) throw Error("invalid-data");
    try {
      const blob = Uint8Array.from(atob(doc.fields.sealed.stringValue), (c) =>
        c.charCodeAt(0),
      );
      const raw = await crypto.subtle.decrypt(
        options(blob.slice(0, 12), rev),
        secret,
        blob.slice(12),
      );
      let bytes = new Uint8Array(raw);
      if (bytes[0] === 0x1f && bytes[1] === 0x8b)
        bytes = await gz(bytes, DecompressionStream);
      return {
        rev,
        stamp: doc.updateTime,
        data: JSON.parse(new TextDecoder().decode(bytes)),
      };
    } catch {
      throw Error("invalid-data");
    }
  }
  async function write(previous, data) {
    const rev = previous.rev + 1,
      sealed = await seal(data, rev);
    let cond = previous.stamp
      ? "updateTime=" + encodeURIComponent(previous.stamp)
      : "exists=false";
    const doc = await request("?currentDocument." + cond, {
      fields: {
        rev: { integerValue: String(rev) },
        sealed: { stringValue: sealed },
      },
    });
    if (Number(doc.fields.rev.integerValue) !== rev) throw Error("stale");
    return { rev, stamp: doc.updateTime };
  }
  return { read, write };
}
