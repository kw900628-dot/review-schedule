// functions/api/tasks.js
export async function onRequest(context) {
    const { request, env } = context;
    const url = new URL(request.url);

    try {
        // GET: 특정 연도/월 또는 날짜의 태스크 조회
        if (request.method === "GET") {
            const year = url.searchParams.get("year");
            // 연도별 데이터 조회 (캘린더 표시용)
            if (year) {
                const { results } = await env.DB.prepare(
                    "SELECT * FROM tasks WHERE date_str LIKE ? ORDER BY date_str ASC, ampm ASC, hour ASC, minute ASC"
                ).bind(`${year}-%`).all();
                return Response.json(results);
            }
            return Response.json([]);
        }

        // POST: 태스크 생성
        if (request.method === "POST") {
            const body = await request.json();
            const { date_str, ampm, hour, minute, content, color_hex } = body;

            // Defensive Coding: 입력값 검증
            if (!date_str || !content) return new Response("Missing fields", { status: 400 });

            const { success } = await env.DB.prepare(
                "INSERT INTO tasks (date_str, ampm, hour, minute, content, color_hex) VALUES (?, ?, ?, ?, ?, ?)"
            ).bind(date_str, ampm, hour, minute, content, color_hex).run();

            return Response.json({ success });
        }

        // DELETE: 태스크 삭제
        if (request.method === "DELETE") {
            const id = url.searchParams.get("id");
            if (!id) return new Response("ID required", { status: 400 });

            await env.DB.prepare("DELETE FROM tasks WHERE id = ?").bind(id).run();
            return Response.json({ success: true });
        }

        // PUT: 태스크 수정 (필요 시 구현, POST와 유사)
        if (request.method === "PUT") {
            const body = await request.json();
            const { id, date_str, ampm, hour, minute, content, color_hex } = body;
            await env.DB.prepare(
                "UPDATE tasks SET date_str=?, ampm=?, hour=?, minute=?, content=?, color_hex=? WHERE id=?"
            ).bind(date_str, ampm, hour, minute, content, color_hex, id).run();
            return Response.json({ success: true });
        }

    } catch (e) {
        return new Response(e.message, { status: 500 });
    }

    return new Response("Method not allowed", { status: 405 });
}