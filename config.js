// QR 전송에 쓰는 Supabase 정보입니다. 비워 두면 QR 없이 노트북 저장만 됩니다.
// 두 값 모두 Supabase > Project Settings > API 화면에 있습니다.
// 주의: service_role(secret) 키는 절대 넣지 마세요. 공개용 키만 넣습니다.
window.BOOTH_CONFIG = {
  supabaseUrl: "https://shkijafbtdxszjenqitk.supabase.co",
  supabaseKey: "sb_publishable_8namD7ZroJlGLvq04SRm8Q_O6f_qiCq",   // 공개해도 되는 키
  siteUrl: "https://yeeun1123.github.io/photobooth/",   // QR이 여는 주소
  keepDays: 7        // QR 사진을 보관하는 날 수
};
