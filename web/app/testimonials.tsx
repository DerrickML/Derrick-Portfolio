'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Expand, Pause, Play, Quote, X } from 'lucide-react';
import useEmblaCarousel from 'embla-carousel-react';
import AutoScroll from 'embla-carousel-auto-scroll';
import { image, type Testimonial, type TestimonialSettings } from './types';

type Props = {
  title: string;
  settings: TestimonialSettings;
  preview?: Testimonial[];
};

export default function Testimonials({ title, settings, preview }: Props) {
  const [feed, setFeed] = useState<Testimonial[]>([]);
  useEffect(() => {
    if (preview) return;
    const abort = new AbortController();
    fetch('/api/testimonials', { signal: abort.signal })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => {
        if (Array.isArray(data))
          setFeed(data.filter((item) => typeof item?.quote === 'string' && item.quote.trim()));
      })
      .catch(() => setFeed([]));
    return () => abort.abort();
  }, [preview]);

  const quotes = preview || feed;
  return quotes.length ? <Slider title={title} settings={settings} quotes={quotes} /> : null;
}

function Author({ item, settings }: { item: Testimonial; settings: TestimonialSettings }) {
  const [failed, setFailed] = useState(false);
  const initials = item.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('');
  const src = settings.avatar === 'image' && !failed && image(item.image || settings.placeholderImage);
  return (
    <figcaption>
      {settings.avatar !== 'none' &&
        (src ? (
          <img alt="" src={src} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
        ) : (
          initials && (
            <span className="initials" aria-hidden="true">
              {initials}
            </span>
          )
        ))}
      <div>
        <strong>{item.name}</strong>
        {settings.showTitle && item.title && <span>{item.title}</span>}
      </div>
    </figcaption>
  );
}

function Slider({ title, settings, quotes }: Omit<Props, 'preview'> & { quotes: Testimonial[] }) {
  const multiple = quotes.length > 1;
  const region = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [reading, read] = useState<Testimonial>();
  const [hovered, hover] = useState(false);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const auto = useMemo(
    () =>
      AutoScroll({
        playOnInit: false,
        direction: settings.direction === 'right' ? 'backward' : 'forward',
        speed: settings.speed / 60,
        startDelay: 0,
        stopOnFocusIn: false,
      }),
    [settings.direction, settings.speed]
  );
  const [viewport, api] = useEmblaCarousel({ loop: multiple, align: 'start', watchDrag: multiple }, [auto]);

  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const reset = () => setPlaying(multiple && settings.autoplay && !motion.matches);
    reset();
    motion.addEventListener('change', reset);
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    observer.observe(region.current!);
    if (location.hash === '#testimonials') region.current?.scrollIntoView({ behavior: 'instant' });
    return () => {
      motion.removeEventListener('change', reset);
      observer.disconnect();
    };
  }, [multiple, settings.autoplay]);

  useEffect(() => {
    if (!api || !multiple) return;
    const pause = () => setPlaying(false);
    const sync = () => {
      const scroll = api.plugins().autoScroll;
      if (playing && visible && !document.hidden && !reading && !(hovered && settings.pauseOnHover)) {
        scroll.play();
      } else scroll.stop();
    };
    sync();
    api.on('reInit', sync).on('pointerDown', pause).on('slideFocusStart', pause);
    document.addEventListener('visibilitychange', sync);
    return () => {
      api.off('reInit', sync).off('pointerDown', pause).off('slideFocusStart', pause);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [api, multiple, playing, visible, reading, hovered, settings.pauseOnHover]);

  useEffect(() => {
    if (reading) dialog.current?.showModal();
  }, [reading]);

  function step(next: boolean) {
    setPlaying(false);
    api?.plugins().autoScroll.stop();
    const instant = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (next) api?.scrollNext(instant);
    else api?.scrollPrev(instant);
  }

  function togglePlayback() {
    if (playing && api) {
      api.plugins().autoScroll.stop();
      api.scrollTo(api.selectedScrollSnap(), matchMedia('(prefers-reduced-motion: reduce)').matches);
    }
    setPlaying(!playing);
  }

  // Leave one more slide than fits in the viewport so Embla can loop without duplicating quotes.
  const columns = Math.max(
    1,
    Math.min(quotes.length - 1, { compact: 3, comfortable: 2, spotlight: 1 }[settings.layout])
  );
  return (
    <section
      id="testimonials"
      ref={region}
      className="about"
      aria-labelledby="testimonials-title"
      aria-roledescription={multiple ? 'carousel' : undefined}
      data-style={settings.style}
      data-columns={columns}
    >
      <div className="wrap band">
        <div className="review-heading">
          <h2 id="testimonials-title">
            {title}
            <span>.</span>
          </h2>
          {multiple && (
            <div className="review-controls">
              <button
                type="button"
                className="icon"
                title="Previous testimonial"
                aria-label="Previous testimonial"
                onClick={() => step(false)}
              >
                <ArrowLeft />
              </button>
              <button
                type="button"
                className="icon"
                title={playing ? 'Pause slider' : 'Play slider'}
                aria-label={playing ? 'Pause slider' : 'Play slider'}
                onClick={togglePlayback}
              >
                {playing ? <Pause size={18} /> : <Play size={18} />}
              </button>
              <button
                type="button"
                className="icon"
                title="Next testimonial"
                aria-label="Next testimonial"
                onClick={() => step(true)}
              >
                <ArrowRight />
              </button>
            </div>
          )}
        </div>
        <div
          className="review-viewport"
          ref={viewport}
          onMouseEnter={() => hover(true)}
          onMouseLeave={() => hover(false)}
        >
          <div className="review-track">
            {quotes.map((item, index) => (
              <div
                className="review-slide"
                key={index}
                role="group"
                aria-label={index + 1 + ' of ' + quotes.length}
              >
                <figure>
                  <div className="review-top">
                    <Quote className="review-mark" size={29} />
                    <button
                      className="icon"
                      title="Read full testimonial"
                      aria-label={'Read full testimonial ' + (item.name || index + 1)}
                      onClick={() => read(item)}
                    >
                      <Expand size={18} />
                    </button>
                  </div>
                  <blockquote>{item.quote}</blockquote>
                  <Author item={item} settings={settings} />
                </figure>
              </div>
            ))}
          </div>
        </div>
        <dialog ref={dialog} aria-label="Full testimonial" onClose={() => read(undefined)}>
          {reading && (
            <figure>
              <div className="review-top">
                <Quote className="review-mark" size={29} />
                <button
                  className="icon"
                  title="Close"
                  aria-label="Close"
                  onClick={() => dialog.current?.close()}
                >
                  <X />
                </button>
              </div>
              <blockquote>{reading.quote}</blockquote>
              <Author item={reading} settings={settings} />
            </figure>
          )}
        </dialog>
      </div>
    </section>
  );
}
