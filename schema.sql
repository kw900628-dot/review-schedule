-- schema.sql

-- 할일 관리 테이블
CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date_str TEXT NOT NULL, -- YYYY-MM-DD 형식
    ampm TEXT NOT NULL, -- 'AM' or 'PM'
    hour INTEGER NOT NULL,
    minute INTEGER NOT NULL,
    content TEXT NOT NULL,
    color_hex TEXT NOT NULL, -- 5가지 팔레트 중 하나
    created_at INTEGER DEFAULT (strftime('%s', 'now'))
);

-- 리뷰 관리 테이블
CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    channel TEXT NOT NULL,
    experience_name TEXT NOT NULL,
    deadline TEXT,
    caution TEXT,
    provided_item TEXT,
    visit_date TEXT,
    is_reviewed INTEGER DEFAULT 0, -- 0: 미완료, 1: 완료
    color_hex TEXT DEFAULT '#bbf7d0',
    created_at INTEGER DEFAULT (strftime('%s', 'now')),
    is_product INTEGER DEFAULT 0 -- 0: 일반(방문) 체험단, 1: 제품 체험단
);

-- [2026-12 추가] 이미 만들어진 DB에는 아래 명령을 한 번만 실행하세요.
-- ALTER TABLE reviews ADD COLUMN is_product INTEGER DEFAULT 0;