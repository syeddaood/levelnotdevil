#!/bin/zsh
# zsh games-audit/tools/lh.sh <outdir> [base]: Lighthouse (mobile preset) on the key pages, one JSON per page,
# then prints the four scores and the main timings per page.
export PATH=/opt/homebrew/bin:$PATH
OUT=$1; BASE=${2:-http://localhost:5077}
mkdir -p $OUT
for pair in home:/ faq:/faq trailer:/trailer about:/about games:/games/ block-drop:/games/block-drop/ word-hunt:/games/word-hunt/; do
  n=${pair%%:*}; u=${pair#*:}
  npx -y lighthouse "$BASE$u" --quiet --chrome-flags="--headless=new" \
    --only-categories=performance,accessibility,best-practices,seo --output=json --output-path=$OUT/$n.json >/dev/null 2>&1
  node -e "const r=require('$OUT/$n.json'),a=r.audits;console.log('$n'.padEnd(11),Object.values(r.categories).map(c=>Math.round(c.score*100)).join('/'),'LCP',Math.round(a['largest-contentful-paint'].numericValue),'TBT',Math.round(a['total-blocking-time'].numericValue),'CLS',a['cumulative-layout-shift'].numericValue.toFixed(3),'KB',Math.round(a['total-byte-weight'].numericValue/1024))"
done
