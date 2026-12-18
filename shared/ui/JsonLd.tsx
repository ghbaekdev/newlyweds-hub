type Props = {
  /** schema.org 구조화 데이터 */
  data: Record<string, unknown>;
};

/** 검색·답변 엔진이 읽는 구조화 데이터. 화면에는 보이지 않는다. */
export default function JsonLd({ data }: Props) {
  return (
    <script
      type="application/ld+json"
      // 값에 든 `<`가 script를 닫지 못하게 한다.
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
    />
  );
}
