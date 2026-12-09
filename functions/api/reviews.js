// 색상 값 형식 검사 (#RRGGBB)
const COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const DEFAULT_REVIEW_COLOR = '#bbf7d0';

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
            if (channel.length > 50 || experience_name.length > 150) return new Response("Input too long", { status: 400 });
            // 색은 보냈을 때만 형식 검사 (안 보내면 아래에서 기본값/기존 색 유지)
            if (color_hex && !COLOR_RE.test(color_hex)) return new Response("Invalid color", { status: 400 });

            if (request.method === "POST") {
                await env.DB.prepare(
                    "INSERT INTO reviews (channel, experience_name, deadline, caution, provided_item, visit_date, color_hex) VALUES (?, ?, ?, ?, ?, ?, ?)"
                ).bind(channel, experience_name, deadline ?? null, caution ?? null, provided_item ?? null, visit_date ?? null, color_hex || DEFAULT_REVIEW_COLOR).run();
                return Response.json({ success: true });
            }

            if (request.method === "PUT") {
                if (!id) return new Response("Missing ID", { status: 400 });
                // color_hex를 보내지 않으면 COALESCE로 기존 색을 그대로 유지
                await env.DB.prepare(
                    "UPDATE reviews SET channel=?, experience_name=?, deadline=?, caution=?, provided_item=?, visit_date=?, color_hex=COALESCE(?, color_hex) WHERE id=?"
                ).bind(channel, experience_name, deadline ?? null, caution ?? null, provided_item ?? null, visit_date ?? null, color_hex || null, id).run();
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
