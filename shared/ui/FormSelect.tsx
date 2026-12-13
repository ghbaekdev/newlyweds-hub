'use client';

import { type ComponentProps, useState } from 'react';

import Select from './Select';

type FormSelectProps = Omit<ComponentProps<typeof Select>, 'value' | 'onValueChange'> & {
  name: string;
  defaultValue?: string;
};

/** 서버 컴포넌트의 GET 폼에 넣는 셀렉트. 고른 값은 숨은 입력으로 폼과 함께 보낸다. */
export default function FormSelect({ defaultValue = '', ...props }: FormSelectProps) {
  const [value, setValue] = useState(defaultValue);
  return <Select {...props} value={value} onValueChange={setValue} />;
}
