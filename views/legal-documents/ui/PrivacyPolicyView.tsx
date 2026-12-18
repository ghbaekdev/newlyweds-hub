import { brand } from '@/shared/lib/brand';

import LegalDocument, { LegalSection, LegalTable } from './LegalDocument';

const collectedItems = [
  [
    '카카오 로그인',
    '카카오 회원번호, 카카오계정 이메일, 그 밖에 카카오 로그인 동의 화면에서 이용자가 제공에 동의한 항목',
    '회원 식별, 로그인 유지, 탈퇴 시 본인 확인, 서비스 관련 안내',
  ],
  [
    '네이버 로그인',
    '네이버 이용자 식별값, 그 밖에 네이버 로그인 동의 화면에서 이용자가 제공에 동의한 항목',
    '회원 식별, 로그인 유지, 탈퇴 시 본인 확인',
  ],
  ['프로필 (선택)', '표시 이름', '마이페이지에서 회원을 부르는 이름 표시'],
  [
    '가구 조건 (선택)',
    '희망 지역, 본인·배우자의 출생 연도, 거주 지역과 거주 시작 시기, 월 소득, 주택 소유 여부, 혼인 상태와 혼인신고일, 가구원 수, 자녀 출생일, 임신 여부, 맞벌이 여부, 취업 상태, 현재 주거 형태, 총자산, 자동차 보유 여부와 가액, 청약통장 가입 여부와 납입 횟수, 수급자·차상위 해당 여부',
    '공고의 신청 자격과 비교, 조건에 맞는 공고·혜택 안내',
  ],
  ['관심 공고', '저장한 공고와 저장한 시각', '저장한 공고의 접수 상태·정정 여부 안내'],
  [
    '알림 (선택)',
    '푸시 구독 주소와 암호화 키, 알림 종류별 설정, 동의한 시각, 보낸 알림 기록',
    '관심 공고 일정과 조건에 맞는 새 공고 알림, 같은 알림의 중복 발송 방지',
  ],
  ['문의하기', '문의 유형, 이메일, 문의 내용, 접수 시각', '문의 확인과 답변, 반복 전송 방지'],
  [
    '자동 수집',
    'IP 주소, 쿠키, 접속 일시, 브라우저·기기 정보, 서비스 이용 기록',
    '보안과 부정 이용 방지, 이용 통계 분석, 광고 게재와 성과 측정',
  ],
] as const;

const processors = [
  ['Supabase Inc.', '회원 인증, 데이터베이스 운영', '서울 리전(대한민국)에 저장'],
  ['Vercel Inc.', '웹사이트 호스팅, 접속 로그 처리', '미국 등 해외 서버를 거칠 수 있음'],
  ['Google LLC', '이용 통계 분석(Google Analytics), 광고 게재(Google AdSense)', '미국 등 해외'],
] as const;

const overseasTransfers = [
  [
    'Google LLC',
    '미국 등 Google 데이터센터 소재국',
    '쿠키, IP 주소, 브라우저·기기 정보, 페이지 이용 기록',
    '이용 통계 분석, 광고 게재와 성과 측정',
    'Google 정책에 따름 (Analytics 이용 기록은 최대 14개월)',
  ],
  [
    'Vercel Inc.',
    '미국 등 Vercel 서버 소재국',
    'IP 주소, 접속 일시, 요청 주소',
    '웹사이트 전송과 장애 대응',
    '접속 로그 보관 기간이 끝날 때까지',
  ],
  [
    'Google LLC, Apple Inc., Mozilla Corporation, Microsoft Corporation (알림을 켠 브라우저의 제공사 한 곳)',
    '미국 등 각 회사 서버 소재국',
    '푸시 구독 주소, 암호화된 알림 내용',
    '회원이 켠 알림을 브라우저로 전달',
    '알림을 전달하거나 보낸 날 21시가 될 때까지',
  ],
] as const;

export default function PrivacyPolicyView() {
  const email = <a href={`mailto:${brand.contactEmail}`}>{brand.contactEmail}</a>;

  return (
    <LegalDocument
      title="개인정보처리방침"
      effectiveDate="2026년 12월 17일"
      summary={`${brand.name}이 어떤 개인정보를 왜 수집하고, 얼마나 보관하며, 이용자가 어떤 권리를 갖는지 안내합니다.`}
    >
      <LegalSection title="1. 개인정보를 처리하는 목적">
        <p>
          {brand.operator}(이하 &lsquo;운영자&rsquo;)는 다음 목적으로만 개인정보를 처리합니다.
          목적이 바뀌면 미리 알리고 필요한 동의를 받습니다.
        </p>
        <ul>
          <li>회원 가입과 로그인, 본인 확인, 탈퇴 처리</li>
          <li>가구 조건에 맞는 주택 공고와 지원 혜택 안내, 신청 자격 비교</li>
          <li>관심 공고 저장과 접수 상태·정정 여부 안내</li>
          <li>회원이 켠 알림(관심 공고 일정, 조건에 맞는 새 공고) 발송</li>
          <li>문의 응대와 서비스 관련 공지</li>
          <li>이용 통계 분석을 통한 서비스 개선, 보안과 부정 이용 방지</li>
          <li>광고 게재와 성과 측정</li>
        </ul>
      </LegalSection>

      <LegalSection title="2. 처리하는 개인정보 항목">
        <LegalTable
          caption="수집 항목과 이용 목적"
          columns={['구분', '수집 항목', '이용 목적']}
          rows={collectedItems}
        />
        <ul>
          <li>
            가구 조건은 회원이 입력한 항목만 저장합니다. 입력하지 않아도 공고와 혜택을 둘러볼 수
            있습니다.
          </li>
          <li>
            로그인하지 않고 입력한 가구 조건은 운영자의 데이터베이스에 저장하지 않고 이용자
            브라우저의 쿠키에 90일 동안 담아 둡니다. 이 쿠키는 서비스에 접속할 때 서버로 전송되어
            공고의 신청 자격과 비교하는 데만 쓰이며, 브라우저에서 쿠키를 지우면 삭제됩니다.
            로그인하면 계정에 저장할지 이용자에게 묻고, 저장하거나 저장하지 않기로 하면 쿠키를
            지웁니다.
          </li>
          <li>주민등록번호, 계좌번호, 정확한 주소, 전화번호는 수집하지 않습니다.</li>
          <li>
            카카오·네이버 로그인으로 받는 항목은 각 동의 화면에 표시되며, 항목이 늘어나면 이 방침에
            반영합니다.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="3. 보유 기간">
        <ul>
          <li>
            회원 정보(카카오·네이버 로그인 정보, 프로필, 가구 조건, 관심 공고)는 회원 탈퇴 때까지
            보관합니다.
          </li>
          <li>
            푸시 구독 주소와 암호화 키는 그 기기에서 알림을 끄거나 로그아웃할 때까지, 알림 설정과
            보낸 알림 기록은 회원 탈퇴 때까지 보관합니다.
          </li>
          <li>
            탈퇴를 요청하면 계정과 저장한 정보를 지체 없이 삭제합니다. 탈퇴 처리 결과를 안내하기
            위한 처리 기록은 삭제가 끝난 뒤 24시간이 지나면 지웁니다.
          </li>
          <li>
            문의하기로 보낸 내용은 접수일부터 1년 동안 보관한 뒤 삭제합니다. 회원 계정과 연결하지
            않으므로 탈퇴할 때 함께 지워지지 않으며, 그 전에 지우려면 아래 연락처로 요청하면 됩니다.
          </li>
          <li>이용 통계용 기록은 Google Analytics에 최대 14개월 동안 보관됩니다.</li>
          <li>
            관련 법령이 보관을 요구하는 정보는 그 기간 동안 따로 보관합니다. 예를 들어
            통신비밀보호법에 따른 접속 기록은 3개월입니다.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="4. 개인정보의 제3자 제공">
        <p>
          운영자는 이용자의 개인정보를 제3자에게 제공하지 않습니다. 다만 이용자가 미리 동의했거나
          법령에 따라 수사기관 등이 적법한 절차로 요구하는 경우는 예외입니다.
        </p>
      </LegalSection>

      <LegalSection title="5. 처리 위탁과 국외 이전">
        <p>서비스 운영에 필요한 업무를 다음 업체에 맡기고 있습니다.</p>
        <LegalTable
          caption="개인정보 처리 위탁 현황"
          columns={['수탁 업체', '맡긴 업무', '처리 위치']}
          rows={processors}
        />
        <p>이 가운데 국외로 이전되는 정보는 다음과 같습니다.</p>
        <LegalTable
          caption="개인정보 국외 이전 현황"
          columns={['이전받는 자', '이전 국가', '이전 항목', '이용 목적', '보유 기간']}
          rows={overseasTransfers}
        />
        <ul>
          <li>
            이전 시점과 방법: 이용자가 서비스에 접속할 때 네트워크로 전송됩니다. 푸시 알림 정보는
            회원이 알림을 켠 경우에만 알림을 보낼 때 전송됩니다.
          </li>
          <li>
            국외 이전을 원하지 않으면 브라우저에서 쿠키 저장을 막거나 {email}로 요청할 수 있습니다.
            다만 웹사이트 전송에 필요한 접속 정보는 서비스 이용 중에는 막을 수 없습니다.
          </li>
          <li>
            로그인은 카카오 로그인과 네이버 로그인을 사용하며, 지도 화면은 카카오 지도를 불러옵니다.
            이 과정에서 카카오와 네이버가 처리하는 정보는 각 회사의 개인정보처리방침을 따릅니다.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="6. 파기 절차와 방법">
        <ul>
          <li>보유 기간이 끝나거나 처리 목적을 달성한 개인정보는 지체 없이 파기합니다.</li>
          <li>
            회원이 탈퇴하면 자동 처리 작업이 계정과 연결된 프로필, 가구 조건, 관심 공고, 알림 정보를
            함께 삭제합니다.
          </li>
          <li>전자 파일은 복구할 수 없는 방법으로 삭제합니다.</li>
        </ul>
      </LegalSection>

      <LegalSection title="7. 이용자의 권리와 행사 방법">
        <ul>
          <li>
            이용자는 언제든 자신의 개인정보를 열람, 정정, 삭제하거나 처리 정지를 요구할 수 있습니다.
          </li>
          <li>
            프로필과 가구 조건은 마이페이지에서 직접 확인하고 고칠 수 있고, 알림은 마이페이지에서
            언제든 끌 수 있습니다. 회원 정보는 마이페이지의 회원 탈퇴로 모두 삭제할 수 있고,
            문의하기로 보낸 내용의 삭제는 아래 연락처로 요청할 수 있습니다.
          </li>
          <li>
            그 밖의 요청은 {email}로 보내 주세요. 본인 확인을 거쳐 10일 안에 처리 결과를
            알려드립니다.
          </li>
          <li>법정대리인이나 위임받은 사람을 통해서도 권리를 행사할 수 있습니다.</li>
        </ul>
      </LegalSection>

      <LegalSection title="8. 쿠키와 분석·광고 도구">
        <p>서비스는 다음 목적으로 쿠키와 비슷한 기술을 사용합니다.</p>
        <ul>
          <li>
            <strong>필수 쿠키</strong>: 로그인 상태 유지와 보안, 로그인하지 않고 입력한 가구 조건
            보관. 거부하면 로그인이 필요한 기능과 조건 비교를 쓸 수 없습니다.
          </li>
          <li>
            <strong>분석 쿠키</strong>: Google Analytics로 방문 수와 이용 흐름을 집계합니다.
          </li>
          <li>
            <strong>광고 쿠키</strong>: Google을 포함한 제3자 광고 사업자가 광고를 게재하고 성과를
            측정하는 데 사용합니다.
          </li>
        </ul>
        <p>
          Google을 포함한 제3자 광고 사업자는 쿠키를 사용해 이용자가 이 서비스나 다른 웹사이트를
          방문한 기록을 바탕으로 광고를 게재할 수 있습니다. Google이 광고 쿠키를 사용함에 따라
          Google과 그 파트너는 이용자의 방문 기록에 맞춘 광고를 보여줄 수 있습니다.
        </p>
        <ul>
          <li>
            맞춤 광고는{' '}
            <a href="https://adssettings.google.com" target="_blank" rel="noreferrer">
              Google 광고 설정
            </a>
            에서 끌 수 있습니다.
          </li>
          <li>
            Google이 파트너 사이트에서 정보를 사용하는 방식은{' '}
            <a
              href="https://policies.google.com/technologies/partner-sites?hl=ko"
              target="_blank"
              rel="noreferrer"
            >
              Google 파트너 사이트 데이터 사용 안내
            </a>
            에서 확인할 수 있습니다.
          </li>
          <li>
            Google Analytics 수집은{' '}
            <a
              href="https://tools.google.com/dlpage/gaoptout?hl=ko"
              target="_blank"
              rel="noreferrer"
            >
              차단 부가 기능
            </a>
            으로 막을 수 있습니다.
          </li>
          <li>브라우저 설정에서 쿠키 저장을 거부하거나 저장된 쿠키를 지울 수 있습니다.</li>
        </ul>
      </LegalSection>

      <LegalSection title="9. 안전성 확보 조치">
        <ul>
          <li>모든 통신은 암호화된 연결(HTTPS)로 주고받습니다.</li>
          <li>
            회원 정보는 본인 계정으로만 조회·수정할 수 있도록 데이터베이스에서 행 단위로 접근을
            제한합니다.
          </li>
          <li>운영에 쓰는 관리 권한과 비밀 키는 필요한 범위로만 부여하고 따로 보관합니다.</li>
          <li>
            회원 탈퇴는 가입한 카카오 또는 네이버 계정으로 다시 본인 확인을 한 뒤에만 진행합니다.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="10. 만 14세 미만 아동">
        <p>
          서비스는 만 14세 미만 아동의 회원 가입을 받지 않으며, 아동의 개인정보를 알면서 수집하지
          않습니다. 수집된 사실을 알게 되면 지체 없이 삭제합니다.
        </p>
      </LegalSection>

      <LegalSection title="11. 개인정보 보호책임자">
        <ul>
          <li>보호책임자: {brand.operator}</li>
          <li>연락처: {email}</li>
        </ul>
        <p>개인정보와 관련한 문의, 불만, 피해 구제 요청은 위 연락처로 보내 주세요.</p>
      </LegalSection>

      <LegalSection title="12. 권익 침해 구제 방법">
        <p>개인정보 침해로 상담이나 구제가 필요하면 다음 기관에 문의할 수 있습니다.</p>
        <ul>
          <li>
            개인정보침해신고센터: 국번 없이 118,{' '}
            <a href="https://privacy.kisa.or.kr" target="_blank" rel="noreferrer">
              privacy.kisa.or.kr
            </a>
          </li>
          <li>
            개인정보분쟁조정위원회: 1833-6972,{' '}
            <a href="https://www.kopico.go.kr" target="_blank" rel="noreferrer">
              kopico.go.kr
            </a>
          </li>
          <li>
            대검찰청: 국번 없이 1301,{' '}
            <a href="https://www.spo.go.kr" target="_blank" rel="noreferrer">
              spo.go.kr
            </a>
          </li>
          <li>
            경찰청: 국번 없이 182,{' '}
            <a href="https://ecrm.police.go.kr" target="_blank" rel="noreferrer">
              ecrm.police.go.kr
            </a>
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="13. 방침의 변경">
        <p>
          이 방침을 바꿀 때는 시행 7일 전부터 서비스 화면에 알립니다. 수집 항목이나 이용 목적처럼
          이용자 권리에 큰 영향을 주는 변경은 30일 전부터 알립니다.
        </p>
        <p>이 방침은 2026년 12월 16일부터 시행합니다.</p>
      </LegalSection>
    </LegalDocument>
  );
}
