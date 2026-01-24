// functions/api/reviews.js
export async function onRequest(context) {
    const { request, env } = context;

    try {
        if (request.method === "GET") {
            const { results } = await env.DB.prepare("SELECT * FROM reviews ORDER BY created_at DESC").all();
            return Response.json(results);
        }

        if (request.method === "POST") {
            const body = await request.json();
            const { channel, experience_name, deadline, caution, provided_item, visit_date, color_hex } = body;

            // color_hex 없으면 기본값
            const color = color_hex || '#bbf7d0';

            await env.DB.prepare(
                "INSERT INTO reviews (channel, experience_name, deadline, caution, provided_item, visit_date, color_hex) VALUES (?, ?, ?, ?, ?, ?, ?)"
            ).bind(channel, experience_name, deadline, caution, provided_item, visit_date, color).run();

            return Response.json({ success: true });
        }

        // PATCH: 리뷰 완료 상태 토글
        if (request.method === "PATCH") {
            const body = await request.json();
            const { id, is_reviewed } = body;
            await env.DB.prepare("UPDATE reviews SET is_reviewed = ? WHERE id = ?").bind(is_reviewed, id).run();
            return Response.json({ success: true });
        }

        // DELETE: 리뷰 삭제
        if (request.method === "DELETE") {
            const url = new URL(request.url);
            const id = url.searchParams.get("id");
            if (!id) return new Response("Missing ID", { status: 400 });

            await env.DB.prepare("DELETE FROM reviews WHERE id = ?").bind(id).run();
            return Response.json({ success: true });
        }

        // PUT: 리뷰 수정
        if (request.method === "PUT") {
            const body = await request.json();
            const { id, channel, experience_name, deadline, caution, provided_item, visit_date, color_hex } = body;

            // 기존 값 유지 로직이 SQL에서는 복잡하므로, 클라이언트가 전체 데이터를 보내주는 것을 가정.
            // 단, color_hex가 누락될 수도 있어서 쿼리 조정
            await env.DB.prepare(
                "UPDATE reviews SET channel=?, experience_name=?, deadline=?, caution=?, provided_item=?, visit_date=?, color_hex=? WHERE id=?"
            ).bind(channel, experience_name, deadline, caution, provided_item, visit_date, color_hex || '#bbf7d0', id).run();

            return Response.json({ success: true });
        }

    } catch (e) {
        return new Response(e.message, { status: 500 });
    }
    return new Response("Method not allowed", { status: 405 });
}