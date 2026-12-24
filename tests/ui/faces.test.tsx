// The faces people pick, and the leaf they sit on.

import { render, screen } from '@testing-library/react-native';

import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { tokens } from '../../src/theme/tokens';
import { faceParts } from '../../src/ui/art/faceParts';
import { LeafAvatar, leafHeight } from '../../src/ui/art/LeafAvatar';
import { FaceAvatar } from '../../src/ui/FaceAvatar';
import { ageGroupOf, defaultFace, FACES, faceLabel } from '../../src/ui/faces';

const hidden = { includeHiddenElements: true } as const;
const countNodes = (node: unknown): number => {
  if (Array.isArray(node)) return node.reduce<number>((sum, child) => sum + countNodes(child), 0);
  if (typeof node !== 'object' || node === null) return 0;
  return 1 + countNodes((node as { children?: unknown }).children);
};

describe('the faces', () => {
  it('has twenty-four, and keeps the first twelve where saved people expect them', () => {
    expect(FACES).toHaveLength(24);
    expect(FACES.slice(0, 12).map((face) => face.label)).toEqual([
      'boy in a school shirt',
      'girl with two plaits',
      'man with a moustache',
      'woman with long hair, a bindi and a dupatta',
      'man with a turban and beard',
      'woman with glasses and a bun',
      'grandfather with glasses and a white moustache',
      'grandmother with glasses and a grey bun',
      'grandfather with a white beard',
      'grandmother with a long grey plait',
      'boy with curly hair',
      'girl with a short bob',
    ]);
  });

  it('describes each one differently in every language, and never names a religion', () => {
    for (const lang of ['English', 'Hindi', 'Hinglish'] as const) {
      const labels = FACES.map((_, index) => faceLabel(index, lang));
      expect(new Set(labels).size).toBe(FACES.length);
      for (const label of labels) expect(label).not.toMatch(/hindu|muslim|sikh|christian|हिंदू|मुस्लिम|सिख|ईसाई/i);
    }
    expect(faceLabel(2)).toBe('Face 3: man with a moustache');
    expect(faceLabel(2, 'Hindi')).toMatch(/^चेहरा 3: [ऀ-ॿ ,]+$/);
    expect(faceLabel(2, 'Hinglish')).toMatch(/^Chehra 3: /);
  });

  it('uses words that fit whoever a face is given to', () => {
    // The toddler starts off girls and boys alike, so nothing in its words may be only for a boy.
    expect(defaultFace(3, 'Female')).toBe(defaultFace(3, 'Male'));
    const toddler = defaultFace(3);
    expect(faceLabel(toddler, 'Hindi')).not.toMatch(/बच्चा|बच्ची|लड़का|लड़की|वाला|वाली/);
    expect(faceLabel(toddler, 'Hinglish')).not.toMatch(/bachcha|bachchi|ladka|ladki|wala|wali/);
    // "Bow" is not a word in Hindi.
    expect(faceLabel(defaultFace(0, 'Female'), 'Hindi')).toMatch(/रिबन/);
  });

  it('draws no two faces the same, with no broken shapes', () => {
    const drawings = FACES.map((face) => JSON.stringify(faceParts(face)));
    expect(new Set(drawings).size).toBe(FACES.length);
    for (const drawing of drawings) expect(drawing).not.toMatch(/NaN|undefined|Infinity/);
  });

  it('works a face out once and keeps it', () => {
    expect(faceParts(FACES[5])).toBe(faceParts(FACES[5]));
  });
});

describe('defaultFace', () => {
  it.each([
    [0, 'Female', 'baby girl with a bow'],
    [1, 'Male', 'baby boy'],
    [3, 'Female', 'toddler with a fringe'],
    [8, 'Male', 'boy in a school shirt'],
    [8, 'Female', 'girl with two plaits'],
    [16, 'Male', 'teenage boy'],
    [30, 'Female', 'woman with long hair, a bindi and a dupatta'],
    [48, 'Female', 'woman with glasses and a bun'],
    [50, 'Male', 'man with a moustache'],
    [72, 'Female', 'grandmother with glasses and a grey bun'],
    [78, 'Male', 'grandfather with glasses and a white moustache'],
  ] as const)('at %i, %s: %s', (age, gender, label) => {
    expect(FACES[defaultFace(age, gender)].label).toBe(label);
  });

  it('fits the age for every age and gender', () => {
    for (const gender of ['Female', 'Male', 'Other', 'Unspecified'] as const) {
      for (let age = 0; age <= 110; age++) {
        const group = FACES[defaultFace(age, gender)].ageGroup;
        // At eighteen and nineteen a teenager's face still fits.
        if (age < 16) expect({ age, gender, group }).toEqual({ age, gender, group: 'child' });
        if (age >= 20) expect({ age, gender, group }).toEqual({ age, gender, group: ageGroupOf(age) });
      }
    }
  });

  it('is a grown-up, never a schoolboy, when nothing is known yet', () => {
    for (const age of [undefined, null, Number.NaN, -1]) {
      expect(FACES[defaultFace(age)].ageGroup).toBe('adult');
    }
  });
});

describe('LeafAvatar', () => {
  it('is only a picture unless it is given words', async () => {
    await render(<LeafAvatar face={2} size={56} />);

    expect(screen.queryByRole('image')).toBeNull();
    const leaf = screen.getByTestId('leaf-avatar', hidden);
    expect(leaf.props.accessible).toBe(false);
    expect(leaf.props.importantForAccessibility).toBe('no-hide-descendants');
  });

  it('reads out the words it is given', async () => {
    await render(<LeafAvatar face={2} size={56} label={faceLabel(2)} />);

    expect(screen.getByRole('image', { name: 'Face 3: man with a moustache' })).toBeOnTheScreen();
  });

  it('is as wide as it is told, and a leaf tall', async () => {
    await render(<LeafAvatar face={2} size={56} label="Papa" />);

    expect(screen.getByRole('image')).toHaveStyle({ width: 56, height: leafHeight(56) });
    expect(leafHeight(100)).toBeGreaterThan(100);
  });

  it('keeps its size when a ring comes or goes, and draws each ring its own way', async () => {
    const ui = (ring: 'none' | 'has' | 'family' | 'you') => (
      <ThemeProvider initialMode="dark">
        <LeafAvatar face={2} size={56} ring={ring} label="Papa" />
      </ThemeProvider>
    );
    const view = await render(ui('none'));
    const viewBox = () => JSON.stringify(screen.toJSON()).match(/"vbWidth":\d+/)?.[0];
    const before = viewBox();
    expect(before).toBeDefined();
    expect(screen.queryByTestId(/leaf-ring/, hidden)).toBeNull();

    const rings: string[] = [];
    for (const ring of ['has', 'family', 'you'] as const) {
      await view.rerender(ui(ring));
      expect(viewBox()).toBe(before);
      const { stroke, strokeDasharray } = screen.getByTestId(`leaf-ring-${ring}`, hidden).props;
      rings.push(JSON.stringify({ stroke, strokeDasharray }));
    }
    expect(new Set(rings).size).toBe(3);
  });

  it('fades someone the screen is not about', async () => {
    await render(<LeafAvatar face={2} size={56} quiet label="Papa" />);

    expect(screen.getByRole('image')).toHaveStyle({ opacity: tokens.opacity.disabled });
  });

  // The old round faces took 29 to 56 shapes each. A big family shows dozens at once.
  it('costs the phone no more than the old round face did', async () => {
    for (let face = 0; face < FACES.length; face++) {
      const { unmount } = await render(<LeafAvatar face={face} size={56} />);
      expect(countNodes(screen.toJSON())).toBeLessThanOrEqual(32);
      await unmount();
    }
  });
});

describe('FaceAvatar', () => {
  it('fits the leaf inside a square, silently', async () => {
    await render(<FaceAvatar face={2} size={80} />);

    expect(screen.queryByRole('image')).toBeNull();
    expect(screen.getByTestId('face-avatar', hidden)).toHaveStyle({ width: 80, height: 80 });
    const { width, height } = screen.getByTestId('leaf-avatar', hidden).props.style;
    expect(height).toBeCloseTo(80);
    expect(width).toBeLessThan(80);
  });
});
