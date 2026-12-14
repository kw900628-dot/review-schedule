// public/theme.js
//
// 두 화면(캘린더, 리뷰 관리)이 함께 쓰는 색과 폰트 설정입니다. (C안: 웜 뉴트럴 + 세이지)
// 여기 색을 바꾸면 두 화면에 한꺼번에 반영됩니다.
//
//   paper  : 페이지 바탕         cream : 헤더·표 머리글 같은 옅은 면
//   line   : 테두리·구분선       ink   : 기본 글자
//   muted  : 보조 글자           sage  : 강조색(주요 버튼, 오늘, 선택된 연도)
//   holiday: 일요일·공휴일 글자 (빨강을 톤 다운)

tailwind.config = {
    theme: {
        extend: {
            colors: {
                paper: '#FAF9F6',
                cream: '#F3F1EA',
                line: '#E4E0D5',
                ink: '#2F3B2F',
                muted: '#7A7468',
                sage: {
                    DEFAULT: '#4D7C5A',
                    dark: '#3F6A4B',
                    light: '#E7EFE4',
                },
                holiday: '#B4574F',
            },
            fontFamily: {
                sans: ['"Pretendard Variable"', 'Pretendard', '-apple-system', 'BlinkMacSystemFont', 'system-ui', '"Apple SD Gothic Neo"', '"Malgun Gothic"', 'sans-serif'],
            },
        },
    },
};
