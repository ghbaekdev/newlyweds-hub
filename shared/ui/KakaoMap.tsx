'use client';

import { Minus, Plus } from 'lucide-react';
import { type ReactNode, useEffect, useEffectEvent, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/shared/lib/cn';
import type { Bounds } from '@/shared/lib/geo/bounds';
import { clusterPoints, type PinSize } from '@/shared/lib/kakao/clusterPoints';
import { loadKakaoMap } from '@/shared/lib/kakao/loadKakaoMap';

import Button from './Button';

export const MapPointTone = {
  DEFAULT: 'default',
  MUTED: 'muted',
  ACTIVE: 'active',
} as const;

export type MapPointTone = (typeof MapPointTone)[keyof typeof MapPointTone];

export type MapPoint = {
  id: string;
  position: { lat: number; lng: number };
  label: string;
  sublabel?: string;
  tone: MapPointTone;
  /** 대략적인 위치. 점선 테두리로 그린다. */
  approximate?: boolean;
  /** 지나간 항목(접수 종료 공고 등). 강조되지 않은 동안 흐리게 그린다. */
  faded?: boolean;
  /** 화면 읽기 도구가 읽는 이름. 예: "브릭스 방배, 임대 9호" */
  accessibleName: string;
};

type Props = {
  /** 카카오 JavaScript 키. 없으면 지도 대신 안내를 그린다. */
  appKey: string | undefined;
  points: MapPoint[];
  /** 바뀌면 이 범위가 모두 보이도록 지도를 옮긴다. */
  fitTo?: Bounds | null;
  /** 같은 fitTo로 다시 옮기고 싶을 때 바꾼다. 예: 사용자가 지도를 옮긴 뒤 같은 공고를 다시 고를 때 */
  fitRequest?: number;
  /**
   * false면 미리보기 지도다. 옮기거나 확대할 수 없고, 핀은 초점을 받지 않는 그림이며,
   * 불러오지 못해도 다시 시도 버튼을 두지 않는다.
   */
  interactive?: boolean;
  /** 멀리서 볼 때 가까운 기본 핀을 숫자 원으로 합친다. 강조·흐린 점은 합치지 않는다. */
  cluster?: boolean;
  onSelect?: (id: string) => void;
  /** 지도를 다 옮긴 뒤 보이는 범위. 지도를 불러오지 못했으면 부르지 않는다. */
  onBoundsChange?: (bounds: Bounds) => void;
  onHover?: (id: string | null) => void;
  className?: string;
};

type LoadResult =
  { attempt: number; sdk: typeof kakao; map: kakao.maps.Map } | { attempt: number; error: true };

type View = { level: number; metersPerPixel: number };

/** 처음 범위가 없을 때 보여줄 서울 시청 근처 */
const SEOUL = { lat: 37.5665, lng: 126.978 };
const DEFAULT_LEVEL = 8;
/** 이보다 가까이 보면 묶지 않는다. 같은 자리의 핀이 영영 숫자 원으로 남지 않게 한다. */
const MAX_CLUSTER_FREE_LEVEL = 3;
const FIT_PADDING_PX = 48;

const OverlayZ = { MUTED: 1, DEFAULT: 2, CLUSTER: 3, ACTIVE: 4 } as const;

const CLUSTER_CLASS =
  'bg-hub-accent relative grid size-10 place-items-center rounded-full text-sm font-bold text-white tabular-nums shadow-[0_0_0_6px_rgb(32_75_197/0.18)]';

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function toBounds(bounds: kakao.maps.LatLngBounds): Bounds {
  const sw = bounds.getSouthWest();
  const ne = bounds.getNorthEast();
  return { south: sw.getLat(), west: sw.getLng(), north: ne.getLat(), east: ne.getLng() };
}

function readView(map: kakao.maps.Map, width: number): View {
  const { south, west, north, east } = toBounds(map.getBounds());
  const lat = ((south + north) / 2) * (Math.PI / 180);
  const metersPerPixel = ((east - west) * 111_320 * Math.cos(lat)) / Math.max(width, 1);
  return { level: map.getLevel(), metersPerPixel };
}

/** 범위가 한 점이면 setBounds가 끝까지 확대하므로 그 점 둘레로만 옮긴다. */
function moveTo(sdk: typeof kakao, map: kakao.maps.Map, bounds: Bounds, animate: boolean) {
  const sw = new sdk.maps.LatLng(bounds.south, bounds.west);
  const ne = new sdk.maps.LatLng(bounds.north, bounds.east);
  if (bounds.south === bounds.north && bounds.west === bounds.east) {
    // 확대와 이동을 함께 움직이면 서로 끌어당긴다. 확대할 일이 있으면 가운데를 먼저 옮긴다.
    if (map.getLevel() <= MAX_CLUSTER_FREE_LEVEL) {
      if (animate) map.panTo(sw);
      else map.setCenter(sw);
      return;
    }
    map.setCenter(sw);
    map.setLevel(MAX_CLUSTER_FREE_LEVEL, { animate });
    return;
  }
  const target = new sdk.maps.LatLngBounds(sw, ne);
  if (animate) map.panTo(target, FIT_PADDING_PX);
  else map.setBounds(target, FIT_PADDING_PX, FIT_PADDING_PX, FIT_PADDING_PX, FIT_PADDING_PX);
}

export default function KakaoMap({
  appKey,
  points,
  fitTo = null,
  fitRequest = 0,
  interactive = true,
  cluster = true,
  onSelect,
  onBoundsChange,
  onHover,
  className,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<LoadResult | null>(null);
  const [view, setView] = useState<View | null>(null);

  useEffect(() => {
    if (!appKey) return;
    let cancelled = false;
    loadKakaoMap(appKey).then(
      (sdk) => {
        const container = containerRef.current;
        if (cancelled || !container) return;
        const map = new sdk.maps.Map(container, {
          center: new sdk.maps.LatLng(SEOUL.lat, SEOUL.lng),
          level: DEFAULT_LEVEL,
        });
        setResult({ attempt, sdk, map });
      },
      () => {
        if (!cancelled) setResult({ attempt, error: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [appKey, attempt]);

  const current = result?.attempt === attempt ? result : null;
  const ready = appKey && current && !('error' in current) ? current : null;
  const failed = !appKey || (current !== null && 'error' in current);
  const sdk = ready?.sdk ?? null;
  const map = ready?.map ?? null;

  useEffect(() => {
    if (!map) return;
    map.setDraggable(interactive);
    map.setZoomable(interactive);
  }, [map, interactive]);

  // 처음 맞출 때는 바로, 그다음부터는 부드럽게(동작 줄이기 설정이면 바로) 옮긴다.
  const fittedRef = useRef<{ key: string | null; moved: boolean } | null>(null);
  const fitKey = fitTo
    ? `${fitTo.south},${fitTo.west},${fitTo.north},${fitTo.east},${fitRequest}`
    : null;
  useEffect(() => {
    if (!sdk || !map || fitKey === fittedRef.current?.key) return;
    const moved = fittedRef.current?.moved ?? false;
    fittedRef.current = { key: fitKey, moved: moved || fitKey !== null };
    if (!fitKey) return;
    const [south, west, north, east] = fitKey.split(',').map(Number);
    moveTo(sdk, map, { south, west, north, east }, moved && !prefersReducedMotion());
  }, [sdk, map, fitKey]);

  const syncView = useEffectEvent(() => {
    const width = containerRef.current?.clientWidth ?? 0;
    // 아직 자리를 잡지 못한(폭 0) 지도의 범위는 한 점이라 묶음 계산과 목록 범위를 망친다.
    if (!sdk || !map || width === 0) return;
    setView(readView(map, width));
    onBoundsChange?.(toBounds(map.getBounds()));
  });

  useEffect(() => {
    if (!sdk || !map) return;
    const onIdle = () => syncView();
    sdk.maps.event.addListener(map, 'idle', onIdle);
    syncView();
    const container = containerRef.current;
    const resize = new ResizeObserver(() => {
      map.relayout();
      syncView();
    });
    if (container) resize.observe(container);
    return () => {
      sdk.maps.event.removeListener(map, 'idle', onIdle);
      resize.disconnect();
    };
  }, [sdk, map]);

  function zoomBy(delta: number) {
    if (!map) return;
    map.setLevel(map.getLevel() + delta, { animate: !prefersReducedMotion() });
  }

  function zoomToCluster(bounds: Bounds) {
    if (!sdk || !map) return;
    const animate = !prefersReducedMotion();
    if (bounds.south === bounds.north && bounds.west === bounds.east) {
      const anchor = new sdk.maps.LatLng(bounds.south, bounds.west);
      map.setLevel(Math.max(map.getLevel() - 2, 1), { anchor, animate });
      return;
    }
    moveTo(sdk, map, bounds, animate);
  }

  const clusterable = points.filter((point) => point.tone === MapPointTone.DEFAULT);
  const fixed = points.filter((point) => point.tone !== MapPointTone.DEFAULT);
  const grouped =
    cluster && view && view.level > MAX_CLUSTER_FREE_LEVEL
      ? clusterPoints(clusterable, view.metersPerPixel, pinSize)
      : clusterable.map((point) => ({ kind: 'point' as const, point }));

  return (
    <div
      role="region"
      aria-label="지도"
      className={cn('bg-hub-soft relative isolate overflow-hidden', className)}
    >
      <div ref={containerRef} className="absolute inset-0" aria-busy={!ready && !failed} />

      {failed && (
        <div className="bg-hub-soft absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 p-6 text-center">
          <p role="status" className="text-hub-ink text-sm font-semibold">
            지도를 불러오지 못했어요
          </p>
          {appKey && interactive && (
            <Button
              type="button"
              variant="secondary"
              className="min-h-11 rounded-lg px-4 text-sm font-semibold"
              onClick={() => setAttempt((count) => count + 1)}
            >
              다시 시도
            </Button>
          )}
        </div>
      )}

      {sdk && map && (
        <>
          {[
            ...fixed,
            ...grouped.flatMap((item) => (item.kind === 'point' ? [item.point] : [])),
          ].map((point) => (
            <MapOverlay
              key={point.id}
              sdk={sdk}
              map={map}
              position={point.position}
              anchor="bottom"
              zIndex={
                point.tone === MapPointTone.ACTIVE
                  ? OverlayZ.ACTIVE
                  : point.tone === MapPointTone.MUTED
                    ? OverlayZ.MUTED
                    : OverlayZ.DEFAULT
              }
              onActivate={() => onSelect?.(point.id)}
              onHoverChange={(hovered) => onHover?.(hovered ? point.id : null)}
            >
              <MapPin point={point} interactive={interactive} />
            </MapOverlay>
          ))}
          {grouped.map(
            (item) =>
              item.kind === 'cluster' && (
                <MapOverlay
                  key={item.key}
                  sdk={sdk}
                  map={map}
                  position={item.position}
                  anchor="center"
                  zIndex={OverlayZ.CLUSTER}
                  onActivate={() => zoomToCluster(item.bounds)}
                >
                  {interactive ? (
                    <button
                      type="button"
                      aria-label={`이 근처 ${item.count}곳, 눌러서 확대`}
                      className={cn(
                        CLUSTER_CLASS,
                        "focus-visible:outline-hub-accent cursor-pointer before:absolute before:-inset-1 before:content-[''] focus-visible:outline-2 focus-visible:outline-offset-4",
                      )}
                    >
                      {item.count}
                    </button>
                  ) : (
                    <span
                      role="img"
                      aria-label={`이 근처 ${item.count}곳`}
                      className={CLUSTER_CLASS}
                    >
                      {item.count}
                    </span>
                  )}
                </MapOverlay>
              ),
          )}
        </>
      )}

      {ready && interactive && (
        <div className="border-hub-line absolute top-3 right-3 z-10 flex flex-col overflow-hidden rounded-lg border bg-white shadow-[0_1px_5px_rgb(25_31_40/0.12)]">
          <ZoomButton label="지도 확대" onClick={() => zoomBy(-1)}>
            <Plus aria-hidden="true" className="size-5" />
          </ZoomButton>
          <span aria-hidden="true" className="bg-hub-line mx-2 h-px" />
          <ZoomButton label="지도 축소" onClick={() => zoomBy(1)}>
            <Minus aria-hidden="true" className="size-5" />
          </ZoomButton>
        </div>
      )}
    </div>
  );
}

type ZoomButtonProps = { label: string; onClick: () => void; children: ReactNode };

function ZoomButton({ label, onClick, children }: ZoomButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="text-hub-ink hover:bg-hub-row-hover focus-visible:outline-hub-accent grid size-11 cursor-pointer place-items-center focus-visible:outline-2 focus-visible:-outline-offset-2 motion-safe:transition-colors"
    >
      {children}
    </button>
  );
}

type MapPinProps = { point: MapPoint; interactive: boolean };

/** 글자 폭(px). 한글·한자는 글자 크기만큼, 나머지는 그 절반쯤이다. */
function textWidth(text: string, fontPx: number): number {
  let width = 0;
  for (const char of text)
    width += /[\u1100-\u11ff\u3130-\u318f\uac00-\ud7af\u4e00-\u9fff]/.test(char)
      ? fontPx
      : fontPx * 0.58;
  return width;
}

/** 말풍선 핀의 화면 크기 어림. 묶을지 정할 때만 쓰므로 조금 넉넉하게 잡는다. */
function pinSize(point: MapPoint): PinSize {
  const label = textWidth(point.label, 13);
  const sublabel = point.sublabel ? 6 + textWidth(point.sublabel, 12) : 0;
  return { width: Math.max(44, Math.ceil(label + sublabel + 22)), height: 30 };
}

function MapPin({ point, interactive }: MapPinProps) {
  // 톤이 바뀌어도 div와 button은 같은 요소로 남아야 한다. 키보드로 누른 핀이
  // 강조·흐림으로 바뀔 때 초점을 잃지 않게, 모양은 class만 바꾼다.
  const muted = point.tone === MapPointTone.MUTED;
  const active = point.tone === MapPointTone.ACTIVE;
  const className = cn(
    'group',
    interactive &&
      'focus-visible:outline-hub-accent cursor-pointer focus-visible:outline-2 motion-safe:transition-colors',
    muted
      ? 'grid size-11 place-items-center rounded-full'
      : [
          'relative block min-w-11 rounded-lg border px-2.5 py-1.5 text-center text-[13px] leading-tight font-bold whitespace-nowrap shadow-[0_1px_5px_rgb(25_31_40/0.18)] focus-visible:outline-offset-3',
          // 누르는 자리를 44px 높이로 넓힌다.
          interactive && "before:absolute before:-inset-x-1 before:-inset-y-2 before:content-['']",
          "after:absolute after:-bottom-[5px] after:left-1/2 after:size-2 after:-translate-x-1/2 after:rotate-45 after:border-r after:border-b after:border-solid after:[border-color:inherit] after:bg-inherit after:content-['']",
          point.approximate && 'border-dashed',
          active
            ? 'bg-hub-accent border-hub-accent text-white'
            : [
                'border-hub-control text-hub-ink bg-white',
                interactive && 'hover:bg-hub-accent hover:border-hub-accent hover:text-white',
              ],
        ],
  );
  const content = muted ? (
    <span
      aria-hidden="true"
      className={cn(
        'border-hub-control block size-3 rounded-full border-[3px] bg-white',
        interactive && 'group-hover:border-hub-accent motion-safe:transition-colors',
        point.approximate && 'border-dashed',
      )}
    />
  ) : (
    <>
      {point.label}
      {point.sublabel && (
        <span
          className={cn(
            'ml-1.5 text-xs font-semibold',
            active
              ? 'text-[#dbe6ff]'
              : ['text-hub-muted', interactive && 'group-hover:text-[#dbe6ff]'],
          )}
        >
          {point.sublabel}
        </span>
      )}
    </>
  );
  return (
    <div
      className={cn(
        // 오버레이는 아래 끝이 좌표다. 말풍선은 꼬리(after, 아래로 6px)만큼 띄우고,
        // 점은 반만큼 내려 가운데가 좌표에 닿게 한다.
        muted ? 'translate-y-1/2' : 'pb-1.5',
        point.faded && !active && 'opacity-55',
      )}
    >
      {interactive ? (
        <button
          type="button"
          aria-label={point.accessibleName}
          aria-pressed={active}
          className={className}
        >
          {content}
        </button>
      ) : (
        // 미리보기 지도의 핀은 누를 수 없는 그림이다. 초점을 받지 않는다.
        <span role="img" aria-label={point.accessibleName} className={className}>
          {content}
        </span>
      )}
    </div>
  );
}

type MapOverlayProps = {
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
function MapOverlay({
  sdk,
  map,
  position,
  anchor,
  zIndex,
  onActivate,
  onHoverChange,
  children,
}: MapOverlayProps) {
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
