import { bounds, clampScale, layoutPages, MAX_SCALE, MIN_SCALE, nextQuarter, PAGE_GAP, rotatedImageBox, rotatedSize, visiblePages, zoomAround } from './zoom';

describe('viewer geometry', () => {
  it('scale is limited to [1, 5] (zooming out returns to fit-width)', () => {
    expect(clampScale(0.3)).toBe(MIN_SCALE);
    expect(clampScale(9)).toBe(MAX_SCALE);
    expect(clampScale(2)).toBe(2);
  });

  it('bounds: at fit-width no horizontal movement; tall content scrolls; zoomed content pans both ways', () => {
    expect(bounds(1, 400, 800, 400, 3000)).toEqual({ minX: 0, maxX: 0, minY: -2200, maxY: 0 });
    expect(bounds(2, 400, 800, 400, 3000)).toEqual({ minX: -400, maxX: 0, minY: -5200, maxY: 0 });
  });

  it('bounds: content shorter than the viewport is centered vertically', () => {
    expect(bounds(1, 400, 800, 400, 300)).toEqual({ minX: 0, maxX: 0, minY: 250, maxY: 250 });
  });

  it('pinch keeps the point under the fingers fixed', () => {
    // Content point under (100, 200) at scale 1, translation (0, -50) is (100, 250).
    const t = zoomAround(1, 0, -50, 2, 100, 200, 100, 200);
    expect(t).toEqual({ x: -100, y: -300 });
    expect((100 - t.x) / 2).toBe(100);
    expect((200 - t.y) / 2).toBe(250);
    // Moving the fingers while pinching pans as well.
    expect(zoomAround(1, 0, 0, 1, 100, 100, 130, 80)).toEqual({ x: 30, y: -20 });
  });

  it('pages are stacked at the viewport width with gaps; visibility follows scroll and zoom', () => {
    const { tops, heights, total } = layoutPages([{ width: 100, height: 200 }, { width: 100, height: 200 }, { width: 200, height: 100 }], 216);
    expect(heights).toEqual([400, 400, 100]);
    expect(tops).toEqual([PAGE_GAP, 416, 824]);
    expect(total).toBe(932);
    expect(visiblePages(tops, heights, 1, 0, 300)).toEqual([0, 0, 0]);
    expect(visiblePages(tops, heights, 1, -500, 300)).toEqual([1, 1, 1]);
    expect(visiblePages(tops, heights, 1, -650, 300)).toEqual([1, 2, 1]);
    expect(visiblePages(tops, heights, 2, -1700, 300)).toEqual([2, 2, 2]);
  });

  it('the current page is the one at the viewport center, not the first sliver at the top', () => {
    const { tops, heights } = layoutPages([{ width: 100, height: 200 }, { width: 100, height: 200 }, { width: 100, height: 200 }], 216);
    // Viewport 300 high scrolled to y = 400..700: a sliver of page 0 at the top, page 1 fills the rest.
    expect(visiblePages(tops, heights, 1, -400, 300)).toEqual([0, 1, 1]);
    expect(visiblePages([], [], 1, 0, 300)).toEqual([-1, -1, -1]);
  });
});

describe('viewer rotation', () => {
  it('quarter turns cycle 0 → 90 → 180 → 270 → 0', () => {
    expect([nextQuarter(0), nextQuarter(1), nextQuarter(2), nextQuarter(3)]).toEqual([1, 2, 3, 0]);
  });

  it('odd turns swap a page\'s width and height; the layout then fits the rotated page to the width', () => {
    const a4 = { width: 595, height: 842 };
    expect(rotatedSize(a4, 0)).toEqual(a4);
    expect(rotatedSize(a4, 2)).toEqual(a4);
    expect(rotatedSize(a4, 1)).toEqual({ width: 842, height: 595 });
    expect(rotatedSize(a4, 3)).toEqual({ width: 842, height: 595 });
    // A portrait page turned sideways becomes a short, wide slot at fit-width.
    const { heights } = layoutPages([rotatedSize(a4, 1)], 400 + 2 * PAGE_GAP);
    expect(heights[0]).toBeCloseTo((400 * 595) / 842, 6);
  });

  it('the image box, turned around its centre, exactly covers the slot', () => {
    expect(rotatedImageBox(400, 283, 0)).toEqual({ width: 400, height: 283, left: 0, top: 0, rotate: '0deg' });
    expect(rotatedImageBox(400, 283, 2)).toEqual({ width: 400, height: 283, left: 0, top: 0, rotate: '180deg' });
    const b = rotatedImageBox(400, 283, 1);
    expect(b).toEqual({ width: 283, height: 400, left: 58.5, top: -58.5, rotate: '90deg' });
    // Centre stays at the slot's centre; after a quarter turn the box spans 400×283.
    expect([b.left + b.width / 2, b.top + b.height / 2]).toEqual([200, 141.5]);
    expect(rotatedImageBox(400, 283, 3).rotate).toBe('270deg');
  });
});
