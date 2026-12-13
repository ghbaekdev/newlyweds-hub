/**
 * 카카오 지도 JavaScript SDK 중 이 프로젝트가 쓰는 부분만의 타입.
 * 새 API를 쓰게 되면 여기에 더한다. https://apis.map.kakao.com/web/documentation/
 */
declare namespace kakao.maps {
  function load(callback: () => void): void;

  class LatLng {
    constructor(lat: number, lng: number);
    getLat(): number;
    getLng(): number;
  }

  class LatLngBounds {
    constructor(sw?: LatLng, ne?: LatLng);
    getSouthWest(): LatLng;
    getNorthEast(): LatLng;
  }

  type MapOptions = {
    center: LatLng;
    level?: number;
    draggable?: boolean;
    scrollwheel?: boolean;
    disableDoubleClickZoom?: boolean;
  };

  class Map {
    constructor(container: HTMLElement, options: MapOptions);
    getBounds(): LatLngBounds;
    setBounds(
      bounds: LatLngBounds,
      paddingTop?: number,
      paddingRight?: number,
      paddingBottom?: number,
      paddingLeft?: number,
    ): void;
    /** 부드럽게 옮긴다. 영역을 주면 필요한 만큼 확대·축소도 한다. */
    panTo(target: LatLng | LatLngBounds, padding?: number): void;
    setCenter(center: LatLng): void;
    getLevel(): number;
    setLevel(level: number, options?: { anchor?: LatLng; animate?: boolean }): void;
    setDraggable(draggable: boolean): void;
    setZoomable(zoomable: boolean): void;
    relayout(): void;
  }

  type CustomOverlayOptions = {
    content: HTMLElement;
    position: LatLng;
    xAnchor?: number;
    yAnchor?: number;
    zIndex?: number;
    clickable?: boolean;
  };

  class CustomOverlay {
    constructor(options: CustomOverlayOptions);
    setMap(map: Map | null): void;
    setPosition(position: LatLng): void;
    getPosition(): LatLng;
    setZIndex(zIndex: number): void;
  }

  namespace event {
    function addListener(target: Map, type: string, handler: () => void): void;
    function removeListener(target: Map, type: string, handler: () => void): void;
  }
}

interface Window {
  kakao?: typeof kakao;
}
