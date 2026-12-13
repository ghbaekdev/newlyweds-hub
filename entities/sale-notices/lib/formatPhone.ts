/** 청약홈이 숫자만 주는 문의처에 하이픈을 넣는다. 모르는 형식은 그대로 둔다. */
export function formatPhone(phone: string) {
  if (/^1\d{7}$/.test(phone)) return phone.replace(/^(\d{4})(\d{4})$/, '$1-$2');
  if (/^02\d{7,8}$/.test(phone)) return phone.replace(/^(02)(\d{3,4})(\d{4})$/, '$1-$2-$3');
  if (/^0\d{9,10}$/.test(phone)) return phone.replace(/^(0\d{2})(\d{3,4})(\d{4})$/, '$1-$2-$3');
  return phone;
}
