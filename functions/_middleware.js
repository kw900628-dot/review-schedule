// functions/_middleware.js

export async function onRequest(context) {
  const { request, env, next } = context;

  // 1. 환경 변수에 아이디/비번이 설정되지 않았으면 그냥 통과 (개발 편의성)
  if (!env.ADMIN_USER || !env.ADMIN_PASSWORD) {
    return next();
  }

  // 2. 인증 헤더 확인
  const authHeader = request.headers.get("Authorization");

  if (!authHeader) {
    return new Response("비밀번호가 필요합니다.", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Admin Area"' },
    });
  }

  // 3. Base64 디코딩 및 검증
  try {
    const base64Credentials = authHeader.split(" ")[1];
    const credentials = atob(base64Credentials); // "user:password"
    // 첫 번째 ':'에서만 나눔 → 비밀번호에 ':'가 들어 있어도 로그인 가능
    const sep = credentials.indexOf(":");
    if (sep < 0) throw new Error("Invalid credentials format");
    const user = credentials.slice(0, sep);
    const pass = credentials.slice(sep + 1);

    // 정해둔 아이디/비번과 일치하는지 확인
    if (user === env.ADMIN_USER && pass === env.ADMIN_PASSWORD) {
      // 일치하면 다음 단계(페이지 로딩)로 진행
      return next();
    }
  } catch (err) {
    // 에러 발생 시 인증 실패 처리
  }

  // 4. 실패 시 다시 로그인 창 띄우기
  return new Response("아이디 또는 비밀번호가 틀렸습니다.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Admin Area"' },
  });
}