// 색상 값 형식 검사 (#RRGGBB)
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export async function onRequest(context) {
    const { request, env } = context;
    const url = new URL(request.url);

    try {
        // GET
        if (request.method === "GET") {
            const year = url.searchParams.get("year");
            if (year) {
                // 파라미터 바인딩 유지
                const { results } = await env.DB.prepare(
                    "SELECT * FROM tasks WHERE date_str LIKE ? ORDER BY date_str ASC, ampm ASC, hour ASC, minute ASC"
                ).bind(`${year}-%`).all();
                return Response.json(results);
            }
            return Response.json([]);
        }

        // POST & PUT 공통 검증 로직
        if (request.method === "POST" || request.method === "PUT") {
            const body = await request.json();
            const { date_str, ampm, content, color_hex, id } = body;
            const hour = Number(body.hour);
            const minute = Number(body.minute);

            // [보안] 입력값 유효성 검사 (Validation)
            if (!date_str || !content) return new Response("Missing fields", { status: 400 });
            if (content.length > 150) return new Response("Content too long", { status: 400 }); // 화면과 같은 150자 제한
            if (ampm !== "AM" && ampm !== "PM") return new Response("Invalid AM/PM", { status: 400 });
            if (body.hour === "" || body.minute === "" ||
                !Number.isInteger(hour) || hour < 0 || hour > 12 ||
                !Number.isInteger(minute) || minute < 0 || minute > 59) {
                return new Response("Invalid time", { status: 400 });
            }
            if (!COLOR_RE.test(color_hex || "")) return new Response("Invalid color", { status: 400 });

            // 내용은 입력한 그대로 저장합니다.
            // (화면에서 innerText로만 표시하므로 HTML 태그가 실행될 위험이 없습니다)

            if (request.method === "POST") {
                const { success } = await env.DB.prepare(
                    "INSERT INTO tasks (date_str, ampm, hour, minute, content, color_hex) VALUES (?, ?, ?, ?, ?, ?)"
                ).bind(date_str, ampm, hour, minute, content, color_hex).run();
                return Response.json({ success });
            }

            if (request.method === "PUT") {
                if (!id) return new Response("ID required", { status: 400 });
                await env.DB.prepare(
                    "UPDATE tasks SET date_str=?, ampm=?, hour=?, minute=?, content=?, color_hex=? WHERE id=?"
                ).bind(date_str, ampm, hour, minute, content, color_hex, id).run();
                return Response.json({ success: true });
            }
        }

        // DELETE
        if (request.method === "DELETE") {
            const id = url.searchParams.get("id");
            if (!id) return new Response("ID required", { status: 400 });
            await env.DB.prepare("DELETE FROM tasks WHERE id = ?").bind(id).run();
            return Response.json({ success: true });
        }

    } catch (e) {
        // [보안] 내부 에러 상세 내용을 클라이언트에 노출하지 않음
        console.error("Task API Error:", e); // 서버 로그에는 남김
        return new Response("Internal Server Error", { status: 500 });
    }

    return new Response("Method not allowed", { status: 405 });
}
