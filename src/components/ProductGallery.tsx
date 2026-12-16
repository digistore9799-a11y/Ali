import { useEffect, useState } from 'react';
import { Expand, ImageIcon, X, ZoomIn, ZoomOut } from 'lucide-react';
import type { Product, ProductColor } from '../types/store.ts';
import { toPersianDigits } from '../lib/persian.ts';

interface ProductGalleryProps {
  product: Product;
  selectedColor: ProductColor;
}

export default function ProductGallery({ product, selectedColor }: ProductGalleryProps) {
  const images = product.images.length ? product.images : [];
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [colorPhoto, setColorPhoto] = useState<string | null>(selectedColor.imageUrl || null);
  const [imageZoom, setImageZoom] = useState(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setActiveImageIdx(0);
    setColorPhoto(selectedColor.imageUrl || null);
    setImageZoom(1);
    setLightboxOpen(false);
  }, [product.id]);

  useEffect(() => {
    if (selectedColor.imageUrl) {
      const idx = images.indexOf(selectedColor.imageUrl);
      if (idx >= 0) {
        setActiveImageIdx(idx);
        setColorPhoto(null);
      } else {
        setColorPhoto(selectedColor.imageUrl);
      }
      setImageZoom(1);
    } else {
      setColorPhoto(null);
    }
  }, [selectedColor.imageUrl, selectedColor.nameFa]);

  const currentSrc = colorPhoto || images[activeImageIdx] || images[0] || '';

  return (
    <>
      <div className="rounded-xl overflow-hidden border border-[#F3EFE6]/12 bg-[#16161A] p-3 sm:p-4 space-y-3">
        {images.length > 0 ? (
          <>
            <div className="relative aspect-[4/3] sm:aspect-[5/4] w-full rounded-lg overflow-hidden bg-[#121215]">
              <img
                src={currentSrc}
                alt={`${product.nameFa} - ${selectedColor.nameFa}`}
                referrerPolicy="no-referrer"
                onClick={() => setLightboxOpen(true)}
                className="w-full h-full object-cover transition-transform duration-200 cursor-zoom-in"
                style={{ transform: `scale(${imageZoom})` }}
              />

              {/* Image Zoom & Fullscreen Controls */}
              <div className="absolute bottom-3 left-3 flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#141418]/92 border border-[#F3EFE6]/14">
                <button
                  type="button"
                  onClick={() => setImageZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
                  aria-label="بزرگ‌نمایی تصویر"
                  className="p-1.5 rounded text-[#F3EFE6] hover:bg-[#24242B] cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setImageZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                  aria-label="کوچک‌نمایی تصویر"
                  className="p-1.5 rounded text-[#F3EFE6] hover:bg-[#24242B] cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                {imageZoom > 1 && (
                  <button
                    type="button"
                    onClick={() => setImageZoom(1)}
                    className="px-2 py-1 rounded text-[11px] text-[#C9A96E] hover:bg-[#24242B] cursor-pointer"
                  >
                    بازنشانی
                  </button>
                )}
                <span className="h-3.5 w-px bg-[#F3EFE6]/15 mx-0.5" />
                <button
                  type="button"
                  onClick={() => setLightboxOpen(true)}
                  aria-label="نمایش تمام‌صفحه"
                  className="p-1.5 rounded text-[#F3EFE6] hover:bg-[#24242B] cursor-pointer"
                >
                  <Expand className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Selected Color Indicator */}
              <div className="absolute bottom-3 right-3 flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#141418]/92 border border-[#F3EFE6]/14 text-[11px] text-[#F3EFE6]">
                <span
                  className="w-3 h-3 rounded-full border border-[#F3EFE6]/30 shrink-0"
                  style={{ backgroundColor: selectedColor.hex }}
                />
                <span>رنگ: {selectedColor.nameFa}</span>
              </div>

              {images.length > 1 && (
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#141418]/90 border border-[#F3EFE6]/12 text-[11px] text-[#C8C2B6] tabular-nums">
                  {toPersianDigits(activeImageIdx + 1)} / {toPersianDigits(images.length)}
                </div>
              )}
            </div>

            {images.length > 1 && (
              <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
                {images.map((src, idx) => (
                  <button
                    key={`${src}-${idx}`}
                    type="button"
                    onClick={() => {
                      setColorPhoto(null);
                      setActiveImageIdx(idx);
                      setImageZoom(1);
                    }}
                    className={`w-16 h-16 sm:w-20 sm:h-20 rounded-lg overflow-hidden border shrink-0 transition-opacity cursor-pointer ${
                      idx === activeImageIdx
                        ? 'border-[#C9A96E] opacity-100'
                        : 'border-[#F3EFE6]/10 opacity-60 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={src}
                      alt={`${product.nameFa} - تصویر ${idx + 1}`}
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="aspect-[4/3] w-full rounded-lg bg-[#1D1D22] flex flex-col items-center justify-center text-center p-6 border border-[#F3EFE6]/10">
            <ImageIcon className="w-8 h-8 text-[#C9A96E] mb-2" />
            <p className="text-sm text-[#C8C2B6]">هنوز تصویری برای این محصول ثبت نشده است.</p>
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {lightboxOpen && currentSrc && (
        <div
          onClick={() => setLightboxOpen(false)}
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4 sm:p-8"
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="بستن"
            className="absolute top-5 left-5 p-2.5 rounded-lg bg-[#1C1C22] text-[#F3EFE6] border border-[#F3EFE6]/15 hover:bg-[#272730] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={currentSrc}
            alt={product.nameFa}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] max-w-[92vw] rounded-xl object-contain border border-[#F3EFE6]/12"
          />
        </div>
      )}
    </>
  );
}
