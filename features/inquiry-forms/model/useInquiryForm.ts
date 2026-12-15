'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { type FormEvent, useRef, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { useForm, useFormState, useWatch } from 'react-hook-form';

import {
  type InquiryFormInput,
  inquiryFormSchema,
  type InquiryFormValues,
} from './inquiryFormSchema';
import { submitInquiry } from './submitInquiry';

const subscribeNothing = () => () => {};

export function useInquiryForm() {
  const form = useForm<InquiryFormInput, unknown, InquiryFormValues>({
    resolver: zodResolver(inquiryFormSchema),
    defaultValues: { category: undefined, email: '', message: '', consent: false, website: '' },
  });
  const { control } = form;
  // React Compiler가 form.formState를 캐시하면 화면이 갱신되지 않아 구독 훅으로 읽는다.
  const { isSubmitting } = useFormState({ control });
  const [category, message] = useWatch({ control, name: ['category', 'message'] });
  const [isComplete, setIsComplete] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const isSending = useRef(false);
  // 서버가 그린 폼은 스크립트가 붙기 전까지 보낼 수 없다.
  const isReady = useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  );

  async function send(values: InquiryFormValues) {
    setSubmitError('');
    // 응답을 받지 못하면(연결 끊김 등) 서버 액션이 예외를 던진다. 쓴 내용은 그대로 둔다.
    const result = await submitInquiry(values).catch(() => null);
    if (result?.ok) setIsComplete(true);
    else
      setSubmitError(result?.message ?? '연결이 끊겨 보내지 못했어요. 잠시 뒤 다시 시도해 주세요.');
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // 버튼이 비활성으로 다시 그려지기 전에 이어진 제출도 막아 같은 문의가 두 번 저장되지 않게 한다.
    if (isSending.current) return;
    isSending.current = true;
    try {
      await form.handleSubmit(send)();
    } finally {
      isSending.current = false;
    }
  }

  function handleRestart() {
    form.reset();
    // 폼이 다시 그려진 다음에 첫 입력으로 초점을 옮긴다.
    flushSync(() => setIsComplete(false));
    form.setFocus('category');
  }

  return {
    control,
    register: form.register,
    category,
    message,
    isReady,
    isSubmitting,
    isComplete,
    submitError,
    handleSubmit,
    handleRestart,
  };
}
