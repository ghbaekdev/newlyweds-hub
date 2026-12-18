import { connection } from 'next/server';

/** 요청을 받은 시각. 미리 렌더링하지 않고 요청마다 다시 잰다. */
export async function requestTime() {
  await connection();
  return Date.now();
}
