// 뽀용 필터(피부결 정리 + 화사하게)와 폴라로이드용 필름 톤 3가지, 맑은 생기, 포근한 온기. WebGL로 실시간 처리.
window.Look = (() => {
  const canvas = document.createElement("canvas");
  let gl = null, u = {}, tex;
  const VS = `attribute vec2 p; varying vec2 v; void main(){ v=p*.5+.5; gl_Position=vec4(p,0.,1.); }`;
  const FS = `precision highp float;
  varying vec2 v; uniform sampler2D t; uniform vec4 crop; uniform vec2 src; uniform float tone, seed; uniform vec3 gain;
  float skin(vec3 c){
    float cb=.5-.169*c.r-.331*c.g+.5*c.b, cr=.5+.5*c.r-.419*c.g-.081*c.b;
    return smoothstep(.36,.42,cb)*(1.-smoothstep(.52,.56,cb))*smoothstep(.505,.54,cr)*(1.-smoothstep(.68,.74,cr));
  }
  float hash(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453); }
  void main(){
    vec2 q=vec2(v.x,1.-v.y), uv=crop.xy+q*crop.zw;
    vec3 o=texture2D(t,uv).rgb, c=o, g=vec3(0.), s=o, near=vec3(0.), mean=o; float face=0.;
    if(tone>.5){
      float w=1., R=src.x*.0072;
      for(int i=1;i<=28;i++){
        float f=float(i), a=f*2.39996, r=R*sqrt(f/28.);
        vec2 d=vec2(cos(a),sin(a))/src;
        vec3 k=texture2D(t,uv+d*r).rgb; vec3 e=k-o;
        float z=exp(-dot(e,e)*85.); s+=k*z; w+=z; mean+=k;
        if(i>16){ vec3 b=texture2D(t,uv+d*r*4.5).rgb; float y=skin(b); g+=b/12.; near+=b*y; face+=y; }
      }
      s/=w; mean/=29.;
      c=mix(o,s+(o-s)*.12,.25+.65*skin(o));
      c*=gain; c=min(c,vec3(1.))-max(c-.86,vec3(0.))*.12; g=min(g*gain,vec3(1.));
      c=pow(clamp(c,0.,1.),vec3(.86));
      c=1.-(1.-c)*(1.-g*g*.16);
      float l=dot(c,vec3(.3,.59,.11));
      c=mix(vec3(l),c,1.04)*vec3(1.012,1.,1.004);
    }
    if(tone>5.5){          // 포근한 온기: 흰색은 살짝 크림빛, 피부는 복숭앗빛, 그림자는 따뜻한 갈색. 노랗지 않게 초록을 조금 뺌
      float l=dot(c,vec3(.3,.59,.11)), hi=smoothstep(.15,.85,l);
      c=mix(vec3(l),c,.95); c=clamp(c,0.,1.); c=mix(c,c*c*(3.-2.*c),.24);
      c*=mix(vec3(1.05,.985,.9),vec3(.992,.962,.918),hi); c+=vec3(.016,.007,.0)*(1.-hi);
      c+=vec3(.01,-.002,.008)*skin(o);
    } else if(tone>4.5){   // 맑은 생기: 노란 기 없이 선명하게, 피부는 적당히, 입술만 살짝 밝게
      float l=dot(c,vec3(.3,.59,.11)), sk=skin(o);
      vec3 fine=o-s; c+=fine*smoothstep(.012,.06,length(fine))*mix(.6,.12,sk);  // 잡티 같은 작은 노이즈는 선명하게 만들지 않음
      c=mix(vec3(l),c,1.05); c=mix(c,clamp(c,0.,1.)*clamp(c,0.,1.)*(3.-2.*clamp(c,0.,1.)),.18); c*=vec3(.996,1.,1.012);
      // 주변 피부보다 분홍빛이 도는 곳을 입술로 봅니다. 조명 색을 뺀 값으로 비교합니다
      vec3 n=near/max(face,.001)*gain, m=mix(mean,s,.25)*gain;
      float pink=(m.r+m.b-2.*m.g)/max(m.r+m.g+m.b,.1)-(n.r+n.b-2.*n.g)/max(n.r+n.g+n.b,.1), red=(m.r-m.g)/max(m.r,.05);
      float lip=smoothstep(.012,.046,pink)*smoothstep(3.,7.,face)*smoothstep(.12,.2,red)*(1.-smoothstep(.62,.8,red))*smoothstep(.5,.72,m.r/max(n.r,.05));
      // 어두운 입술은 밝히고, 옅은 입술은 혈색을 더합니다
      vec3 up=1.-(1.-c)*(1.-vec3(.2,.1,.12)*(1.-l)); float y=dot(up,vec3(.3,.59,.11)); up=mix(vec3(y),up,1.36)+vec3(.012,.0,.006);
      c=mix(c,up,lip*.85);
    } else if(tone>1.5){
      float l=dot(c,vec3(.3,.59,.11)), hi=smoothstep(.35,1.,l);
      if(tone<2.5){        // 맑은 필름: 하얀색은 하얗게, 그림자만 살짝 청록
        c=mix(vec3(l),c,.96); c=mix(c,c*c*(3.-2.*c),.22);
        c=mix(vec3(.028,.036,.042),vec3(1.),c); c*=mix(vec3(.985,1.,1.015),vec3(1.008,1.,1.006),hi);
      } else if(tone<3.5){ // 크림 필름: 짙은 갈색 그림자, 부드러운 크림빛 흰색, 낮은 채도
        c=mix(vec3(l),c,.76); c=pow(clamp(c,0.,1.),vec3(.8)); c=mix(c,c*c*(3.-2.*c),.36);
        c=mix(vec3(.052,.043,.036),vec3(.955,.93,.9),c); c+=vec3(.012,-.004,.004)*skin(o);
      } else {             // 밀키 필름: 검정을 띄우고 밝은 곳이 번지게
        c=pow(clamp(c,0.,1.),vec3(.76)); c=1.-(1.-c)*(1.-g*g*.26); l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,.82);
        c=mix(vec3(.18,.155,.135),vec3(.93,.92,.915),c); c+=vec3(.022,-.008,.0)*skin(o);
      }
      vec2 m=q-.5; c*=1.-dot(m,m)*.08;
      c+=(hash(floor(gl_FragCoord.xy/1.4))-.5)*.026;
    }
    gl_FragColor=vec4(clamp(c,0.,1.),1.);
  }`;
  function init() {
    gl = canvas.getContext("webgl", { preserveDrawingBuffer: true, antialias: false });
    if (!gl) return;
    const pr = gl.createProgram();
    for (const [type, code] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) {
      const s = gl.createShader(type); gl.shaderSource(s, code); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(s)); gl = null; return; }
      gl.attachShader(pr, s);
    }
    gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    for (const [k, val] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, val);
    for (const n of ["crop", "src", "tone", "seed", "gain"]) u[n] = gl.getUniformLocation(pr, n);
  }
  init();
  canvas.addEventListener("webglcontextlost", e => e.preventDefault());
  canvas.addEventListener("webglcontextrestored", init);

  // 가운데를 기준으로 비율에 맞춰 자르기
  function cover(sw, sh, aspect) {
    let w = sw, h = sw / aspect;
    if (h > sh) { h = sh; w = sh * aspect; }
    return { x: (sw - w) / 2, y: (sh - h) / 2, w, h };
  }
  // 어둡거나 누런 조명을 자동으로 맞추는 값. 영상은 깜빡이지 않게 천천히 바꿉니다.
  const probe = document.createElement("canvas"); probe.width = 48; probe.height = 27;
  const pc = probe.getContext("2d", { willReadFrequently: true });
  let liveGain = null, lastT = 0;
  function measure(source) {
    pc.drawImage(source, 0, 0, 48, 27); const d = pc.getImageData(0, 0, 48, 27).data, px = [];
    for (let i = 0; i < d.length; i += 4) px.push([d[i], d[i + 1], d[i + 2], d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11]);
    px.sort((a, b) => a[3] - b[3]); const at = Math.floor(px.length * .93), top = px[at][3] / 255;
    const k = Math.min(1.45, Math.max(.94, .78 / Math.max(top, .05)));
    // 색이 옅은 밝은 부분(벽, 흰옷)만 보고 누런 기를 대부분 덜어냅니다
    const s = [0, 0, 0]; let n = 0;
    for (const p of px) { const hi = Math.max(p[0], p[1], p[2]), lo = Math.min(p[0], p[1], p[2]); if (p[3] > px[Math.floor(px.length * .5)][3] && hi < 250 && (hi - lo) / hi < .32) { n++; for (let i = 0; i < 3; i++) s[i] += p[i]; } }
    if (n < 40) return [k, k, k];
    const m = s[0] * .3 + s[1] * .59 + s[2] * .11; return s.map(v => k * Math.min(1.2, Math.max(.9, 1 + (m / v - 1) * .8)));
  }
  function gainFor(source) {
    if (!source.videoWidth) return source.lookGain ||= measure(source);
    const now = performance.now(); if (liveGain && now - lastT < 250) return liveGain; lastT = now;
    const g = measure(source); return liveGain = liveGain ? liveGain.map((v, i) => v + (g[i] - v) * .25) : g;
  }
  function draw(ctx, source, sw, sh, W, H, { tone = "soft" } = {}) {
    const c = cover(sw, sh, W / H);
    if (gl && !gl.isContextLost()) {
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      gl.viewport(0, 0, W, H);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
      gl.uniform4f(u.crop, c.x / sw, c.y / sh, c.w / sw, c.h / sh);
      gl.uniform2f(u.src, sw, sh);
      gl.uniform1f(u.tone, ["none", "soft", "clear", "cream", "milky", "fresh", "warm"].indexOf(tone));
      gl.uniform1f(u.seed, 1.7); gl.uniform3fv(u.gain, tone === "none" ? [1, 1, 1] : gainFor(source));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ctx.drawImage(canvas, 0, 0);
    } else {
      ctx.save();
      ctx.filter = { none: "none", soft: "brightness(1.1) contrast(.95)", clear: "brightness(1.1)", cream: "saturate(.78) brightness(1.06) sepia(.12)", milky: "saturate(.76) contrast(.76) brightness(1.14)", fresh: "brightness(1.09) contrast(1.05) saturate(1.05)", warm: "brightness(1.08) contrast(1.04) sepia(.14)" }[tone];
      ctx.drawImage(source, c.x, c.y, c.w, c.h, 0, 0, W, H);
      ctx.restore();
    }
  }
  return { draw };
})();
