import React, { useEffect, useId, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { HomepageContent } from './Homepage';
import './HomepagePreview.css';

const backgrounds = [
  {
    src: '/backgrounds/optimized/img_8616.jpg',
    size: [1000, 800],
    lights: [
      '164,94 211,94 334,188 598,334 674,383 714,427 741,535 645,582 488,423 294,220',
      '942,99 995,99 761,571 587,565',
    ],
  },
  {
    src: '/backgrounds/optimized/img_2086.jpg',
    size: [750, 1000],
    lights: [
      '467,114 482,116 443,360 380,631 209,646 232,535 325,401',
      '460,318 513,318 516,366 460,366',
    ],
  },
  {
    src: '/backgrounds/optimized/img_1845.jpg',
    size: [1000, 750],
    lights: [
      '343,568 189,578 141,538 143,489 171,466 359,516 473,511 495,429 703,435 795,463 815,522 629,547 658,582 419,606 443,569',
      '388,284 445,269 469,309 456,348 375,352',
    ],
  },
  {
    src: '/backgrounds/optimized/img_8539.jpg',
    size: [750, 1000],
    lights: [
      '510,146 524,151 458,441 339,731 157,995 0,1000 65,854 257,599',
      '591,144 609,141 534,356 455,597 381,744 267,925 74,995 200,716 359,470',
    ],
  },
];

function PhotoLights({ photo }) {
  const [width, height] = photo.size;
  const maskId = useId();
  const blurId = useId();

  return (
    <svg className="preview-light-image" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="xMidYMid slice">
      <defs>
        <filter id={blurId}>
          <feGaussianBlur stdDeviation="9" />
        </filter>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width={width} height={height}>
          <g fill="white" filter={`url(#${blurId})`}>
            {photo.lights.map((points) => <polygon key={points} points={points} />)}
          </g>
        </mask>
      </defs>
      <image href={photo.src} width={width} height={height} mask={`url(#${maskId})`} />
    </svg>
  );
}

function HomepagePreview({ mode, showPreviewNav = true }) {
  const pixels = useRef(null);
  const light = useRef(null);
  const pendingFrame = useRef(null);
  const cursor = useRef(null);
  const nextImage = useRef(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [split, setSplit] = useState(47);
  const [photoError, setPhotoError] = useState('');
  const photo = backgrounds[photoIndex];

  useEffect(() => () => {
    if (pendingFrame.current !== null) cancelAnimationFrame(pendingFrame.current);
  }, []);

  function changePhoto() {
    setPhotoIndex((index) => (index + 1) % backgrounds.length);
    setPhotoError('');
  }

  function handlePhotoLoad({ currentTarget: image }) {
    const upcoming = new Image();
    upcoming.fetchPriority = 'low';
    upcoming.src = backgrounds[(photoIndex + 1) % backgrounds.length].src;
    nextImage.current = upcoming;

    const canvas = pixels.current;
    if (!canvas) return;

    const scale = 192 / Math.max(image.naturalWidth, image.naturalHeight);
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  }

  function moveSpotlight(event) {
    if (event.pointerType === 'touch') return;

    const frame = event.currentTarget;
    cursor.current = { x: event.clientX, y: event.clientY };
    if (pendingFrame.current !== null) return;

    pendingFrame.current = requestAnimationFrame(() => {
      pendingFrame.current = null;
      const layer = light.current;
      if (!layer) return;

      const { left, top, width, height } = frame.getBoundingClientRect();
      layer.style.setProperty('--light-x', `${cursor.current.x - left - width / 2}px`);
      layer.style.setProperty('--light-y', `${cursor.current.y - top - height / 2}px`);
    });
  }

  function resetSpotlight() {
    if (pendingFrame.current !== null) {
      cancelAnimationFrame(pendingFrame.current);
      pendingFrame.current = null;
    }

    light.current?.style.removeProperty('--light-x');
    light.current?.style.removeProperty('--light-y');
  }

  const isPixel = mode === 'pixel';

  return (
    <main
      className={`homepage-preview homepage-preview--${mode}`}
      onPointerMove={isPixel ? undefined : moveSpotlight}
      onPointerLeave={isPixel ? undefined : resetSpotlight}
      style={{ '--split': `${split}%` }}
    >
      <div className="preview-scene" aria-hidden="true" key={`${mode}:${photo.src}`}>
        <img
          className="preview-photo"
          src={photo.src}
          alt=""
          fetchPriority="high"
          decoding="async"
          onLoad={handlePhotoLoad}
          onError={() => {
            setPhotoIndex(0);
            setPhotoError('That background could not be opened.');
          }}
        />
        {isPixel ? (
          <>
            <canvas ref={pixels} className="preview-pixels" />
            <div className="preview-seam" />
          </>
        ) : (
          <div className="preview-light" ref={light}>
            <PhotoLights photo={photo} />
          </div>
        )}
      </div>

      {showPreviewNav && (
        <nav className="preview-nav" aria-label="Landing page previews">
          <NavLink to="/preview/original">Original</NavLink>
          <div className="preview-modes">
            <NavLink to="/preview/spotlight">Spotlight</NavLink>
            <NavLink to="/preview/pixel">Pixel split</NavLink>
          </div>
        </nav>
      )}

      <div className="preview-content">
        <HomepageContent />
      </div>

      <footer className="preview-footer">
        {isPixel && (
          <label className="preview-slider">
            <span>Photo</span>
            <input
              aria-label="Pixel split"
              type="range"
              min="0"
              max="100"
              value={split}
              onChange={(event) => setSplit(Number(event.target.value))}
            />
            <span>Pixels</span>
          </label>
        )}
        <button className="preview-picker" type="button" onClick={changePhoto}>
          Change background
        </button>
        {photoError && <p className="preview-error" role="alert">{photoError}</p>}
      </footer>
    </main>
  );
}

export default HomepagePreview;
