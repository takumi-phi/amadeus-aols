# Amadeus AOLS

有機合成を、原料から単離・評価までの一つの工程として学ぶカード集（Amadeus Organic Learning System）。Amadeus の姉妹版で、`amadeus-lpe` の設計とカードを引き継ぐ。

| 画面 | できること |
| --- | --- |
| メニュー | 1枚・3枚・5枚を選んで始める。途中で閉じても続きから |
| SEARCH | どの画面からも開ける日英検索（PCは「/」）。種類・対象領域・論文で絞れ、一致した所に印が付く |
| STUDY | 問い → 頭の中で説明 → 答え → 自己判定（まだ・あいまい・説明できた） |
| LEARN / BASIS / APPLY | 学習・基礎知識・応用のカード。対象領域で絞れる |
| 不純物の診断 | 晶析で残る不純物の機構を、段階を追って切り分ける（LPE から） |
| SOURCES | 根拠の文献と読了状態。論文ごとのカードだけで学べる |

PC では Space で答え、1・2・3 で判定。ヘッダーの AUTO／LIGHT／DARK で、端末に合わせる・明るい・暗いを切り替える。

## 構成

- `data/knowledge.json`：カード・文献・診断の手順
- `js/app.js`：画面　`js/study.js`：出題順と記録　`js/search.js`：検索
- `css/style.css`：Amadeus 共通の意匠の複製　`css/aols.css`：AOLS 固有の分
- ビルドなし、外部ライブラリなし（試験の Playwright を除く）、外部通信なし

## 試験

`npm install && npx playwright install chromium`（初回のみ）、`npm test`

## 情報の扱い

公開情報と一般的な原理だけを載せる。勤務先・取引先の化合物、実験条件、分析値、設備の情報は書かない。
端末に残すのは、カードの判定・次に出す時期・途中のセットだけ。検索語と診断の答えは、保存も送信もしない。
