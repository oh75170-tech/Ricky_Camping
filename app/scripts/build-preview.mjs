// 태블릿 미리보기용: dist-preview 를 한 개의 HTML 문서으로 합칩니다 (Claude 아티팩트 게시용)
// 사용: npx vite build --mode preview && node scripts/build-preview.mjs <출력경로>
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dir = 'dist-preview/assets';
const files = readdirSync(dir);
const js = files.filter((f) => f.endsWith('.js')).map((f) => readFileSync(join(dir, f), 'utf8'));
const css = files.filter((f) => f.endsWith('.css')).map((f) => readFileSync(join(dir, f), 'utf8'));
if (js.length !== 1) throw new Error(`JS 파일이 1개여야 합니다: ${js.length}`);
const out = process.argv[2] ?? 'dist-preview/campcanvas-preview.html';
const html = `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>CampCanvas</title>
<meta name="claude:search" content="캠핑 배치 시뮬레이터 앱 미리보기. 텐트·타프·테이블·의자 제원을 보고 1m 격자 위에 끌어 놓아 배치하고, 캠핑 일정에 배치와 장비 목록을 저장한다. 흑백 화면에 움직이는 캠핑 커플 그림이 있다. Camping layout planner, tent site simulator.">
<style>${css.join('\n')}</style>
</head>
<body>
<div id="root"></div>
<script type="module">${js[0].replace(/<\/script/gi, '<\\/script').replace(/\uFFFD/g, '\\uFFFD')}</script>
</body>
</html>
`;
writeFileSync(out, html);
console.log(`${out} (${(html.length / 1024).toFixed(0)} KB)`);
