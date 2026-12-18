import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type Props = {
  sdk: typeof kakao;
  map: kakao.maps.Map;
  position: { lat: number; lng: number };
  /** 좌표에 닿는 곳: 말풍선과 핀은 아래 끝, 숫자 원은 가운데. 오버레이를 만들 때 한 번만 읽는다. */
  anchor: 'bottom' | 'center';
  zIndex: number;
  onActivate: () => void;
  onHoverChange?: (hovered: boolean) => void;
  children: ReactNode;
};

/**
 * 카카오 CustomOverlay 하나에 React 내용을 그린다.
 * 클릭·호버는 오버레이 요소에 직접 단다. 카카오가 오버레이 밖으로 이벤트를 막을 수 있어
 * React 루트까지 올라오는 이벤트에 기대지 않는다.
 */
export default function KakaoMapOverlay({
  sdk,
  map,
  position,
  anchor,
  zIndex,
  onActivate,
  onHoverChange,
  children,
}: Props) {
  const [element] = useState(() => document.createElement('div'));
  const { lat, lng } = position;

  // 오버레이는 지도마다 한 번만 만든다. 위치나 z-index 때문에 다시 만들면 내용이 문서에서
  // 잠깐 떨어지면서, 키보드로 누른 핀의 초점이 body로 빠진다.
  const overlayRef = useRef<kakao.maps.CustomOverlay | null>(null);
  const initialOptions = useEffectEvent(() => ({
    position: new sdk.maps.LatLng(lat, lng),
    yAnchor: anchor === 'bottom' ? 1 : 0.5,
    zIndex,
  }));

  useEffect(() => {
    const overlay = new sdk.maps.CustomOverlay({
      content: element,
      xAnchor: 0.5,
      clickable: true,
      ...initialOptions(),
    });
    overlay.setMap(map);
    overlayRef.current = overlay;
    return () => {
      overlay.setMap(null);
      overlayRef.current = null;
    };
  }, [sdk, map, element]);

  useEffect(() => {
    overlayRef.current?.setPosition(new sdk.maps.LatLng(lat, lng));
  }, [sdk, lat, lng]);

  useEffect(() => {
    overlayRef.current?.setZIndex(zIndex);
  }, [zIndex]);

  // 카카오는 그릴 때 잰 크기로 xAnchor·yAnchor 자리를 잡는다. 말풍선이 점으로 바뀌는 것처럼
  // 크기가 달라지면 같은 위치를 다시 넣어 새 크기로 다시 그리게 한다.
  useEffect(() => {
    const resize = new ResizeObserver(() => {
      const overlay = overlayRef.current;
      if (overlay) overlay.setPosition(overlay.getPosition());
    });
    resize.observe(element);
    return () => resize.disconnect();
  }, [element]);

  const activate = useEffectEvent(() => onActivate());
  const hover = useEffectEvent((hovered: boolean) => onHoverChange?.(hovered));

  useEffect(() => {
    const click = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest('button')) activate();
    };
    // 핀이 사라질 때는 pointerleave가 오지 않으므로, 올려 둔 채였으면 정리할 때 풀어 준다.
    let hovered = false;
    const enter = () => {
      hovered = true;
      hover(true);
    };
    const leave = () => {
      hovered = false;
      hover(false);
    };
    const focusOut = (event: FocusEvent) => {
      if (!(event.relatedTarget instanceof Node && element.contains(event.relatedTarget))) leave();
    };
    element.addEventListener('click', click);
    element.addEventListener('pointerenter', enter);
    element.addEventListener('pointerleave', leave);
    element.addEventListener('focusin', enter);
    element.addEventListener('focusout', focusOut);
    return () => {
      element.removeEventListener('click', click);
      element.removeEventListener('pointerenter', enter);
      element.removeEventListener('pointerleave', leave);
      element.removeEventListener('focusin', enter);
      element.removeEventListener('focusout', focusOut);
      if (hovered) hover(false);
    };
  }, [element]);

  return createPortal(children, element);
}
