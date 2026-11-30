"use client";

import { useState } from "react";

type ZoomImageProps = {
  src: string;
  alt: string;
  className?: string;
};

// Картинка открывается поверх страницы, чтобы не уходить на новую вкладку
export default function ZoomImage({ src, alt, className }: ZoomImageProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <img
        src={src}
        alt={alt}
        className={className}
        loading="lazy"
        onClick={() => setOpen(true)}
      />
      {open ? (
        <div
          className="kjar-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="Просмотр картинки"
          onClick={() => setOpen(false)}
        >
          <img className="kjar-lightbox__img" src={src} alt={alt} />
          <button
            type="button"
            className="kjar-lightbox__close"
            onClick={() => setOpen(false)}
            aria-label="Закрыть"
          >
            ×
          </button>
        </div>
      ) : null}
    </>
  );
}
