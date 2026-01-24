export async function onRequest(context) {
    const { request, env } = context;

    try {
        if (request.method === "GET") {
            const { results } = await env.DB.prepare("SELECT * FROM reviews ORDER BY created_at DESC").all();
            return Response.json(results);
        }

        if (request.method === "POST" || request.method === "PUT") {
            const body = await request.json();
            const { channel, experience_name, deadline, caution, provided_item, visit_date, color_hex, id } = body;

            // [보안] 필수 값 및 길이 검증
            if (!channel || !experience_name) return new Response("Missing required fields", { status: 400 });
            if (channel.length > 50 || experience_name.length > 100) return new Response("Input too long", { status: 400 });

            const color = color_hex || '#bbf7d0';

            if (request.method === "POST") {
                await env.DB.prepare(
                    "INSERT INTO reviews (channel, experience_name, deadline, caution, provided_item, visit_date, color_hex) VALUES (?, ?, ?, ?, ?, ?, ?)"
                ).bind(channel, experience_name, deadline, caution, provided_item, visit_date, color).run();
                return Response.json({ success: true });
            }

            if (request.method === "PUT") {
                await env.DB.prepare(
                    "UPDATE reviews SET channel=?, experience_name=?, deadline=?, caution=?, provided_item=?, visit_date=?, color_hex=? WHERE id=?"
                ).bind(channel, experience_name, deadline, caution, provided_item, visit_date, color, id).run();
                return Response.json({ success: true });
            }
        }

        if (request.method === "PATCH") {
            const body = await request.json();
            const { id, is_reviewed } = body;
            // id가 숫자인지 확인 (간단한 타입 체크)
            if (isNaN(id)) return new Response("Invalid ID", { status: 400 });
            
            await env.DB.prepare("UPDATE reviews SET is_reviewed = ? WHERE id = ?").bind(is_reviewed, id).run();
            return Response.json({ success: true });
        }

        if (request.method === "DELETE") {
            const url = new URL(request.url);
            const id = url.searchParams.get("id");
            if (!id) return new Response("Missing ID", { status: 400 });

            await env.DB.prepare("DELETE FROM reviews WHERE id = ?").bind(id).run();
            return Response.json({ success: true });
        }

    } catch (e) {
        console.error("Review API Error:", e);
        return new Response("Internal Server Error", { status: 500 });
    }
    return new Response("Method not allowed", { status: 405 });
}