import React from 'react';
import { FRAME_OPTIONS, FrameOptionId, SizeOption } from '../../data/prints';
import { PrintCrop } from './PrintCrop';

export type RoomSceneId = 'wall' | 'living' | 'desk';

export const ROOM_SCENES: readonly { id: RoomSceneId; label: string }[] = [
  { id: 'wall', label: 'Tường trống' },
  { id: 'living', label: 'Phòng khách' },
  { id: 'desk', label: 'Bàn làm việc' },
] as const;

/** Real-world proportional artwork width (%) inside each interior mockup by print size. */
const SIZE_ROOM_WIDTH_PCT: Record<RoomSceneId, Record<SizeOption, number>> = {
  wall: {
    '30 × 42 cm (A3)': 66,
    '42 × 60 cm (A2)': 76,
    '60 × 84 cm (A1)': 86,
    '84 × 119 cm (A0)': 96,
  },
  living: {
    '30 × 42 cm (A3)': 21,
    '42 × 60 cm (A2)': 27,
    '60 × 84 cm (A1)': 34,
    '84 × 119 cm (A0)': 42,
  },
  desk: {
    '30 × 42 cm (A3)': 24,
    '42 × 60 cm (A2)': 31,
    '60 × 84 cm (A1)': 38,
    '84 × 119 cm (A0)': 45,
  },
};

interface RoomPreviewProps {
  printId: number;
  frame: FrameOptionId;
  size: SizeOption;
  roomScene: RoomSceneId;
  frameSwitching: boolean;
  isFlying: boolean;
  detailsShown: boolean;
  isOpen: boolean;
  heroFrameRef: React.RefObject<HTMLDivElement | null>;
  onSelectRoom: (scene: RoomSceneId) => void;
}

export function RoomPreview({
  printId,
  frame,
  size,
  roomScene,
  frameSwitching,
  isFlying,
  detailsShown,
  isOpen,
  heroFrameRef,
  onSelectRoom,
}: RoomPreviewProps) {
  const selectedFrameOption =
    FRAME_OPTIONS.find((f) => f.id === frame) ?? FRAME_OPTIONS[0];
  const frameClass =
    frame === 'Classic Frame'
      ? 'frame-preview-classic'
      : frame === 'Framed Canvas'
        ? 'frame-preview-canvas'
        : 'frame-preview-unframed';

  const activeScene: RoomSceneId = isFlying ? 'wall' : roomScene;
  const sizeShort = size.split(' (')[0];
  const roomArtWidthPct = SIZE_ROOM_WIDTH_PCT[activeScene][size] ?? 30;

  return (
    <div className="room-preview-root">
      {activeScene === 'wall' ? (
        <div className="page-hero-stage">
          <PrintCrop
            ref={heroFrameRef}
            printId={printId}
            className={`page-hero-frame ${frameClass} ${frameSwitching ? 'is-frame-switching' : ''} ${isFlying ? 'is-flying-hidden' : ''}`}
          />
        </div>
      ) : (
        <div
          className={`room-mockup-stage is-${activeScene}`}
          data-testid={`room-mockup-${activeScene}`}
          aria-label={`Xem tranh trong bối cảnh ${activeScene === 'living' ? 'phòng khách' : 'bàn làm việc'}`}
        >
          {/* Soft architectural sunlight wash across the room wall */}
          <div className="room-sunlight-wash" aria-hidden="true" />

          {/* Hanging artwork scaled proportionally to selected size & styled with selected frame */}
          <div
            className="room-art-anchor"
            style={{ width: `${roomArtWidthPct}%` }}
          >
            <PrintCrop
              printId={printId}
              className={`room-art-frame ${frameClass} ${frameSwitching ? 'is-frame-switching' : ''}`}
            />
          </div>

          {activeScene === 'living' && (
            <div className="room-furniture-living" aria-hidden="true">
              {/* Warm plaster wainscot & oak floor line */}
              <div className="room-baseboard" />
              <div className="room-floor-oak" />
              {/* Minimalist architectural linen sofa */}
              <div className="living-sofa">
                <div className="living-sofa-back" />
                <div className="living-cushion living-cushion-left" />
                <div className="living-cushion living-cushion-right" />
                <div className="living-sofa-seat" />
                <div className="living-sofa-arm living-sofa-arm-l" />
                <div className="living-sofa-arm living-sofa-arm-r" />
                <div className="living-sofa-leg living-sofa-leg-l" />
                <div className="living-sofa-leg living-sofa-leg-r" />
              </div>
              {/* Travertine side table & terracotta ceramic vase */}
              <div className="living-side-table">
                <div className="living-vase">
                  <div className="living-branch" />
                </div>
                <div className="living-table-top" />
                <div className="living-table-pedestal" />
              </div>
            </div>
          )}

          {activeScene === 'desk' && (
            <div className="room-furniture-desk" aria-hidden="true">
              <div className="desk-lamp">
                <div className="desk-lamp-glow" />
                <div className="desk-lamp-shade" />
                <div className="desk-lamp-stem" />
                <div className="desk-lamp-base" />
              </div>
              <div className="desk-books">
                <div className="desk-book desk-book-top" />
                <div className="desk-book desk-book-bottom" />
              </div>
              <div className="desk-mug" />
              <div className="desk-laptop">
                <div className="desk-laptop-screen" />
                <div className="desk-laptop-base" />
              </div>
              <div className="desk-surface" />
              <div className="desk-front-edge" />
            </div>
          )}

          <div className="room-scale-badge">
            {sizeShort} · {selectedFrameOption.label}
          </div>
        </div>
      )}

      {/* Room scene selector bar ("Xem tranh trong nhà") */}
      <div
        className={`room-switcher-bar page-details-fade ${detailsShown ? 'is-shown' : ''}`}
      >
        <div className="room-switcher-header">
          <span className="room-switcher-title">Xem tranh trong nhà</span>
          <span key={`${frame}-${size}`} className="room-switcher-spec">
            {selectedFrameOption.label} · {sizeShort}
          </span>
        </div>
        <div
          className="room-switcher-pills"
          role="tablist"
          aria-label="Chọn bối cảnh xem tranh trong nhà"
        >
          {ROOM_SCENES.map((scene) => (
            <button
              key={scene.id}
              type="button"
              role="tab"
              aria-selected={activeScene === scene.id}
              className={`room-switcher-pill ${activeScene === scene.id ? 'is-active' : ''}`}
              onClick={() => onSelectRoom(scene.id)}
              tabIndex={isOpen ? 0 : -1}
              data-testid={`room-tab-${scene.id}`}
            >
              {scene.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
