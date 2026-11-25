import React, { forwardRef } from 'react';
import { CursorMode, SceneDebugState } from '../../types/index.js';

interface GalleryCanvasProps {
  cursorMode: CursorMode;
  introReady: boolean;
  webglUnavailable?: boolean;
  onSwitchToList?: () => void;
  debugScene?: SceneDebugState;
}

export const GalleryCanvas = forwardRef<HTMLDivElement, GalleryCanvasProps>(
  (
    {
      cursorMode,
      introReady,
      webglUnavailable = false,
      onSwitchToList,
      debugScene,
    },
    ref,
  ) => {
    return (
      <main
        id="gallery"
        ref={ref}
        className={
          cursorMode === 'grabbing'
            ? 'cursor-grabbing'
            : cursorMode === 'pointer'
              ? 'cursor-pointer'
              : ''
        }
        data-mode={debugScene?.mode ?? 'intro'}
        data-theta={debugScene?.theta ?? 0.14}
        data-focused-print={debugScene?.focusedPrintId ?? ''}
        aria-label="Hành lang phòng trưng bày 3D uốn cong L'ARTIQUE"
      >
        <div id="veil" className={introReady ? 'is-cleared' : ''} />

        {webglUnavailable && (
          <div className="webgl-fallback-overlay" role="status">
            <div className="webgl-fallback-card">
              <div className="webgl-fallback-kicker">PHÒNG TRIỂN LÃM 3D</div>
              <h2 className="webgl-fallback-title">
                Trình duyệt đang tạm ngắt WebGL 3D
              </h2>
              <p className="webgl-fallback-desc">
                Không gian 3D cần WebGL (tăng tốc phần cứng) để hiển thị. Bạn có
                thể tải lại trang hoặc xem trọn bộ 17 tác phẩm ở chế độ Danh
                sách ngay lập tức.
              </p>
              <div className="webgl-fallback-actions">
                {onSwitchToList && (
                  <button
                    type="button"
                    className="drawer-checkout-btn"
                    style={{ width: 'auto', padding: '0 22px' }}
                    onClick={onSwitchToList}
                  >
                    XEM CHẾ ĐỘ DANH SÁCH →
                  </button>
                )}
                <button
                  type="button"
                  className="chip-btn"
                  onClick={() => window.location.reload()}
                >
                  TẢI LẠI PHÒNG 3D
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    );
  },
);

GalleryCanvas.displayName = 'GalleryCanvas';
