(() => {
  const $ = id => document.getElementById(id), body = document.body;
  const CFG = Object.assign({ keepDays: 7 }, window.BOOTH_CONFIG);
  const BUCKET = "photobooth", DAY = 864e5;
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem("booth." + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem("booth." + k, JSON.stringify(v)); return true; } catch { return false; } }
  };
  const set = Object.assign({
    church: "정동교회", dateMode: "auto", day: "", secs: 5, logo: "", cam: ""
  }, store.get("settings", {}));
  const RETURN = 60, MORE = 120; // 완성 화면에서 첫 화면으로 돌아가는 시간(초)
  const VERSION = "v17";
  // [고르는 값, 이름, 설명, 기본 필터, 기본 배경]
  const CUTS = [["strip", "4컷", "인생네컷", "soft", "red"], [2, "2컷", "폴라로이드", "milky", "red"], [4, "4컷", "폴라로이드", "milky", "red"]];

  const S = { cuts: 4, key: "strip", shape: "tall", color: "red", mirror: false, tone: "soft", shots: [], run: 0, session: 0 };
  let logoImg = null, stream = null, video = document.createElement("video"), dir = null, dirOk = false, signedIn = false;
  video.muted = true; video.playsInline = true;
  let toastT; const toast = m => { $("toast").textContent = m; clearTimeout(toastT); toastT = setTimeout(() => $("toast").textContent = "", 6000); };
  const say = (id, text, ok) => { $(id).textContent = text; $(id).className = ok === undefined ? "" : ok ? "ok" : "bad"; };

  // 글꼴이 준비되기 전에 첫 화면이 나오면 글자가 깨져 보이므로 미리 읽어 둡니다
  const fonts = Promise.all([["500 20px 'Booth Sans'", "가A"], ["700 20px 'Booth Sans'", "가A"], ["20px 'Booth Batang'", "가"], ["20px 'Booth Pen'", "가A"], ["20px 'Booth Script'", "Merry Christmas"]].map(([f, t]) => document.fonts.load(f, t).catch(() => {})));
  function show(name) { body.dataset.screen = name; poke(); }

  /* ---------- 카메라 ---------- */
  async function openCam() {
    stream?.getTracks().forEach(t => t.stop()); stream = null;
    if (!navigator.mediaDevices) throw Object.assign(new Error(), { name: "Insecure" });
    const v = { width: { ideal: 1920 }, height: { ideal: 1080 } };
    try { stream = await navigator.mediaDevices.getUserMedia({ video: set.cam ? { ...v, deviceId: { exact: set.cam } } : v }); }
    catch (e) { if (!set.cam || e.name === "NotAllowedError") throw e; set.cam = ""; stream = await navigator.mediaDevices.getUserMedia({ video: v }); }
    video.srcObject = stream; await video.play(); $("testCam").srcObject = stream;
    stream.getVideoTracks()[0].addEventListener("ended", () => { stream = null; });
  }
  const camError = e => ({
    NotAllowedError: "카메라 권한이 막혀 있어요. 주소창 왼쪽의 카메라 아이콘에서 '허용'을 고르고 새로고침하세요.",
    NotFoundError: "카메라를 찾지 못했어요. 노트북의 카메라 덮개나 카메라 켜기 키를 확인하세요.",
    NotReadableError: "다른 프로그램이 카메라를 쓰고 있어요. 줌이나 카메라 앱을 닫고 다시 시도하세요.",
    Insecure: "이 주소에서는 카메라를 쓸 수 없어요. https로 시작하는 주소로 열어 주세요."
  })[e.name] || "카메라를 켜지 못했어요. 새로고침해 보세요.";
  async function testCam() {
    try {
      await openCam();
      const cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === "videoinput");
      const cur = stream.getVideoTracks()[0].getSettings();
      $("camSelect").replaceChildren(...cams.map((d, i) => new Option(d.label || "카메라 " + (i + 1), d.deviceId, false, d.deviceId === cur.deviceId)));
      say("camMsg", `잘 나와요 (${video.videoWidth}×${video.videoHeight})`);
    } catch (e) { say("camMsg", camError(e), false); }
  }

  /* ---------- 노트북 저장 ---------- */
  const idb = () => new Promise((ok, no) => { const r = indexedDB.open("booth", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const kv = async (mode, fn) => { const db = await idb(); return new Promise((ok, no) => { const q = fn(db.transaction("kv", mode).objectStore("kv")); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); };
  const OPT = { mode: "readwrite" };
  function dirText() {
    if (!window.showDirectoryPicker) say("dirMsg", "이 브라우저는 폴더를 고를 수 없어요. 완성된 사진만 '다운로드' 폴더에 저장돼요. 크롬이나 엣지를 쓰면 원본까지 저장돼요.", false);
    else if (dirOk) say("dirMsg", `'${dir.name}' 폴더에 원본과 완성본이 저장돼요.`, true);
    else if (dir) say("dirMsg", `'${dir.name}' 폴더를 다시 허용해야 해요. '부스 열기'를 누르면 물어봐요.`, false);
    else say("dirMsg", "저장할 폴더를 골라 주세요.", false);
    $("pickDir").hidden = !window.showDirectoryPicker;
    $("pickDir").textContent = dir ? "다른 폴더 고르기" : "폴더 고르기";
  }
  async function writeFile(folder, name, blob) {
    const d = await dir.getDirectoryHandle(folder, { create: true });
    const w = await (await d.getFileHandle(name, { create: true })).createWritable();
    await w.write(blob); await w.close();
  }
  function download(name, blob) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }
  const toBlob = (c, q = .92) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("blob")), "image/jpeg", q));
  const nextNo = () => { const n = store.get("no", 0) + 1; store.set("no", n); return String(n).padStart(4, "0"); };
  const day = () => { const d = new Date(); return String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0"); };

  async function saveRaw(no, i, canvas, tag = "") {
    if (!dirOk) return;
    try { await writeFile("원본", `${day()}_${no}_원본${i + 1}${tag}.jpg`, await toBlob(canvas, .95)); }
    catch (e) { console.error(e); toast("원본 사진을 폴더에 저장하지 못했어요."); }
  }
  async function saveFinal(name, blob) {
    if (dirOk) try { await writeFile("완성본", name, blob); return "folder"; } catch (e) { console.error(e); }
    download(name, blob); return "download";
  }

  /* ---------- QR 보관함 ---------- */
  const ready = CFG.supabaseUrl && CFG.supabaseKey;
  const db = ready ? supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, { auth: { storageKey: "booth.auth" } }) : null;
  const site = CFG.siteUrl ? CFG.siteUrl.replace(/\/?$/, "/") : /^https?:$/.test(location.protocol) ? location.origin + location.pathname.replace(/[^/]*$/, "") : "";
  // 로그인이 풀렸는지 그때그때 다시 확인합니다. 인터넷이 느리면 마지막 상태를 씁니다
  async function checkLogin() {
    if (!db) return false;
    const got = await Promise.race([db.auth.getSession().catch(() => null), wait(8000)]);
    if (got?.data?.session) signedIn = true; else if (got && !got.error) signedIn = false;
    return signedIn;
  }
  async function qrState() {
    if (!db) say("qrMsg", "아직 연결하지 않았어요. config.js를 채우면 QR이 켜져요. 지금은 노트북에만 저장돼요.", false);
    else if (!site) say("qrMsg", "QR은 인터넷 주소로 열었을 때만 쓸 수 있어요.", false);
    else {
      await checkLogin();
      say("qrMsg", signedIn ? `연결됐어요. 사진은 ${CFG.keepDays}일 동안 QR로 받을 수 있어요.` : "포토부스 계정으로 로그인하세요.", signedIn);
    }
    $("login").hidden = !db || !site || signedIn; $("wipe").hidden = !signedIn;
  }
  async function login() {
    $("loginBtn").disabled = true;
    try {
      const { error } = await db.auth.signInWithPassword({ email: $("email").value.trim(), password: $("pw").value });
      if (error) say("qrMsg", /invalid/i.test(error.message) ? "이메일이나 비밀번호가 맞지 않아요." : "로그인하지 못했어요. 와이파이를 확인하세요. (" + error.message + ")", false);
      else { $("pw").value = ""; await qrState(); cleanup(); }
    } finally { $("loginBtn").disabled = false; }
  }
  // 보관 기간이 지난 사진 지우기 (링크는 그 전에 저절로 끊깁니다)
  async function cleanup(all = false) {
    if (!signedIn) return 0;
    let n = 0, skip = 0;
    for (let guard = 0; guard < 100; guard++) {
      const { data, error } = await db.storage.from(BUCKET).list("", { limit: 100, offset: skip, sortBy: { column: "created_at", order: "asc" } });
      if (error) throw error;
      const old = data.filter(f => f.id && (all || Date.now() - new Date(f.created_at) > CFG.keepDays * DAY)).map(f => f.name);
      if (!old.length) break;
      const r = await db.storage.from(BUCKET).remove(old); if (r.error) throw r.error;
      if (!r.data.length) throw new Error("지울 권한이 없어요");
      n += old.length;
    }
    return n;
  }
  async function upload(blob) {
    const tag = [S.color, S.key, S.shape].join("-"), id = crypto.randomUUID(), path = id + ".jpg", box = db.storage.from(BUCKET);
    let err;
    for (let i = 0; i < 3; i++) {
      const work = (async () => {
        const up = await box.upload(path, blob, { contentType: "image/jpeg", upsert: false, cacheControl: "3600" });
        if (up.error && !/exist|duplicate/i.test(up.error.message)) throw up.error;
        const s = await box.createSignedUrl(path, CFG.keepDays * 86400); if (s.error) throw s.error;
        return `${site}photo.html?v=${VERSION.slice(1)}&t=${tag}#${id}.${new URL(s.data.signedUrl).searchParams.get("token")}`;
      })();
      try { return await Promise.race([work, wait(20000).then(() => { throw new Error("timeout"); })]); }
      catch (e) { err = e; console.error(e); work.catch(() => {}); await wait(1200 * (i + 1)); }
    }
    throw err;
  }
  function qrSvg(text) { const q = qrcode(0, "L"); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); }

  /* ---------- 준비 화면 ---------- */
  const isoToday = () => { const d = new Date(); return [d.getFullYear(), String(d.getMonth() + 1).padStart(2, "0"), String(d.getDate()).padStart(2, "0")].join("-"); };
  const photoDate = () => (set.dateMode === "fixed" && set.day || isoToday()).replace(/-/g, ".");
  function dateText() {
    const fixed = $("dateMode").value === "fixed"; $("dateRow").hidden = !fixed;
    say("dateMsg", fixed ? "날짜가 바뀌어도 이 날짜로 찍혀요." : `지금은 ${isoToday().replace(/-/g, ".")}로 찍혀요. 자정이 지나면 저절로 바뀌어요.`);
  }
  $("dateMode").onchange = dateText;
  function fillSetup() {
    $("church").value = set.church; $("dateMode").value = set.dateMode; $("date").value = set.day || isoToday(); dateText(); $("secs").value = set.secs;
    $("logoDel").hidden = !set.logo;
  }
  function readSetup() {
    set.church = $("church").value.trim(); set.dateMode = $("dateMode").value; set.day = $("date").value; set.secs = +$("secs").value;
    if (!store.set("settings", set)) toast("설정을 저장하지 못했어요. 새로고침하면 다시 적어야 해요.");
  }
  const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
  async function loadLogo() { logoImg = set.logo ? await loadImg(set.logo).catch(() => null) : null; }

  $("camSelect").onchange = e => { set.cam = e.target.value; testCam(); };
  $("pickDir").onclick = async () => {
    try { dir = await showDirectoryPicker({ id: "booth", mode: "readwrite", startIn: "pictures" }); dirOk = await dir.requestPermission(OPT) === "granted"; await kv("readwrite", s => s.put(dir, "dir")); }
    catch (e) { if (e.name !== "AbortError") toast("그 폴더는 쓸 수 없어요. '사진' 폴더 안에 새 폴더를 만들어 골라 보세요."); }
    dirText();
  };
  $("loginBtn").onclick = login;
  $("pw").onkeydown = e => { if (e.key === "Enter") { e.preventDefault(); login(); } };
  let wipeT = 0;
  $("wipe").onclick = async () => {
    if (Date.now() - wipeT > 5000) { wipeT = Date.now(); $("wipe").textContent = "한 번 더 누르면 모두 지워요"; setTimeout(() => $("wipe").textContent = "올린 QR 사진 모두 지우기", 5000); return; }
    wipeT = 0; $("wipe").textContent = "올린 QR 사진 모두 지우기";
    try { toast(`QR 사진 ${await cleanup(true)}장을 지웠어요. 노트북에 저장된 사진은 그대로예요.`); } catch (e) { toast("지우지 못했어요: " + e.message); }
  };
  $("logoFile").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const url = URL.createObjectURL(f), i = await loadImg(url), k = Math.min(1, 400 / Math.max(i.width, i.height)), c = document.createElement("canvas");
      c.width = i.width * k; c.height = i.height * k; c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
      set.logo = c.toDataURL("image/png"); await loadLogo(); $("logoDel").hidden = false;
    } catch { toast("이 파일은 열 수 없어요. PNG나 JPG 로고를 골라 주세요."); }
  };
  $("logoDel").onclick = () => { set.logo = ""; logoImg = null; $("logoFile").value = ""; $("logoDel").hidden = true; };
  let openT = 0;
  $("setupForm").onsubmit = async e => {
    e.preventDefault(); readSetup();
    if (!stream) { toast("카메라가 켜져야 부스를 열 수 있어요."); return testCam(); }
    if (db && site && !(await checkLogin()) && Date.now() - openT > 15000) {
      openT = Date.now(); qrState(); $("login").scrollIntoView({ block: "center" }); $("pw").focus();
      return toast("아직 QR 로그인을 안 했어요. 비밀번호를 넣고 '로그인'을 눌러 주세요. QR 없이 쓰려면 '부스 열기'를 한 번 더 누르세요.");
    }
    if (dir && !dirOk) { dirOk = await dir.requestPermission(OPT).catch(() => "") === "granted"; dirText(); }
    document.documentElement.requestFullscreen?.().catch(() => {});
    await Promise.race([fonts, wait(8000)]);
    lockScreen(); goHome();
  };
  async function lockScreen() { try { await navigator.wakeLock?.request("screen"); } catch {} }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && body.dataset.screen !== "setup") lockScreen(); });

  /* ---------- 첫 화면 ---------- */
  function doodle(n) {
    const c = document.createElement("canvas"); c.width = 640; c.height = 480; const x = c.getContext("2d");
    const dot = (a, b, r, f) => { x.fillStyle = f; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); };
    x.fillStyle = ["#a9c9d6", "#d8dfc0", "#e9b9a6", "#c4b3d0"][n % 4]; x.fillRect(0, 0, 640, 480);
    x.fillStyle = "#fff"; x.beginPath(); x.ellipse(320, 500, 480, 120, 0, 0, 7); x.fill();
    if (n % 4 === 0) { dot(320, 330, 100, "#fff"); dot(320, 200, 68, "#fff"); dot(298, 188, 7, "#333"); dot(342, 188, 7, "#333"); x.fillStyle = "#e07b39"; x.beginPath(); x.moveTo(318, 202); x.lineTo(370, 212); x.lineTo(318, 216); x.fill(); x.fillStyle = "#a52c3b"; x.fillRect(262, 246, 116, 24); x.fillRect(344, 256, 26, 74); }
    if (n % 4 === 1) { x.fillStyle = "#2f6148"; for (const [y, w] of [[110, 80], [180, 120], [255, 165]]) { x.beginPath(); x.moveTo(320, y - 30); x.lineTo(320 + w, y + 120); x.lineTo(320 - w, y + 120); x.fill(); } x.fillStyle = "#6b4630"; x.fillRect(298, 375, 44, 50); Frames.star(x, 320, 82, 42, "#e3bf7a"); for (const [a, b] of [[300, 190], [350, 240], [270, 280], [335, 320], [400, 345], [240, 350]]) dot(a, b, 11, "#c43a48"); }
    if (n % 4 === 2) { x.fillStyle = "#fffaf0"; for (const [a, h] of [[210, 170], [300, 230], [390, 150]]) { x.fillStyle = "#fffaf0"; x.fillRect(a, 410 - h, 54, h); x.fillStyle = "#f2a53a"; x.beginPath(); x.ellipse(a + 27, 385 - h, 13, 27, 0, 0, 7); x.fill(); } Frames.snowfall(x, 320, 436, .8, "#d59aa0"); }
    if (n % 4 === 3) { x.fillStyle = "#8c1c2c"; x.fillRect(210, 210, 220, 200); x.fillStyle = "#e3bf7a"; x.fillRect(300, 210, 40, 200); x.fillRect(196, 180, 248, 42); x.lineWidth = 18; x.strokeStyle = "#e3bf7a"; x.beginPath(); x.ellipse(278, 150, 42, 24, .5, 0, 7); x.ellipse(362, 150, 42, 24, -.5, 0, 7); x.stroke(); }
    return c;
  }
  function samples() {
    shownDate = photoDate();
    const d = [0, 1, 2, 3].map(doodle), mk = (cuts, shape, color, from) => Frames.compose(Frames.layout(cuts, shape), Array.from({ length: 4 }, (_, i) => d[(i + from) % 4]), { color, text: text(), logo: logoImg, tone: "none", scale: .36 });
    $("samples").replaceChildren(mk("strip", "tall", "red", 0), mk(4, "tall", "green", 1), mk(2, "land", "white", 2));
  }
  const text = () => ({ church: set.church, date: photoDate() });
  function goHome() {
    S.run++; S.session++; stopLive(); S.shots = []; Object.assign(S, { cuts: 4, key: "strip", shape: "tall", color: "red", mirror: false, tone: "soft" });
    $("churchName").textContent = set.church || "포토부스"; samples(); show("home");
  }
  // 첫 화면 가랜드와 눈
  function decorate() {
    const g = $("garland"), w = innerWidth, k = Math.min(2, devicePixelRatio || 1); g.width = w * k; g.height = innerHeight * .24 * k; const x = g.getContext("2d"); x.scale(k, k);
    Frames.garland(x, w, innerHeight * .055, innerHeight * .05, Math.max(.7, w / 1700), 9);
    for (const id of ["decoPreview", "resultPreview"]) { const b = document.createElement("canvas"); b.width = 900; b.height = 1000; Frames.backdrop(b.getContext("2d"), 900, 1000); $(id).style.backgroundImage = `url(${b.toDataURL("image/jpeg", .85)})`; }
    const s = $("snow"); s.width = w; s.height = innerHeight; drawSnow();
  }
  const flakes = Array.from({ length: 90 }, () => ({ x: Math.random(), y: Math.random(), r: 1.2 + Math.random() * 3.4, v: .02 + Math.random() * .035, p: Math.random() * 6 }));
  function drawSnow(t = 0) { const s = $("snow"), x = s.getContext("2d"); x.clearRect(0, 0, s.width, s.height); x.fillStyle = "rgba(255,255,255,.8)"; 
    // 글자와 겹치면 획이 깨져 보이므로 글 근처에서는 눈을 흐려지게
    const b = document.querySelector(".hometext").getBoundingClientRect();
    for (const f of flakes) {
      const a = (f.x + Math.sin(t / 2600 + f.p) * .012) * s.width, y = ((f.y + t / 1000 * f.v) % 1.04 - .02) * s.height;
      const far = Math.max(b.left - a, a - b.right, b.top - y, y - b.bottom);
      x.globalAlpha = Math.min(1, Math.max(0, (far - 8) / 50)); x.beginPath(); x.arc(a, y, f.r, 0, 7); x.fill();
    }
    x.globalAlpha = 1;
  }
  if (!matchMedia("(prefers-reduced-motion:reduce)").matches) (function fall(t) { requestAnimationFrame(fall); if (body.dataset.screen === "home") drawSnow(t); })(0);
  addEventListener("resize", decorate);
  // 자정이 지나면 첫 화면 견본의 날짜도 바꾸기
  let shownDate = ""; setInterval(() => { if (body.dataset.screen === "home" && shownDate !== photoDate()) samples(); }, 30000);
  $("start").onclick = () => { drawPick(); show("pick"); audio(); };
  let holdT; const hold = $("churchName");
  hold.onpointerdown = () => holdT = setTimeout(() => { document.exitFullscreen?.().catch(() => {}); fillSetup(); show("setup"); testCam(); dirText(); qrState(); }, 3000);
  hold.onpointerup = hold.onpointerleave = hold.onpointercancel = () => clearTimeout(holdT);
  document.querySelectorAll("[data-home]").forEach(b => b.onclick = goHome);

  /* ---------- 고르기 ---------- */
  function radios(box, name, items, cur, on) {
    box.querySelectorAll(".opt").forEach(x => x.remove());
    for (const [v, html, cls] of items) {
      const l = document.createElement("label"); l.className = "opt " + (cls || ""); l.innerHTML = `<input type="radio" name="${name}" value="${v}">` + html;
      const i = l.firstChild; i.checked = String(v) === String(cur); i.onchange = () => on(v); box.append(l);
    }
  }
  function drawPick() {
    radios($("cuts"), "cuts", CUTS.map(([k, n, info]) => [k, `${Frames.icon(Frames.layout(k, "tall"))}<b>${n}</b><span>${info}</span>`, k === "strip" ? "" : "pol"]), S.key, v => { S.key = v; if (!Frames.shapesFor(v).includes(S.shape)) S.shape = "tall"; drawShapes(); });
    drawShapes();
  }
  function drawShapes() { radios($("shapes"), "shapes", Frames.shapesFor(S.key).map(k => [k, `${Frames.icon(Frames.layout(S.key, k))}<b>${Frames.SHAPES[k]}</b><span>${{ tall: "휴대폰에 딱", wtall: "두 장씩 두 줄", land: "네다섯 명", wide: "한 줄로 길게" }[k]}</span>`, S.key === "strip" ? "" : "pol"]), S.shape, v => S.shape = v); }
  $("toShoot").onclick = () => { S.L = Frames.layout(S.key, S.shape); S.cuts = S.L.cuts; [, , , S.tone, S.color] = CUTS.find(c => c[0] === S.key); S.shots = []; S.no = nextNo(); S.text = text(); S.takes = 0; prepShoot(null); };

  /* ---------- 찍기 ---------- */
  let ac; const audio = () => { try { ac ||= new AudioContext(); ac.resume(); } catch {} };
  function beep(f, d = .09, v = .18) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.value = f; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(g).connect(ac.destination); o.start(); o.stop(t + d); }
  function click() { if (!ac) return; const n = ac.sampleRate * .09, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / n * 7); const s = ac.createBufferSource(), g = ac.createGain(); g.gain.value = .35; s.buffer = b; s.connect(g).connect(ac.destination); s.start(); }

  let liveOn = 0;
  function startLive() {
    const s = S.L.slots[0], c = $("live"), id = ++liveOn, a = s.w / s.h;
    const k = Math.min(1100 / a, 760); c.height = Math.round(k); c.width = Math.round(k * a);
    const ctx = c.getContext("2d");
    let next = 0;
    (function tick(t) {
      if (id !== liveOn) return; requestAnimationFrame(tick);
      if (t < next || !video.videoWidth) return; const t0 = performance.now();
      Look.draw(ctx, video, video.videoWidth, video.videoHeight, c.width, c.height, { tone: S.tone });
      const cost = performance.now() - t0; next = t + Math.max(28, cost * 1.6);
    })(performance.now());
  }
  const stopLive = () => { liveOn++; };
  // only: 다시 찍을 사진 번호. null이면 처음부터 모두
  async function prepShoot(only) {
    const run = ++S.run; S.only = only; if (only === null) S.shots = [];
    $("shoot").classList.remove("running"); $("count").textContent = ""; $("go").disabled = true; $("go").textContent = "촬영 시작"; $("shootMsg").textContent = "카메라를 켜는 중이에요.";
    drawFilm(); show("shoot");
    try { if (!stream?.active) await openCam(); } catch (e) { if (run === S.run) { $("shootMsg").textContent = camError(e); $("go").textContent = "다시 시도"; $("go").disabled = false; } return; }
    if (run !== S.run) return;
    startLive(); $("go").disabled = false; $("go").focus();
    $("shootMsg").textContent = only === null ? `화면 안에 모두 들어오면 '촬영 시작'을 누르세요. ${set.secs}초마다 한 장씩, 모두 ${S.cuts}장 찍어요.` : `${only + 1}번째 사진을 다시 찍어요.`;
  }
  function thumb(shot, h = 140) { const s = S.L.slots[0], c = document.createElement("canvas"); c.height = h; c.width = Math.round(h * s.w / s.h); Look.draw(c.getContext("2d"), shot, shot.width, shot.height, c.width, c.height, { tone: S.tone }); return c; }
  function drawFilm(now = -1) {
    const s = S.L.slots[0]; $("film").style.setProperty("--a", s.w / s.h);
    $("film").replaceChildren(...S.L.slots.map((_, i) => { if (S.shots[i] && i !== now) return thumb(S.shots[i]); const d = document.createElement("div"); d.textContent = i + 1; if (i === now) d.className = "now"; return d; }));
  }
  async function shoot() {
    if (!stream?.active) return prepShoot(S.only);
    const run = ++S.run, alive = () => run === S.run, list = S.only === null ? S.L.slots.map((_, i) => i) : [S.only];
    audio(); $("shoot").classList.add("running");
    const saves = [];
    for (const i of list) {
      drawFilm(i); $("shootMsg").textContent = "위쪽 카메라를 보세요";
      for (let n = set.secs; n > 0; n--) { $("count").textContent = n; beep(n === 1 ? 990 : 660); poke(); await wait(1000); if (!alive()) return; }
      if (!stream?.active) return prepShoot(S.only);
      $("count").textContent = "";
      const c = document.createElement("canvas"); c.width = video.videoWidth; c.height = video.videoHeight; c.getContext("2d").drawImage(video, 0, 0);
      $("flash").classList.remove("on"); void $("flash").offsetWidth; $("flash").classList.add("on"); click();
      S.shots[i] = c; saves.push(saveRaw(S.no, i, c, S.takes ? "_다시" + S.takes : ""));
      $("shootMsg").textContent = i === list.at(-1) ? "다 찍었어요!" : "좋아요! 다음 포즈";
      drawFilm(); await wait(900); if (!alive()) return;
    }
    stopLive(); S.takes++; drawDeco(); show("deco");
  }
  $("go").onclick = shoot;
  $("shootBack").onclick = () => { S.run++; stopLive(); if (S.shots.length === S.cuts && S.only !== null) { drawDeco(); show("deco"); } else { drawPick(); show("pick"); } };

  /* ---------- 꾸미기 ---------- */
  const make = scale => Frames.compose(S.L, S.shots, { color: S.color, text: S.text, logo: logoImg, tone: S.tone, mirror: S.mirror, scale });
  const preview = () => $("decoPreview").replaceChildren(make(Math.min(1, 1400 / Math.max(S.L.W, S.L.H))));
  function drawDeco() {
    const pal = Frames.colors(S.L);
    radios($("colors"), "color", Object.entries(pal).map(([k, p]) => [k, `<i class="sw" style="background:${p.sw}"></i><span>${p.name}</span>`]), S.color, v => { S.color = v; preview(); });
    radios($("softs"), "soft", (S.L.kind === "clean" ? [["soft", "뽀용하게"], ["fresh", "맑은 생기"], ["warm", "포근한 온기"], ["none", "필터 없이"]] : [["cream", "크림 필름"], ["milky", "밀키 필름"], ["clear", "맑은 필름"], ["fresh", "맑은 생기"], ["warm", "포근한 온기"], ["none", "필터 없이"]]).map(([k, n]) => [k, `<span>${n}</span>`]), S.tone, v => { S.tone = v; preview(); });
    radios($("mirrors"), "mirror", [[false, "<span>보통</span>"], [true, "<span>거울처럼 반전</span>"]], S.mirror, v => { S.mirror = v; preview(); });
    $("retakes").querySelectorAll("button").forEach(b => b.remove());
    S.shots.forEach((s, i) => { const b = document.createElement("button"); b.type = "button"; b.ariaLabel = `${i + 1}번째 사진 다시 찍기`; b.append(thumb(s, 120)); b.onclick = () => prepShoot(i); $("retakes").append(b); });
    $("done").disabled = false; $("done").textContent = "완성하기"; preview();
  }
  $("again").onclick = () => prepShoot(null);

  /* ---------- 완성 ---------- */
  let finalBlob, leftT;
  async function finish() {
    if ($("done").disabled) return;
    $("done").disabled = true; $("done").textContent = "만드는 중"; await wait(30);
    const me = S.session, no = S.no, final = make(Math.min(1, 3000 / Math.max(S.L.W, S.L.H)));
    finalBlob = await toBlob(final);
    const where = saveFinal(`${day()}_${no}_${S.cuts}컷.jpg`, finalBlob);
    $("resultPreview").replaceChildren(final); $("resNo").textContent = `사진 번호 ${no}`;
    show("result"); sendQr(me);
    if (await where === "download" && dirOk) toast("고른 폴더에 저장하지 못해 '다운로드' 폴더에 저장했어요.");
  }
  async function sendQr(me) {
    const blob = finalBlob; $("qr").replaceChildren(); $("retry").hidden = true; clearInterval(leftT); $("left").textContent = "";
    const only = (msg, retry) => { $("resTitle").textContent = "사진은 노트북에 저장했어요"; $("resMsg").textContent = msg; $("retry").hidden = !retry; countdown(RETURN); };
    if (!db || !site) return only("사진 번호를 기억해 두세요.");
    $("resTitle").textContent = "거의 다 됐어요"; $("resMsg").textContent = "QR 코드를 만드는 중이에요.";
    if (!(await checkLogin())) { if (me === S.session) only("QR 로그인이 안 되어 있어요. 준비 화면에서 로그인하면 QR이 나와요. 사진 번호를 기억해 두세요.", true); return; }
    if (me !== S.session) return;
    try {
      const url = await upload(blob); if (me !== S.session) return;
      $("qr").innerHTML = qrSvg(url); $("qr").dataset.url = url; $("resTitle").textContent = "휴대폰으로 받아 가세요";
      $("resMsg").textContent = `카메라로 QR을 비추세요. ${CFG.keepDays}일 동안 받을 수 있어요.`;
    } catch (e) {
      if (me !== S.session) return;
      const code = e?.statusCode || e?.status || "", net = !code || e.message === "timeout";
      return only(net ? "인터넷이 불안해서 QR을 만들지 못했어요. 다시 만들거나, 사진 번호를 기억해 두세요." : `QR 보관함에 올리지 못했어요 (오류 ${code}). 다시 만들거나, 사진 번호를 기억해 두세요.`, true);
    }
    countdown(RETURN);
  }
  function countdown(sec) {
    clearInterval(leftT); let n = sec; const tick = () => { if (body.dataset.screen !== "result") return clearInterval(leftT); $("left").textContent = `${n}초 뒤에 첫 화면으로 돌아가요.`; if (n-- <= 0) { clearInterval(leftT); goHome(); } };
    tick(); leftT = setInterval(tick, 1000);
  }
  $("done").onclick = finish; $("retry").onclick = () => sendQr(S.session); $("more").onclick = () => countdown(MORE);

  /* ---------- 아무도 없을 때 ---------- */
  let idleT;
  function poke() {
    clearTimeout(idleT); const at = body.dataset.screen;
    if (at === "pick" || at === "shoot") idleT = setTimeout(goHome, 90000);
    if (at === "deco") idleT = setTimeout(finish, 120000); // 그냥 가셔도 사진은 저장
  }
  for (const e of ["pointerdown", "pointermove", "keydown"]) addEventListener(e, poke, { passive: true });
  addEventListener("contextmenu", e => { if (body.dataset.screen !== "setup") e.preventDefault(); });
  addEventListener("dragstart", e => e.preventDefault());

  /* ---------- 시작 ---------- */
  document.querySelectorAll(".days").forEach(e => e.textContent = CFG.keepDays);
  (async () => {
    $("ver").textContent = VERSION; fillSetup(); decorate(); show("setup"); testCam(); fonts.then(() => { if (body.dataset.screen === "home") samples(); });
    try { dir = await kv("readonly", s => s.get("dir")) || null; dirOk = !!dir && await dir.queryPermission(OPT) === "granted"; } catch {}
    dirText(); await loadLogo(); await qrState(); cleanup().catch(console.error); setInterval(() => cleanup().catch(console.error), DAY / 4);
  })();
})();
