import * as React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cn } from '../../lib/utils';

export interface ImageSlideCaption {
  title: string;
  artist?: string;
  category?: string;
}

export interface ImageSliderProps extends React.HTMLAttributes<HTMLDivElement> {
  images: string[];
  captions?: ImageSlideCaption[];
  interval?: number;
}

const ImageSlider = React.forwardRef<HTMLDivElement, ImageSliderProps>(
  ({ images, captions, interval = 5000, className, ...props }, ref) => {
    const [currentIndex, setCurrentIndex] = React.useState(0);

    React.useEffect(() => {
      if (images.length <= 1) return;
      const timer = setInterval(() => {
        setCurrentIndex((prevIndex) =>
          prevIndex === images.length - 1 ? 0 : prevIndex + 1,
        );
      }, interval);

      return () => clearInterval(timer);
    }, [images, interval]);

    const safeIndex = images.length > 0 ? currentIndex % images.length : 0;
    const activeCaption = captions?.[safeIndex];

    return (
      <div
        ref={ref}
        className={cn(
          'relative w-full h-full overflow-hidden bg-[#F6EAD8]',
          className,
        )}
        {...props}
      >
        <AnimatePresence initial={false}>
          {images[safeIndex] && (
            <motion.img
              key={safeIndex}
              src={images[safeIndex]}
              alt={
                activeCaption
                  ? `${activeCaption.title}${activeCaption.artist ? ` — ${activeCaption.artist}` : ''}`
                  : `Slide ${safeIndex + 1}`
              }
              initial={{ opacity: 0, x: 50 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -50 }}
              transition={{ duration: 0.8, ease: 'easeInOut' }}
              className="absolute top-0 left-0 w-full h-full object-cover"
            />
          )}
        </AnimatePresence>

        {/* Soft bottom gradient for readable dots and artwork credit */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-[#1A1726]/75 via-[#1A1726]/30 to-transparent"
          aria-hidden="true"
        />

        {activeCaption && (
          <div className="pointer-events-none absolute bottom-10 left-5 right-5 text-[#FFF9EC]">
            {activeCaption.category && (
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#FCEB93]">
                {activeCaption.category}
              </div>
            )}
            <div className="mt-0.5 text-[15px] font-semibold leading-snug drop-shadow-sm">
              {activeCaption.title}
            </div>
            {activeCaption.artist && (
              <div className="text-[12.5px] italic text-[#FFF9EC]/85">
                {activeCaption.artist}
              </div>
            )}
          </div>
        )}

        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2 z-10">
          {images.map((_, index) => (
            <button
              key={index}
              type="button"
              onClick={() => setCurrentIndex(index)}
              className={cn(
                'h-2 rounded-full transition-all duration-300',
                safeIndex === index
                  ? 'w-5 bg-white shadow-sm'
                  : 'w-2 bg-white/55 hover:bg-white/90',
              )}
              aria-label={`Chuyển đến tranh số ${index + 1}`}
              aria-pressed={safeIndex === index}
            />
          ))}
        </div>
      </div>
    );
  },
);

ImageSlider.displayName = 'ImageSlider';

export { ImageSlider };
